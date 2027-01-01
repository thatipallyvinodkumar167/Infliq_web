// Vercel leaves out folders named node_modules, but Expo puts library fonts and images under dist/assets/node_modules.
// Move them to dist/assets/vendor and point the bundles at the new place.
import fs from 'node:fs';
import path from 'node:path';

const from = path.join('dist', 'assets', 'node_modules');
if (fs.existsSync(from)) {
  fs.renameSync(from, path.join('dist', 'assets', 'vendor'));
  for (const name of fs.readdirSync('dist', { recursive: true })) {
    const file = path.join('dist', String(name));
    if (!/\.(js|html|css|json)$/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    if (text.includes('assets/node_modules/')) fs.writeFileSync(file, text.replaceAll('assets/node_modules/', 'assets/vendor/'));
  }
}
