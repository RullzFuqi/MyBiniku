/** Plugin reaksi acak untuk event grup dan panggilan. */
const react = (signal, note) => ({
  name: `on-${signal}`,
  trigger: `action:${signal}`,
  run: async ({ initiate }) => {
    if (Math.random() < 0.4) await initiate(note);
  },
});

export default [
  react('participant-add', 'Ada member baru masuk grup.'),
  react('participant-remove', 'Ada member keluar grup.'),
  react('participant-promote', 'Ada member jadi admin.'),
  react('participant-demote', 'Ada admin diturunkan.'),
  react('call', 'Barusan dia menelepon.'),
];
