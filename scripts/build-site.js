// Builds the GitHub Pages demo into _site/. Run: node scripts/build-site.js
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), OUT = path.join(R, '_site');
const VERSION = 'v' + require(path.join(R, 'package.json')).version;
require('./build-app.js'); // echelon.html is built from src/ first
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ['app', 'demo', 'download']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const cp = (from, to) => fs.copyFileSync(path.join(R, from), path.join(OUT, to));
cp('echelon.html', 'app/echelon.html'); cp('tools/echelon-lists.html', 'app/echelon-lists.html'); cp('tools/echelon-guide.html', 'app/echelon-guide.html');
cp('test/mock.js', 'demo/mock.js'); cp('demo/seed.js', 'demo/seed.js'); cp('site/demo-boot.js', 'demo-boot.js');
// Download copies, the exact code this version runs. .txt so browsers show them instead of running them.
cp('echelon.html', 'download/echelon.html.txt'); cp('loader.html', 'download/loader.html.txt'); cp('loader.js', 'download/loader.js.txt'); cp('tools/echelon-lists.html', 'download/echelon-lists.html.txt'); cp('tools/echelon-guide.html', 'download/echelon-guide.html.txt');
// What changed: the newest CHANGELOG entry, shown in the demo's What changed panel.
const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cl = fs.readFileSync(path.join(R, 'CHANGELOG.md'), 'utf8').split(/\n(?=## )/).find(x => x.startsWith('## ' + VERSION)) || '';
const NEWS = cl.split('\n').slice(1).filter(l => /^\s*- /.test(l)).map(l => `<li class="${/^\s{2,}- /.test(l) ? 'sub' : ''}">${esc(l.replace(/^\s*- /, '')).replace(/`([^`]+)`/g, '<code>$1</code>')}</li>`).join('');
// version.json: Admin's Check for updates reads this to list what changed since the pasted version.
const VJ = fs.readFileSync(path.join(R, 'CHANGELOG.md'), 'utf8').split(/\n(?=## )/).filter(x => /^## v\d/.test(x)).slice(0, 40).map(x => {
  const h = x.match(/^## (v[\d.]+)(?: \(([^)]+)\))?/);
  return { v: h[1], date: h[2] || '', items: x.split('\n').slice(1).filter(l => /^- /.test(l)).map(l => l.slice(2).replace(/`([^`]+)`/g, '$1')) };
});
fs.writeFileSync(path.join(OUT, 'app/version.json'), JSON.stringify({ version: VERSION, changes: VJ }, null, 1));
const fill = (s) => s.split('{{VERSION}}').join(VERSION).split('{{NEWS}}').join(NEWS);
fs.writeFileSync(path.join(OUT, 'index.html'), fill(fs.readFileSync(path.join(R, 'site/index.template.html'), 'utf8')).replace('{{LOADER}}', () => fs.readFileSync(path.join(R, 'loader.html'), 'utf8')));
fs.writeFileSync(path.join(OUT, 'setup.html'), fill(fs.readFileSync(path.join(R, 'site/setup.html'), 'utf8')));
if (fs.existsSync(path.join(R, 'CNAME'))) cp('CNAME', 'CNAME');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('Built _site for', VERSION);
