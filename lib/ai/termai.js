/** Klien API Termai untuk pencarian gambar, video, Google, dan YouTube. */
export const TERMAI_BASE = 'https://api.termai.cc';
export const TERMAI_KEY = 'Bell409';

const termai = async (section, endpoint, params = {}) => {
  const api = new URL(`${TERMAI_BASE}/api/${section}/${endpoint}`);
  api.searchParams.set('key', TERMAI_KEY);
  for (const [k, v] of Object.entries(params)) if (v != null) api.searchParams.set(k, v);
  const res = await fetch(api, {
    redirect: 'follow',
    signal: AbortSignal.timeout(30000),
    headers: {
      accept: 'application/json',
      'user-agent': 'Mozilla/5.0 (Linux; Android 15; SM-S938B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const json = await res.json();
  if (json.status === false || json.success === false) throw new Error(json.message || json.msg || `termai ${section}/${endpoint} failed`);
  return json;
};

const pick = (obj, keys) => keys.map((k) => obj?.[k]).find((v) => v != null) ?? null;
const listOf = async (endpoint, query, keys) => {
  const json = await termai('search', endpoint, { query });
  const d = json.data ?? json.result ?? json;
  return [keys.map((k) => d[k]).find((v) => v != null) ?? d].flat();
};

export const pinterestImage = async (query) =>
  (await listOf('pinterest-image', query, ['images', 'results', 'urls']))
    .map((u) => (typeof u === 'string' ? u : pick(u, ['url', 'image', 'src']))).filter(Boolean);

export const pinterestVideo = async (query) =>
  (await listOf('pinterest-video', query, ['pins', 'items', 'results']))
    .map((it) => ({ link: pick(it, ['link', 'url']), title: pick(it, ['title', 'description']) })).filter((it) => it.link);

export const google = async (query) =>
  (await listOf('google', query, ['items', 'results']))
    .map((it) => ({ title: it.title, link: it.link ?? it.url, snippet: it.snippet ?? it.description })).filter((it) => it.link);

export const ytSearch = async (query) =>
  (await listOf('youtube', query, ['items', 'results', 'videos'])).map((it) => {
    const snippet = it.snippet ?? it;
    const id = pick(it, ['videoId', 'id', 'vid']) ?? snippet.videoId;
    return { url: id ? `https://www.youtube.com/watch?v=${id.videoId ?? id}` : pick(it, ['url', 'link']), title: snippet.title };
  }).filter((it) => it.url);
