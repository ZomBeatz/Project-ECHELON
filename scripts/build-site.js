// Builds the GitHub Pages demo into _site/. Run: node scripts/build-site.js
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), OUT = path.join(R, '_site');
const VERSION = 'v' + require(path.join(R, 'package.json')).version;
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ['app', 'demo', 'download']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const cp = (from, to) => fs.copyFileSync(path.join(R, from), path.join(OUT, to));
cp('echelon.html', 'app/echelon.html'); cp('tools/echelon-lists.html', 'app/echelon-lists.html');
cp('test/mock.js', 'demo/mock.js'); cp('demo/seed.js', 'demo/seed.js'); cp('site/demo-boot.js', 'demo-boot.js');
// Download copies, the exact code this version runs. .txt so browsers show them instead of running them.
cp('echelon.html', 'download/echelon.html.txt'); cp('loader.html', 'download/loader.html.txt'); cp('tools/echelon-lists.html', 'download/echelon-lists.html.txt');
const fill = (s) => s.split('{{VERSION}}').join(VERSION);
fs.writeFileSync(path.join(OUT, 'index.html'), fill(fs.readFileSync(path.join(R, 'site/index.template.html'), 'utf8')).replace('{{LOADER}}', () => fs.readFileSync(path.join(R, 'loader.html'), 'utf8')));
fs.writeFileSync(path.join(OUT, 'setup.html'), fill(fs.readFileSync(path.join(R, 'site/setup.html'), 'utf8')));
if (fs.existsSync(path.join(R, 'CNAME'))) cp('CNAME', 'CNAME');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('Built _site for', VERSION);
