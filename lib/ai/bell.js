/** Klien Logic Bell dengan fallback tanpa media. */
import { TERMAI_BASE, TERMAI_KEY } from './termai.js';
import { log } from '../ui.js';

const post = async (body) => {
  const res = await fetch(`${TERMAI_BASE}/api/chat/logic-bell?key=${TERMAI_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000),
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`Logic Bell HTTP ${res.status} ${raw.slice(0, 120)}`);
  const json = JSON.parse(raw);
  if (!json.status) throw new Error(json.msg ?? json.message ?? 'Logic Bell gagal');
  const data = json.data ?? {};
  return { cmd: data.cmd ?? data.output?.cmd ?? null, msg: String(data.msg ?? data.output?.msg ?? '').trim(), energy: parseInt(data.energy, 10) || 1 };
};

export const bell = async ({ image, video, ...body }) => {
  try {
    return await post({ ...body, image, video });
  } catch (error) {
    log.warn(`${error.message}, coba ulang${image || video ? ' tanpa media' : ''}`);
    const note = video ? ' [mengirim video]' : image ? ' [mengirim gambar]' : '';
    return post({ ...body, text: body.text + note, msgtype: 'text' });
  }
};
