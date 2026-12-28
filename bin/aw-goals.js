#!/usr/bin/env node
import { install, uninstall } from '../lib/install.js';

const HELP = `aw-goals: goals and limits inside your ActivityWatch dashboard

  npx aw-goals install     add the Goals page to ActivityWatch
  npx aw-goals uninstall   remove it (your saved goals are kept)
`;

try {
  const command = process.argv[2];
  if (command === 'install') {
    const { config } = install();
    console.log(`Installed. One line was added to:
  ${config}

Next:
  1. Quit ActivityWatch and open it again.
  2. Open http://localhost:5600/pages/aw-goals/

To show it in your Activity view:
  Edit view > Add visualization > cogwheel > Custom Visualization
  Watcher name: aw-goals
  Title: Goals
  Then click Save.`);
  } else if (command === 'uninstall') {
    uninstall();
    console.log('Removed. Restart ActivityWatch to finish. Your saved goals were kept.');
  } else {
    console.log(HELP);
    if (command && !['help', '--help', '-h'].includes(command)) process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
