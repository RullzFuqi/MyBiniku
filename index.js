/** Entry point MyBiniku: setup interaktif lalu jalankan bot (npm start). */
import { fs, path, prompts as p } from './lib/nexus.js';
import { findPersona } from './lib/ai/persona.js';
import { connect } from './lib/bot.js';
import { config } from './lib/config.js';
import { readJson, saveSettings } from './lib/database.js';
import { load } from './lib/kernel.js';
import { accent, log } from './lib/ui.js';

const check = (value) => {
  if (!p.isCancel(value)) return value;
  p.cancel('Setup dibatalkan');
  process.exit(0);
};
const input = async (message) => check(await p.text({ message, validate: (v) => (v?.trim() ? undefined : 'Wajib diisi') })).trim();
const select = async (message, values) => check(await p.select({ message, options: values.map(([value, label]) => ({ value, label })) }));

const normalizePhone = (value) => {
  let n = String(value).replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  if (n.startsWith('8')) n = '62' + n;
  return n;
};

const fromAnime = async (character) =>
  (await findPersona(character)) ?? input('Karakter tidak ditemukan. Personality atau kepribadian Bini Kamu?');

const setup = async () => {
  const owner = normalizePhone(check(await p.text({ message: 'Nomor Owner', validate: (v) => (normalizePhone(v ?? '').length >= 9 ? undefined : 'Isi dengan nomor telepon') })));
  const ownerName = await input('Nama Owner');
  const name = await input('Nama Bini Kamu?');
  const mode = await select('Kepribadiannya Kamu set manual atau auto berdasarkan karakter anime?', [['manual', 'Manual'], ['auto', 'Auto']]);
  const traits = mode === 'manual' ? await input('Personality atau kepribadian Bini Kamu?') : await fromAnime(await input('Nama Karakter Animenya'));
  fs.writeFileSync(path.join(config.paths.persona, 'dasar.txt'), `Nama kamu ${name}.\n${traits}\n`);
  log.info('Persona: semua file .txt di folder persona/ otomatis dibaca, nama bebas');

  const channels = check(await p.multiselect({ message: 'Bot Aktif Dimana?', required: true, options: [{ value: 'private', label: 'Private' }, { value: 'group', label: 'Group' }] }));
  log.info('Auto Action: bot mengirim pesan sendiri secara acak; di grup mengikuti keramaian, bisa dipicu member dan panggilan');
  const autoAction = check(await p.confirm({ message: 'Aktifkan Auto Action?' }));
  const privateScope = channels.includes('private') ? await select('Apakah aktif di semua nomor atau hanya nomor owner?', [['all', 'Semua Nomor'], ['owner', 'Hanya Nomor Owner']]) : null;
  return { owner, ownerName, creator: ownerName, name, channels, autoAction, privateScope, groups: null, online: check(await p.confirm({ message: 'Bot selalu terlihat online?', initialValue: false })) };
};

p.updateSettings?.({ withGuide: false });
p.intro(accent('mybiniku'));
let settings = readJson(config.paths.settings, null);
if (!settings?.owner || !check(await p.confirm({ message: `Pakai setting sebelumnya (${settings.name})?` }))) settings = await setup();

if (!fs.existsSync(path.join(config.paths.session, 'creds.json')) || !readJson(path.join(config.paths.session, 'creds.json'), {}).account) {
  settings.auth = await select('Pilih metode auth', [['pairing', 'pairing'], ['qrcode', 'qrcode']]);
  if (settings.auth === 'pairing') settings.phone = normalizePhone(await input('Nomor WhatsApp untuk bot'));
}
settings.ownerName ||= await input('Nama Owner');
saveSettings(settings);
p.outro('Siap');
await load(path.join(import.meta.dirname, 'plugins'));
await connect(settings);
