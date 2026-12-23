/** Perintah .set khusus owner untuk mengubah pengaturan bot. */
import { fs, path } from './nexus.js';
import { findPersona } from './ai/persona.js';
import { config } from './config.js';
import { saveSettings } from './database.js';
import { assign, STAGES } from './relation.js';

export const COMMAND = /^[.!#/]set(?:\s+(\S+))?(?:\s+([\s\S]+))?$/i;

const digits = (value) => value.replace(/\D/g, '').replace(/^0|^(?=8)/, '62');
const toggle = (value) => {
  if (!['on', 'off'].includes(value)) throw new Error('Isi dengan on atau off');
  return value === 'on';
};
const required = (value, hint) => {
  if (!value) throw new Error(hint);
  return value;
};
const writePersona = (settings, traits) => fs.writeFileSync(path.join(config.paths.persona, 'dasar.txt'), `Nama kamu ${settings.name}.\n${traits}\n`);

const table = {
  owner: ['<nomor>', 'ganti nomor owner', ({ settings }, v) => { settings.owner = required(digits(v).length >= 9 && digits(v), 'Nomor tidak valid'); }],
  ownername: ['<nama>', 'nama owner', ({ settings }, v) => { settings.ownerName = required(v, 'Nama kosong'); }],
  creator: ['<nama>', 'nama pembuat yang disebut bot', ({ settings }, v) => { settings.creator = required(v, 'Nama kosong'); }],
  nama: ['<nama>', 'nama bini', ({ settings }, v) => { settings.name = required(v, 'Nama kosong'); }],
  persona: ['<teks>', 'ganti kepribadian (persona/dasar.txt)', ({ settings }, v) => writePersona(settings, required(v, 'Teks kosong'))],
  anime: ['<karakter>', 'kepribadian dari karakter anime', async ({ settings }, v) => writePersona(settings, required(await findPersona(required(v, 'Isi nama karakter')), 'Karakter tidak ditemukan'))],
  private: ['all|owner|off', 'cakupan chat pribadi', ({ settings }, v) => {
    if (!['all', 'owner', 'off'].includes(v)) throw new Error('Pilih all, owner, atau off');
    settings.privateScope = v;
    settings.channels = settings.channels.filter((c) => c !== 'private').concat(v === 'off' ? [] : 'private');
  }],
  group: ['on|off', 'aktifkan bot di grup', ({ settings }, v) => {
    settings.channels = settings.channels.filter((c) => c !== 'group').concat(toggle(v) ? 'group' : []);
  }],
  grup: ['semua|tambah|hapus|reset', 'pilih grup; tambah/hapus dikirim di grupnya', ({ settings, jid }, v) => {
    if (v === 'semua') settings.groups = 'all';
    else if (v === 'reset') settings.groups = null;
    else {
      if (!['tambah', 'hapus'].includes(v) || !jid.endsWith('@g.us')) throw new Error('Kirim tambah/hapus di dalam grup');
      if (settings.groups === 'all') throw new Error('Sedang aktif di semua grup, pakai .set grup reset dulu');
      settings.groups = (settings.groups || []).filter((g) => g !== jid).concat(v === 'tambah' ? jid : []);
    }
  }],
  auto: ['on|off', 'auto action', ({ settings }, v) => { settings.autoAction = toggle(v); }],
  online: ['on|off', 'selalu online atau hanya saat membalas', async ({ settings, sock }, v) => {
    settings.online = toggle(v);
    await sock.sendPresenceUpdate(settings.online ? 'available' : 'unavailable');
  }],
  status: ['<nomor> <0-5>', `status user: ${STAGES.map(([, s], i) => `${i}=${s}`).join(', ')}`, (_, v = '') => {
    const [number, level] = v.split(/\s+/);
    if (!number || !STAGES[level]) throw new Error('Format: .set status 628xx 3');
    assign(digits(number), Number(level));
  }],
};

export const control = async (scope, key, value) => {
  const entry = table[key?.toLowerCase()];
  if (!entry) return ['*Pengaturan MyBiniku*', ...Object.entries(table).map(([k, [args, desc]]) => `.set ${k} ${args}\n  ${desc}`)].join('\n');
  try {
    await entry[2](scope, value?.trim());
    saveSettings(scope.settings);
    return `Tersimpan: ${key}`;
  } catch (error) {
    return error.message;
  }
};
