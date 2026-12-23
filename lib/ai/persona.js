/** Pencarian persona karakter anime dari beberapa sumber. */
import { axios } from '../nexus.js';
import { log } from '../ui.js';

const options = { timeout: 30000 };
const matches = (name, query) => query.toLowerCase().split(/\s+/).some((word) => name?.toLowerCase().includes(word));
const compose = (character, title, personality, url) => `character: ${character}\ntitle: ${title ?? '-'}\npersonality: ${personality}\nurl: ${url}`;

const sources = {
  async AniPersonaCaps(query) {
    const { data } = await axios.get('https://datasets-server.huggingface.co/search', {
      ...options,
      params: { dataset: 'mrzjy/AniPersonaCaps', config: 'default', split: 'train', query, offset: 0, length: 10 },
    });
    const row = data.rows.map((r) => r.row).find((r) => matches(r.character, query));
    return row && compose(row.character, row.title, `${JSON.stringify(row.personality)}\nappearance: ${JSON.stringify(row.appearance)}`, row.url);
  },
  async AniList(query) {
    const gql = 'query($q:String){Character(search:$q){name{full} description siteUrl media(perPage:1){nodes{title{romaji}}}}}';
    const { data } = await axios.post('https://graphql.anilist.co', { query: gql, variables: { q: query } }, options);
    const hit = data.data.Character;
    return hit?.description && compose(hit.name.full, hit.media.nodes[0]?.title.romaji, hit.description, hit.siteUrl);
  },
  async Jikan(query) {
    const { data } = await axios.get('https://api.jikan.moe/v4/characters', { ...options, params: { q: query, limit: 5, order_by: 'favorites', sort: 'desc' } });
    const hit = data.data.find((c) => c.about && matches(c.name, query));
    return hit && compose(hit.name, null, hit.about, hit.url);
  },
};

export const findPersona = async (query) => {
  for (const [name, search] of Object.entries(sources)) {
    try {
      const result = await search(query);
      if (result) {
        log.ok(`Persona ditemukan di ${name}`);
        return result.slice(0, 4000);
      }
      log.warn(`${name}: tidak ditemukan`);
    } catch (error) {
      log.warn(`${name}: ${error.message}`);
    }
  }
  return null;
};
