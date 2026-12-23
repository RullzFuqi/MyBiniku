/** Plugin auto action berkala untuk chat yang aktif. */
export default {
  name: 'auto-chat',
  trigger: 'action:time@*/30 * * * *',
  run: async ({ chats, busyness, contextFor }) => {
    for (const jid of chats) {
      const chance = jid.endsWith('@g.us') ? Math.min(0.03 + busyness(jid) / 500, 0.2) : 0.08;
      if (Math.random() < chance) await contextFor(jid).initiate(`Sekarang jam ${new Date().getHours()}.`);
    }
  },
};
