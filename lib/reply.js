/** Alur balasan: panggil Logic Bell, pilih plugin, lalu kirim pesan. */
import { bell } from './ai/bell.js';
import { history, persona, remember } from './database.js';
import { commands, route } from './kernel.js';
import { progress, relationOf } from './relation.js';
import { log, preview } from './ui.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cooldown = new Map();

const profile = (settings, relation, sender) => {
  const fresh = !relation.chats;
  const away = !fresh && Date.now() - relation.seen > 12 * 3600000;
  return [
    `TENTANG SISTEM: MyBiniku adalah chatbot WhatsApp berperan sebagai istri virtual, dibuat oleh ${settings.creator || settings.ownerName}, berjalan di Baileys dengan otak Logic Bell. Owner: ${settings.ownerName}.`,
    'Cara kerja: tiap user punya status hubungan (Baru Kenal, Kenalan, Teman, Teman Dekat, Gebetan, MyBini) yang naik atau turun mengikuti obrolan. Pengaturan bot hanya lewat perintah .set milik owner.',
    `Kemampuan yang ada: chat, melihat gambar/video, ${commands().map((c) => c.output.cmd).join(', ')}. Jangan mengarang fitur, data, atau kejadian di luar ini; kalau tidak tahu atau tidak bisa, bilang saja.`,
    `LAWAN BICARA: ${sender}, status ${relation.status}. Bersikap ${relation.attitude}.`,
    fresh ? `Ini pertama kalinya kalian chat: sapa dia dengan menyebut nama ${sender} dan kenalkan dirimu.` : '',
    away ? `Sudah lama tidak chat: awali dengan menyapa ${sender}.` : '',
    `KEPRIBADIAN:\n${persona()}`,
    'Jawab santai seperti chat WhatsApp. Pisahkan bubble dengan baris kosong bila perlu.',
  ].filter(Boolean).join('\n');
};

export const createContext = ({ sock, settings, jid, msg, userId = jid?.split('@')[0], sender, text = '', grab = async () => null, payload }) => {
  const context = { sock, settings, jid, msg, text, payload, grab };
  const name = sender ?? history(jid ?? '0').findLast((m) => m.role !== 'bini')?.role ?? 'Sayang';

  const consult = async (input, extra) => {
    const relation = relationOf(userId, settings.owner);
    return bell({
      text: input,
      id: jid,
      fullainame: settings.name,
      nickainame: settings.name.split(' ')[0],
      senderName: name,
      ownerName: settings.ownerName || 'Owner',
      date: new Date(),
      role: relation.status,
      custom_profile: profile(settings, relation, name),
      msgtype: 'text',
      ...extra,
    });
  };

  const presence = (state) => sock.sendPresenceUpdate(state, jid).catch(() => {});

  context.send = async (content, label) => {
    const sent = await sock.sendMessage(jid, content, msg ? { quoted: msg } : {});
    remember(jid, 'bini', label, sent?.key.id);
    log.ok(`Kirim ke ${jid.split('@')[0]}: ${preview(label)}`);
  };

  context.say = async (answer) => {
    const bubbles = answer.split(/\n\s*\n/).filter(Boolean);
    for (const part of Math.random() < 0.6 ? bubbles : [bubbles.join('\n\n')]) {
      if (!part) continue;
      await presence('composing');
      await sleep(Math.min(800 + part.length * 35, 4500));
      await context.send({ text: part }, part);
    }
  };

  context.initiate = async (event) => {
    if (!settings.autoAction || Date.now() - (cooldown.get(jid) ?? 0) < 15 * 60000) return;
    cooldown.set(jid, Date.now());
    log.info(`Auto action ke ${jid.split('@')[0]}: ${event}`);
    await context.say((await consult(`(Mulai chat sendiri. ${event})`)).msg);
  };

  context.converse = async (media) => {
    await presence('available');
    if (msg) await sock.readMessages([msg.key]).catch(() => {});
    await presence('composing');
    const typing = setInterval(() => presence('composing'), 8000);
    try {
      const { cmd, msg: answer, energy } = await consult(text, { commands: commands(), ...media });
      context.query = answer || text;
      log.info(cmd ? `Logic Bell memilih: ${cmd}` : `Logic Bell: chat biasa (${relationOf(userId, settings.owner).status})`);
      const handled = cmd ? await route(cmd, context) : null;
      if (handled === null) await context.say(answer);
      else if (!handled) await context.say('Maaf, yang itu lagi gagal. Coba lagi nanti ya.');
      progress(userId, energy);
    } catch (error) {
      await context.send({ text: 'Bentar ya, aku lagi error. Coba kirim lagi nanti.' }, '[error]');
      throw error;
    } finally {
      clearInterval(typing);
      await presence('paused');
      if (!settings.online) setTimeout(() => presence('unavailable'), 15000).unref();
    }
  };

  return context;
};
