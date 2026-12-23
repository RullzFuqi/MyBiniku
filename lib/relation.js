/** Tingkatan hubungan tiap user berdasarkan poin dari Logic Bell. */
import { fs, path } from './nexus.js';
import { config } from './config.js';
import { readJson } from './database.js';

const file = path.join(path.dirname(config.paths.settings), 'users.json');

export const STAGES = [
  [0, 'Baru Kenal', 'sopan, masih jaga jarak'],
  [15, 'Kenalan', 'ramah tapi belum akrab'],
  [60, 'Teman', 'santai dan suka bercanda'],
  [150, 'Teman Dekat', 'terbuka dan perhatian'],
  [300, 'Gebetan', 'malu-malu, mulai manja'],
  [600, 'MyBini💍', 'sudah seperti istri: manja, perhatian, kadang ngambek'],
];

const users = readJson(file, {});
const save = () => fs.writeFileSync(file, JSON.stringify(users, null, 2));

export const relationOf = (id, owner) => {
  const user = users[id] ?? { points: 0, chats: 0, seen: 0 };
  const [, status, attitude] = id === owner ? STAGES.at(-1) : STAGES.findLast(([min]) => user.points >= min);
  return { ...user, status, attitude };
};

export const progress = (id, energy) => {
  const user = users[id] ?? { points: 0, chats: 0 };
  users[id] = { points: Math.max(0, user.points + Math.max(-10, Math.min(10, energy))), chats: user.chats + 1, seen: Date.now() };
  save();
};

export const assign = (id, level) => {
  users[id] = { chats: 1, seen: Date.now(), ...users[id], points: STAGES[level][0] };
  save();
};
