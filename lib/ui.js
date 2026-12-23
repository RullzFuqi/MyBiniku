import { chalk, ora } from './nexus.js';

export const accent = chalk.hex('#c9a0dc');
const line = (mark, text) => console.log(`${mark} ${text} ${chalk.dim(new Date().toTimeString().slice(0, 5))}`);

export const log = {
  info: (m) => line(accent('•'), m),
  ok: (m) => line(chalk.green('✓'), m),
  warn: (m) => line(chalk.yellow('!'), m),
  error: (m) => line(chalk.red('×'), m),
};

export const preview = (text = '') => {
  const flat = String(text).replace(/\s+/g, ' ').trim();
  return flat.length > 60 ? `${flat.slice(0, 60)}…` : flat;
};

export const spin = (text) => ora({ text, color: 'magenta', spinner: 'dots' }).start();
