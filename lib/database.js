/** Penyimpanan riwayat chat dan pengaturan berbasis JSON. */
import { fs, path } from './nexus.js';
import { config } from './config.js';

const fileOf = (jid) => path.join(config.paths.messages, `${jid.endsWith('@g.us') ? jid : jid.split('@')[0]}.json`);

export const readJson = (file, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
};

export const history = (jid) => readJson(fileOf(jid), []);

export const remember = (jid, role, text, id) =>
  fs.writeFileSync(fileOf(jid), JSON.stringify([...history(jid), { role, text, id, at: Date.now() }].slice(-100), null, 2));

export const knownChats = () =>
  fs.readdirSync(config.paths.messages).map((f) => f.slice(0, -5)).map((id) => (id.endsWith('@g.us') ? id : `${id}@s.whatsapp.net`));

export const persona = () =>
  fs.readdirSync(config.paths.persona)
    .filter((f) => f.endsWith('.txt'))
    .map((f) => fs.readFileSync(path.join(config.paths.persona, f), 'utf8'))
    .join('\n');

export const saveSettings = (settings) => fs.writeFileSync(config.paths.settings, JSON.stringify(settings, null, 2));
