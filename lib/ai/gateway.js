import axios from 'axios';

export const ask = async ({ content, user, prompt, imageBuffer }) => {
  const { data } = await axios.post('https://ai.siputzx.my.id/', { content, user, prompt, imageBuffer, model: 'gemini' }, { timeout: 90000, maxBodyLength: Infinity });
  if (!data?.result) throw new Error('AI Gateway tidak mengembalikan result');
  return String(data.result).trim();
};
