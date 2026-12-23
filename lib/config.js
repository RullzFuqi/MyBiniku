import { fs, path } from './nexus.js';

const root = path.resolve(import.meta.dirname, '..');

export const config = {
  paths: {
    persona: path.join(root, 'persona'),
    messages: path.join(root, 'data/messages'),
    session: path.join(root, 'data/session'),
    settings: path.join(root, 'data/config.json'),
    tmp: path.join(root, 'data/tmp'),
  },
  sticker: { packname: 'MyBiniku', author: 'Bini' },
};

for (const dir of [config.paths.persona, config.paths.messages, config.paths.tmp]) fs.mkdirSync(dir, { recursive: true });
