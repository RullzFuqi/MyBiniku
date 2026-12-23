/** Stiker audio bersuara (pembuat asli: Nimzz, remake: ZavedyaID). */
import { execFile, randomBytes, fsp as fs, path, promisify, axios, prepareWAMessageMedia, proto } from '../../lib/nexus.js';
import { pinterestVideo } from '../../lib/ai/termai.js';
import { toWebp, withExif } from '../../lib/sticker.js';
import { config } from '../../lib/config.js';

const run = promisify(execFile);
const MAX_SECONDS = 25;
const MAX_WEBP_BYTES = 880 * 1024;

const tmp = (ext) => path.join(config.paths.tmp, `saudio-${randomBytes(6).toString('hex')}.${ext}`);
const rm = (...files) => Promise.allSettled(files.map((f) => fs.rm(f, { force: true })));

export const patchProto = () => {
  const M = proto?.Message;
  if (!M || M.__saudioPatched) return;

  if (M.StickerMessage) {
    const prevEncode = M.StickerMessage.encode;
    M.StickerMessage.encode = function (message, writer) {
      const audio = message?.audioMessage;
      if (audio && Object.prototype.hasOwnProperty.call(message, 'audioMessage')) delete message.audioMessage;
      const w = prevEncode.call(this, message, writer);
      if (audio && M.AudioMessage) {
        message.audioMessage = audio;
        M.AudioMessage.encode(audio, w.uint32(210).fork()).ldelim();
      }
      return w;
    };

    if (typeof M.StickerMessage.fromObject === 'function') {
      const prevFrom = M.StickerMessage.fromObject;
      M.StickerMessage.fromObject = function (object) {
        const msg = prevFrom.call(this, object);
        if (object?.audioMessage) {
          msg.audioMessage = M.AudioMessage?.fromObject ? M.AudioMessage.fromObject(object.audioMessage) : object.audioMessage;
        }
        return msg;
      };
    }
  }

  const prevMsgEncode = M.encode;
  M.encode = function (message, writer) {
    const asm = message?.audioStickerMessage;
    if (asm) {
      if (Object.prototype.hasOwnProperty.call(message, 'stickerMessage')) delete message.stickerMessage;
      if (Object.prototype.hasOwnProperty.call(message, 'audioStickerMessage')) delete message.audioStickerMessage;
    }
    const w = prevMsgEncode.call(this, message, writer);
    if (asm && M.FutureProofMessage) {
      message.audioStickerMessage = asm;
      M.FutureProofMessage.encode(asm, w.uint32(1074).fork()).ldelim();
    }
    return w;
  };

  if (typeof M.fromObject === 'function') {
    const prevMsgFrom = M.fromObject;
    M.fromObject = function (object) {
      const msg = prevMsgFrom.call(this, object);
      if (object?.audioStickerMessage) {
        const inner = object.audioStickerMessage.message || object.audioStickerMessage;
        if (inner?.stickerMessage && object.audioStickerMessage.message?.stickerMessage?.audioMessage) {
          inner.stickerMessage.audioMessage = object.audioStickerMessage.message.stickerMessage.audioMessage;
        }
        msg.audioStickerMessage = { message: inner };
        delete msg.stickerMessage;
        if (inner) Object.setPrototypeOf(msg, inner);
      }
      return msg;
    };
  }

  M.__saudioPatched = true;
};

export const videoToAnimatedWebp = async (buffer) => {
  await fs.mkdir(config.paths.tmp, { recursive: true });
  const input = tmp('mp4');
  const output = tmp('webp');
  const vf = (fps) =>
    `fps=${fps},scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,setsar=1`;
  try {
    await fs.writeFile(input, buffer);
    let webp = null;
    for (const [fps, q] of [[10, 50], [8, 36], [6, 24], [5, 16]]) {
      await run('ffmpeg', [
        '-y', '-i', input, '-t', String(MAX_SECONDS), '-an', '-vf', vf(fps),
        '-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', String(q),
        '-loop', '0', '-preset', 'picture', output,
      ]);
      webp = await fs.readFile(output);
      if (webp.length <= MAX_WEBP_BYTES) break;
    }
    return webp;
  } finally {
    await rm(input, output);
  }
};

const toOggOpus = async (buffer, ext) => {
  await fs.mkdir(config.paths.tmp, { recursive: true });
  const input = tmp(ext);
  const output = tmp('ogg');
  try {
    await fs.writeFile(input, buffer);
    const { stderr } = await run('ffmpeg', [
      '-y', '-i', input, '-vn', '-map', '0:a:0', '-t', String(MAX_SECONDS),
      '-af', 'aresample=48000:async=1:first_pts=0',
      '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', '-ac', '1', '-ar', '48000', '-application', 'audio',
      '-f', 'ogg', output,
    ]);
    const ogg = await fs.readFile(output);
    if (ogg.length < 200) throw new Error('Jalur audio kosong atau terlalu pendek.');
    const last = [...String(stderr).matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)].at(-1);
    const seconds = last ? Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]) : 0;
    return { ogg, seconds };
  } finally {
    await rm(input, output);
  }
};

const waveform = (seed, length = 64) => {
  const wf = Buffer.alloc(length);
  for (let i = 0; i < length; i++) wf[i] = 18 + ((seed?.length ? seed[(i * 19 + 7) % seed.length] : i * 11) % 76);
  return wf;
};

export const buildAudioMessage = async (sock, buffer, ext, fallbackSeconds = 0) => {
  const { ogg, seconds } = await toOggOpus(buffer, ext);
  const { audioMessage } = await prepareWAMessageMedia(
    { audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true },
    { upload: sock.waUploadToServer },
  );
  const sec = seconds > 0 ? seconds : fallbackSeconds > 0 ? fallbackSeconds : 5;
  audioMessage.seconds = Math.max(1, Math.min(MAX_SECONDS, Math.round(sec)));
  audioMessage.ptt = true;
  audioMessage.mimetype = 'audio/ogg; codecs=opus';
  if (!audioMessage.waveform?.length) audioMessage.waveform = waveform(ogg);
  return audioMessage;
};

export const sendAudioSticker = async (sock, chatId, stickerBuffer, animated, audioMessage) => {
  patchProto();
  const prepared = await prepareWAMessageMedia({ sticker: stickerBuffer, isAnimated: animated }, { upload: sock.waUploadToServer });
  prepared.stickerMessage.isAnimated = Boolean(animated);
  prepared.stickerMessage.audioMessage = audioMessage;

  const payload = {
    __proto__: prepared,
    audioStickerMessage: { message: prepared },
    messageContextInfo: { messageSecret: randomBytes(32) },
  };
  await sock.relayMessage(chatId, payload, {});
};

export default {
  name: 'sticker-audio',
  trigger: 'message:user minta stiker bersuara atau stiker audio, termasuk dari video, foto, atau audio yang dikirim atau di-reply',
  run: async ({ sock, jid, query, grab, say }) => {
    let video = await grab('video');
    const still = video ? null : (await grab('image')) ?? (await grab('sticker'));
    const voice = video ? null : await grab('audio');
    if (still && !voice) return say('Fotonya udah ada, tinggal reply audio atau VN-nya sambil kirim foto itu ya.');
    if (!video && !still) {
      const [hit] = await pinterestVideo(query);
      if (!hit) throw new Error('Hasil kosong');
      video = Buffer.from((await axios.get(hit.link, { responseType: 'arraybuffer', timeout: 60000 })).data);
    }
    const audio = await buildAudioMessage(sock, video ?? voice, video ? 'mp4' : 'ogg');
    const sticker = video ? await videoToAnimatedWebp(video) : await toWebp(still);
    await sendAudioSticker(sock, jid, await withExif(sticker), Boolean(video), audio);
  },
};
