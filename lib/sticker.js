/** Konversi stiker WebP/PNG via ffmpeg dan penambahan EXIF. */
import { execFile, randomUUID, fsp as fs, path, promisify, webpmux } from './nexus.js';
import { config } from './config.js';

const run = promisify(execFile);

const convert = async (buffer, ext, args) => {
  const input = path.join(config.paths.tmp, randomUUID());
  const output = `${input}.${ext}`;
  try {
    await fs.writeFile(input, buffer);
    await run('ffmpeg', ['-y', '-i', input, ...args, output]);
    return await fs.readFile(output);
  } finally {
    await Promise.allSettled([fs.rm(input, { force: true }), fs.rm(output, { force: true })]);
  }
};

export const toWebp = (buffer) =>
  convert(buffer, 'webp', ['-vf', 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000', '-frames:v', '1', '-c:v', 'libwebp']);

export const toPng = (buffer) => convert(buffer, 'png', ['-frames:v', '1']);

export const withExif = async (webp, { packname, author, emojis = [] } = config.sticker) => {
  const image = new webpmux.Image();
  const json = Buffer.from(JSON.stringify({ 'sticker-pack-id': randomUUID(), 'sticker-pack-name': packname, 'sticker-pack-publisher': author, emojis }));
  const header = Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x41, 0x57, 7, 0, 0, 0, 0, 0, 22, 0, 0, 0]);
  header.writeUInt32LE(json.length, 14);
  await image.load(webp);
  image.exif = Buffer.concat([header, json]);
  return image.save(null);
};
