/** Plugin pencarian gambar, stiker, video, YouTube, dan Google. */
import { axios } from '../../lib/nexus.js';
import { google, pinterestImage, pinterestVideo, ytSearch } from '../../lib/ai/termai.js';
import { toWebp, withExif } from '../../lib/sticker.js';

const pickOne = (list) => {
  if (!list.length) throw new Error('Hasil kosong');
  return list[Math.floor(Math.random() * Math.min(list.length, 8))];
};

export default [
  {
    name: 'image',
    trigger: 'message:user minta dikirimi gambar atau foto',
    run: async ({ query, send }) => send({ image: { url: pickOne(await pinterestImage(query)) } }, `[gambar ${query}]`),
  },
  {
    name: 'sticker',
    trigger: 'message:user minta stiker tanpa suara',
    run: async ({ query, send, grab }) => {
      const own = await grab('image');
      const data = own ?? (await axios.get(pickOne(await pinterestImage(query)), { responseType: 'arraybuffer', timeout: 60000 })).data;
      await send({ sticker: await withExif(await toWebp(Buffer.from(data))) }, `[stiker ${query}]`);
    },
  },
  {
    name: 'video',
    trigger: 'message:user minta dikirimi video',
    run: async ({ query, send }) => send({ video: { url: pickOne(await pinterestVideo(query)).link } }, `[video ${query}]`),
  },
  {
    name: 'youtube',
    trigger: 'message:user mencari lagu atau video YouTube',
    run: async ({ query, say }) => {
      const hit = pickOne(await ytSearch(query));
      await say(`${hit.title}\n${hit.url}`);
    },
  },
  {
    name: 'google',
    trigger: 'message:user bertanya info terkini, berita, atau hal viral',
    run: async ({ query, say }) => {
      const hits = (await google(query)).slice(0, 3);
      if (!hits.length) throw new Error('Hasil kosong');
      await say(hits.map((h) => [h.title, h.snippet, h.link].filter(Boolean).join('\n')).join('\n\n'));
    },
  },
];
