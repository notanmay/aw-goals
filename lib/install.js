// Copies the page somewhere permanent and adds it to ActivityWatch's config.
// (npx keeps packages in a cache that can be cleared, so it can't be used directly.)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = 'aw-goals';
const SECTION = 'server.custom_static';
const SOURCE = fileURLToPath(new URL('../web', import.meta.url));

export function locations(platform = process.platform, env = process.env, home = os.homedir()) {
  if (platform === 'darwin') {
    const support = path.join(home, 'Library', 'Application Support');
    return {
      config: path.join(support, 'activitywatch', 'aw-server', 'aw-server.toml'),
      page: path.join(support, NAME),
    };
  }
  if (platform === 'win32') {
    const local = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return {
      config: path.join(local, 'activitywatch', 'activitywatch', 'aw-server', 'aw-server.toml'),
      page: path.join(local, NAME),
    };
  }
  const config = env.XDG_CONFIG_HOME || path.join(home, '.config');
  const data = env.XDG_DATA_HOME || path.join(home, '.local', 'share');
  return {
    config: path.join(config, 'activitywatch', 'aw-server', 'aw-server.toml'),
    page: path.join(data, NAME),
  };
}

/** Returns the config with our line set to `page`, or removed when `page` is null. */
export function editConfig(text, page) {
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  let start = lines.findIndex((line) => line.replace(/#.*/, '').replace(/\s/g, '') === `[${SECTION}]`);

  if (start === -1) {
    if (page === null) return text;
    while (lines.length > 0 && lines.at(-1).trim() === '') lines.pop();
    if (lines.length > 0) lines.push('');
    lines.push(`[${SECTION}]`, '');
    start = lines.length - 2;
  }
  let end = lines.findIndex((line, i) => i > start && /^\s*\[/.test(line));
  if (end === -1) end = lines.length;

  const ours = new RegExp(`^\\s*"?${NAME}"?\\s*=`);
  const body = lines.slice(start + 1, end).filter((line) => !ours.test(line));
  // A JSON string is also a valid TOML string, including Windows backslashes.
  if (page !== null) body.unshift(`${NAME} = ${JSON.stringify(page)}`);
  return [...lines.slice(0, start + 1), ...body, ...lines.slice(end)].join(newline);
}

function updateConfig(config, page) {
  const before = fs.readFileSync(config, 'utf8');
  const after = editConfig(before, page);
  if (after === before) return;
  const backup = `${config}.before-${NAME}`;
  if (!fs.existsSync(backup)) fs.copyFileSync(config, backup);
  fs.writeFileSync(config, after);
}

export function install({ config, page } = locations()) {
  if (!fs.existsSync(config)) {
    throw new Error(
      `Could not find ActivityWatch's config at:\n  ${config}\n` +
        'Start ActivityWatch once, then try again. (aw-server-rust is not supported yet.)'
    );
  }
  fs.rmSync(page, { recursive: true, force: true });
  fs.cpSync(SOURCE, page, { recursive: true });
  updateConfig(config, page);
  return { config, page };
}

export function uninstall({ config, page } = locations()) {
  if (fs.existsSync(config)) updateConfig(config, null);
  fs.rmSync(page, { recursive: true, force: true });
  return { config, page };
}
