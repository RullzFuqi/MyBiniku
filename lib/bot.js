/** Koneksi WhatsApp, pipeline pesan masuk, dan pemetaan event ke signal. */
import { fs, qrcode, Browsers, DisconnectReason, downloadMediaMessage, extractMessageContent, fetchLatestBaileysVersion, makeWASocket, useMultiFileAuthState } from './nexus.js';
import { config } from './config.js';
import { COMMAND, control } from './control.js';
import { knownChats, remember } from './database.js';
import { confirmGroups, PENDING, pending, stopReminder, touchOwner } from './groups.js';
import { arm, disarm, emit } from './kernel.js';
import { createContext } from './reply.js';
import { toPng } from './sticker.js';
import { log, preview, spin } from './ui.js';

const silent = { level: 'silent', child: () => silent, trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {} };
const bare = (jid = '') => jid.split('@')[0].split(':')[0];
const activity = new Map();
let attempts = 0;
let live;

const allowed = (settings, jid, sender = jid) => {
  if (pending(settings)) return false;
  if (jid?.endsWith('@g.us')) return settings.channels.includes('group') && (settings.groups === 'all' || settings.groups.includes(jid));
  if (!/@(s\.whatsapp\.net|lid)$/.test(jid ?? '')) return false;
  return settings.channels.includes('private') && (settings.privateScope === 'all' || bare(sender) === settings.owner);
};

const pipeline = (...stages) => (state) => {
  const run = async (index) => stages[index]?.(state, () => run(index + 1));
  return run(0);
};

const normalize = (state, next) => {
  const { msg } = state;
  if (!msg.message || msg.key.fromMe || msg.key.remoteJid === 'status@broadcast') return;
  const jid = msg.key.remoteJid;
  state.group = jid.endsWith('@g.us');
  state.sender = [msg.key.participantAlt, msg.key.remoteJidAlt, msg.key.participant, jid].find((j) => j?.endsWith('@s.whatsapp.net')) ?? msg.key.participant ?? jid;
  state.jid = !state.group && jid.endsWith('@lid') ? state.sender : jid;
  state.name = msg.pushName || bare(state.sender);
  state.from = `${state.name}${state.group ? ` di grup ${bare(jid)}` : ''}`;
  state.content = extractMessageContent(msg.message);
  state.node = Object.values(state.content ?? {}).find((v) => v?.contextInfo || v?.caption !== undefined || v?.mimetype) ?? {};
  state.text = state.content?.conversation ?? state.node.text ?? state.node.caption ?? '';
  state.owner = bare(state.sender) === state.settings.owner;
  if (state.owner) touchOwner();
  return next();
};

const command = async (state, next) => {
  const match = COMMAND.exec(state.text.trim());
  if (!match) return next();
  if (!state.owner) return log.warn(`Perintah .set ditolak dari ${state.from}`);
  log.info(`Perintah owner: .set ${match[1] ?? ''}`);
  await state.sock.sendMessage(state.jid, { text: await control(state, match[1], match[2]) }, { quoted: state.msg });
};

const gate = async (state, next) => {
  if (pending(state.settings)) {
    if (state.owner) await state.sock.sendMessage(state.jid, { text: PENDING }, { quoted: state.msg });
    return;
  }
  if (!allowed(state.settings, state.jid, state.sender)) return log.warn(`Diabaikan, di luar cakupan: ${state.from}`);
  return next();
};

const ingest = (state, next) => {
  if (state.content?.pollUpdateMessage) return emit('poll-update', createContext({ ...state, payload: state.msg }));
  if (state.group) activity.set(state.jid, [...(activity.get(state.jid) ?? []).slice(-200), Date.now()]);
  state.kind = Object.keys(state.content ?? {}).map((k) => /^(image|sticker|video|audio)Message$/.exec(k)?.[1]).find(Boolean);
  if (!state.text && !state.kind) return;
  log.info(`Pesan dari ${state.from}: ${preview(state.text) || `[${state.kind}]`}`);
  remember(state.jid, state.name, state.text || `[${state.kind}]`, state.msg.key.id);
  return next();
};

const trigger = (state, next) => {
  const quote = state.node.contextInfo;
  const me = [state.sock.user.id, state.sock.user.lid].filter(Boolean).map(bare);
  state.quoted = extractMessageContent(quote?.quotedMessage);
  const addressed = me.includes(bare(quote?.participant)) || quote?.mentionedJid?.some((j) => me.includes(bare(j))) || state.text.toLowerCase().includes(state.settings.name.split(' ')[0].toLowerCase());
  if (!state.group || addressed) return next();
};

const converse = async (state) => {
  const { sock, msg, content, quoted } = state;
  const quoteKey = { ...msg.key, id: state.node.contextInfo?.stanzaId, participant: state.node.contextInfo?.participant };
  const grab = async (kind) => {
    const key = `${kind}Message`;
    const source = content?.[key] ? { key: msg.key, message: content } : quoted?.[key] ? { key: quoteKey, message: quoted } : null;
    if (!source) return null;
    if (Number(source.message[key].fileLength) > 30e6) throw new Error('Media terlalu besar');
    return downloadMediaMessage(source, 'buffer', {}, { logger: silent, reuploadRequest: sock.updateMediaMessage });
  };

  const media = {};
  try {
    const video = await grab('video');
    const still = video ? null : (await grab('image')) ?? (await grab('sticker'));
    if (video && video.length < 8e6) media.video = video.toString('base64');
    if (still) media.image = (await toPng(still).catch(() => still)).toString('base64');
  } catch (error) {
    log.warn(`Media tidak terbaca: ${error.message}`);
  }

  const said = quoted?.conversation ?? quoted?.extendedTextMessage?.text ?? quoted?.imageMessage?.caption;
  await createContext({
    ...state,
    userId: bare(state.sender),
    sender: state.name,
    grab,
    text: [said && `(Membalas: "${said}")`, state.text || `Tanggapi ${state.kind} ini.`].filter(Boolean).join(' '),
  }).converse(media);
};

export const handle = pipeline(normalize, command, gate, ingest, trigger, converse);

export const connect = async (settings) => {
  const spinner = spin('Menghubungkan');
  const { state, saveCreds } = await useMultiFileAuthState(config.paths.session);
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ auth: state, version, logger: silent, browser: Browsers.ubuntu('Chrome'), markOnlineOnConnect: Boolean(settings.online) });
  live = sock;
  let paired = false;

  const signal = (name, jid, payload) => {
    if (name !== 'connection-update' && !allowed(settings, jid)) return;
    if (name !== 'presence-update') log.info(`Event ${name}${jid ? ` ${bare(jid)}` : ''}`);
    emit(name, createContext({ sock, settings, jid, payload })).catch((e) => log.error(e.message));
  };

  const tick = () => ({
    chats: knownChats().filter((jid) => allowed(settings, jid)),
    busyness: (jid) => (activity.get(jid) ?? []).filter((t) => Date.now() - t < 3600000).length,
    contextFor: (jid) => createContext({ sock, settings, jid }),
  });

  const bindings = {
    'creds.update': saveCreds,
    'messages.upsert': ({ messages, type }) => {
      if (type !== 'notify') return;
      for (const msg of messages) handle({ sock, settings, msg }).catch((e) => log.error(e.message));
    },
    'group-participants.update': (event) => {
      if (['add', 'remove', 'promote', 'demote'].includes(event.action)) signal(`participant-${event.action}`, event.id, event);
    },
    'group.join-request': (event) => signal('group-join-request', event.id, event),
    'groups.update': (events) => events.forEach((e) => signal('group-update', e.id, e)),
    'groups.upsert': (events) => events.forEach((e) => signal('group-joined', e.id, e)),
    'messages.reaction': (events) => events.forEach((e) => signal('message-reaction', e.key.remoteJid, e)),
    'messages.update': (events) => events.forEach((e) => {
      if (e.update.message?.editedMessage) signal('message-edit', e.key.remoteJid, e);
      if (e.update.messageStubType === 1) signal('message-delete', e.key.remoteJid, e);
    }),
    'presence.update': (event) => signal('presence-update', event.id, event),
    call: (calls) => calls.filter((c) => c.status === 'offer').forEach((c) => signal('call', c.callerPn ?? c.from, c)),
    'connection.update': async ({ connection, lastDisconnect, qr }) => {
      if (connection) signal('connection-update', null, { connection });
      if (qr && settings.auth === 'qrcode') {
        spinner.stop();
        qrcode.generate(qr, { small: true });
      }
      if (qr && settings.auth === 'pairing' && !paired) {
        paired = true;
        try {
          const code = await sock.requestPairingCode(settings.phone);
          spinner.stop();
          log.info(`Kode pairing: ${code}`);
        } catch (error) {
          log.error(`Pairing gagal: ${error.message}`);
        }
      }
      if (connection === 'open') {
        attempts = 0;
        spinner.stop();
        log.ok('Terhubung');
        arm(tick);
        confirmGroups(() => live, settings);
      }
      if (connection !== 'close') return;

      disarm();
      stopReminder();
      spinner.stop();
      const code = lastDisconnect?.error?.output?.statusCode;
      log.warn(`Terputus: ${Object.keys(DisconnectReason).find((k) => DisconnectReason[k] === code) ?? code}`);
      if (code === DisconnectReason.loggedOut || code === DisconnectReason.badSession) {
        fs.rmSync(config.paths.session, { recursive: true, force: true });
        return log.error('Session dihapus, jalankan ulang untuk login');
      }
      if (code === DisconnectReason.connectionReplaced) return log.error('Session dipakai di tempat lain');
      const delay = code === DisconnectReason.restartRequired ? 0 : Math.min(2000 * 2 ** attempts++, 60000);
      log.info(`Reconnect ${delay / 1000} dtk`);
      setTimeout(() => connect(settings), delay);
    },
  };
  for (const [event, listener] of Object.entries(bindings)) sock.ev.on(event, listener);
};
