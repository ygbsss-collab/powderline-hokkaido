import {build} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';

await build({
  entryPoints: ['src/ride-activity-entry.mjs'],
  outfile: 'dist/ride-activity-import.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2022'],
  legalComments: 'eof'
});
const license = await readFile('node_modules/fit-file-parser/LICENSE', 'utf8');
await writeFile('dist/vendor/fit-file-parser-LICENSE.txt', license.trimEnd() + '\n');
