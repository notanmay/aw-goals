import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { editConfig, install, uninstall } from '../lib/install.js';

const CONFIG = '[server]\n#port = "5600"\n\n[server.custom_static]\nother = "/x"\n\n[server-testing.custom_static]\n';

test('adds one line in the right section, and removes only that line', () => {
  const added = editConfig(CONFIG, '/page');
  assert.equal(added, CONFIG.replace('other', 'aw-goals = "/page"\nother'));
  assert.equal(editConfig(added, '/page'), added, 'installing twice changes nothing');
  assert.equal(editConfig(added, null), CONFIG);
});

test('handles a missing section and Windows paths', () => {
  assert.equal(
    editConfig('[server]\n', 'C:\\a'),
    '[server]\n\n[server.custom_static]\naw-goals = "C:\\\\a"\n'
  );
});

test('installs, keeps a backup and uninstalls', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aw-goals-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const where = { config: path.join(dir, 'aw-server.toml'), page: path.join(dir, 'page') };

  assert.throws(() => install(where), /Could not find/);
  fs.writeFileSync(where.config, CONFIG);
  install(where);
  assert.ok(fs.existsSync(path.join(where.page, 'index.html')));
  assert.equal(fs.readFileSync(`${where.config}.before-aw-goals`, 'utf8'), CONFIG);

  uninstall(where);
  assert.equal(fs.readFileSync(where.config, 'utf8'), CONFIG);
  assert.ok(!fs.existsSync(where.page));
});
