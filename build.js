const fs = require('fs');
const path = require('path');

const root = __dirname;
const dist = path.join(root, 'dist');
const publicFiles = ['index.html', 'robots.txt', 'sitemap.xml', 'manifest.webmanifest', 'aurix-wordmark.png'];
const publicDirs = ['brand-kit'];

for (const file of publicFiles) {
  const source = path.join(root, file);
  if (!fs.existsSync(source)) throw new Error(`Missing build input: ${file}`);
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
for (const file of publicFiles) fs.copyFileSync(path.join(root, file), path.join(dist, file));
for (const dir of publicDirs) fs.cpSync(path.join(root, dir), path.join(dist, dir), { recursive: true });
console.log(`built dist with ${publicFiles.join(', ')}`);
