/** Konfirmasi grup aktif dan pengingat berkala ke owner. */
import { prompts as p } from './nexus.js';
import { saveSettings } from './database.js';
import { log } from './ui.js';

export const PENDING = 'Pengecekan grup masih belum dilakukan, buka kembali server.';
const WAIT = 10 * 60000;
let lastOwner = Date.now();
let reminder;
let prompting = false;

export const pending = (settings) => settings.channels.includes('group') && !settings.groups;
export const touchOwner = () => { lastOwner = Date.now(); };
export const stopReminder = () => clearInterval(reminder);

export const confirmGroups = async (current, settings) => {
  if (!pending(settings)) return;
  stopReminder();
  touchOwner();
  reminder = setInterval(() => {
    if (!pending(settings)) return stopReminder();
    if (Date.now() - lastOwner < WAIT) return;
    touchOwner();
    current().sendMessage(`${settings.owner}@s.whatsapp.net`, { text: PENDING })
      .then(() => log.info('Pengingat cek grup dikirim ke owner'))
      .catch((e) => log.warn(`Pengingat gagal: ${e.message}`));
  }, 60000);

  if (prompting) return;
  prompting = true;
  try {
    const groups = Object.values(await current().groupFetchAllParticipating());
    const picked = groups.length
      ? await p.multiselect({
          message: 'Bot aktif di grup mana?',
          required: true,
          options: [{ value: '*', label: 'Semua grup' }, ...groups.map((g) => ({ value: g.id, label: g.subject }))],
        })
      : [];
    if (p.isCancel(picked)) return log.warn('Pengecekan grup dibatalkan, semua chat diabaikan');
    settings.groups = picked.includes('*') ? 'all' : picked;
    saveSettings(settings);
    stopReminder();
    log.ok(settings.groups === 'all' ? 'Aktif di semua grup' : `Aktif di ${picked.length} grup`);
  } catch (error) {
    log.error(`Ambil daftar grup gagal: ${error.message}`);
  } finally {
    prompting = false;
  }
};
