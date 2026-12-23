/** Pemuatan plugin dan dispatcher pesan, action, serta jadwal. */
import { fsp as fs, path, pathToFileURL, cron } from './nexus.js';
import { log } from './ui.js';

const channels = new Map([['message', new Map()], ['action', new Map()]]);
let jobs = [];

const parse = (plugin) => {
  const [, kind, spec] = /^(message|action):(.+)$/s.exec(plugin?.trigger ?? '') ?? [];
  if (!plugin?.name || !kind || typeof plugin.run !== 'function') return null;
  const [signal, expression] = kind === 'action' ? spec.split('@') : [plugin.name];
  return { ...plugin, kind, spec, signal: signal.trim(), expression };
};

export const load = async (root) => {
  channels.forEach((c) => c.clear());
  const files = (await fs.readdir(root, { recursive: true })).filter((f) => /\.m?js$/.test(f));
  for (const file of files) {
    try {
      const module = await import(pathToFileURL(path.join(root, file)));
      const found = new Set(Object.values(module).flat().map(parse).filter(Boolean));
      for (const unit of found) {
        const channel = channels.get(unit.kind);
        const key = unit.kind === 'message' ? unit.name : unit.signal;
        if (unit.kind === 'message') channel.set(key, unit);
        else channel.set(key, [...(channel.get(key) ?? []), unit]);
      }
    } catch (error) {
      log.error(`Plugin ${file}: ${error.message}`);
    }
  }
  const actions = [...channels.get('action').values()].flat().length;
  log.ok(`Plugin: ${channels.get('message').size} message, ${actions} action`);
};

export const commands = () =>
  [...channels.get('message').values()].map((u) => ({
    description: [u.spec, u.desc].filter(Boolean).join('. '),
    output: { cmd: u.name, msg: 'isi dengan kata kunci inti dari permintaan user' },
  }));

const invoke = async (unit, context) => {
  log.info(`Plugin ${unit.name} dijalankan`);
  try {
    await unit.run(context);
  } catch (error) {
    log.error(`${unit.name}: ${error.message}`);
    return false;
  }
  return true;
};

export const route = (cmd, context) => {
  const unit = channels.get('message').get(cmd);
  return unit ? invoke(unit, context) : null;
};

export const emit = async (signal, context) => {
  for (const unit of channels.get('action').get(signal) ?? []) await invoke(unit, context);
};

export const arm = (factory) => {
  jobs.forEach((job) => job.stop());
  jobs = (channels.get('action').get('time') ?? [])
    .filter((u) => cron.validate(u.expression ?? ''))
    .map((u) => cron.schedule(u.expression, () => invoke(u, factory())));
};

export const disarm = () => jobs.forEach((job) => job.stop());
