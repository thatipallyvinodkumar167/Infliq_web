// Vercel leaves out folders named node_modules, but Expo puts library fonts and images under dist/assets/node_modules.
// Move them to dist/assets/vendor and point the bundles at the new place.
import fs from 'node:fs';
import path from 'node:path';

// Canonical and sharing tags must name the address the site is really served from. Vercel provides its production
// domain at build time (the custom domain once one is attached); SITE_URL overrides it.
const site = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
if (site) {
  for (const name of ['index.html', 'robots.txt', 'sitemap.xml']) {
    const page = path.join('dist', name);
    fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replaceAll('https://www.infliq.in', site.replace(/\/+$/, '')));
  }
}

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
