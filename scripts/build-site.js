// Builds the GitHub Pages demo into _site/. Run: node scripts/build-site.js
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), OUT = path.join(R, '_site');
const VERSION = 'v' + require(path.join(R, 'package.json')).version;
require('./build-app.js'); // echelon.html is built from src/ first
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ['app', 'demo', 'download']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const cp = (from, to) => fs.copyFileSync(path.join(R, from), path.join(OUT, to));
// Echelon in pieces (scripts/split-app.js): app/echelon.html is the starter for the item named Echelon, and the pieces go in
// Echelon-Part-1, Echelon-Part-2 and so on. The starter carries the version line, so Update now in older versions (which saved
// app/echelon.html into the Echelon item) moves a site over: the starter then offers to download the pieces.
const { split } = require('./split-app.js');
const SP = split(fs.readFileSync(path.join(R, 'echelon.html'), 'utf8'), VERSION);
const STARTER = `<!-- ECH_VERSION = '${VERSION}' -->\n` + fs.readFileSync(path.join(R, 'starter.html'), 'utf8');
const wr = (to, txt) => fs.writeFileSync(path.join(OUT, to), txt);
wr('app/echelon.html', STARTER); wr('download/echelon.html.txt', STARTER);
SP.parts.forEach((p, i) => { wr(`app/echelon-part-${i + 1}.html`, p); wr(`download/echelon-part-${i + 1}.txt`, p); });
wr('app/echelon-parts.json', JSON.stringify({ version: VERSION, sha: SP.sha, total: SP.total }));
cp('echelon.html', 'app/echelon-full.html'); cp('echelon.html', 'download/echelon-full.html.txt');
cp('tools/echelon-lists.html', 'app/echelon-lists.html'); cp('tools/echelon-guide.html', 'app/echelon-guide.html');
cp('test/mock.js', 'demo/mock.js'); cp('demo/seed.js', 'demo/seed.js'); cp('site/demo-boot.js', 'demo-boot.js');
// Download copies, the exact code this version runs. .txt so browsers show them instead of running them.
cp('loader.html', 'download/loader.html.txt'); cp('loader.js', 'download/loader.js.txt'); cp('tools/echelon-lists.html', 'download/echelon-lists.html.txt'); cp('tools/echelon-guide.html', 'download/echelon-guide.html.txt');
// What changed: the newest CHANGELOG entry, shown in the demo's What changed panel.
const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cl = fs.readFileSync(path.join(R, 'CHANGELOG.md'), 'utf8').split(/\n(?=## )/).find(x => x.startsWith('## ' + VERSION)) || '';
const NEWS = cl.split('\n').slice(1).filter(l => /^\s*- /.test(l)).map(l => `<li class="${/^\s{2,}- /.test(l) ? 'sub' : ''}">${esc(l.replace(/^\s*- /, '')).replace(/`([^`]+)`/g, '<code>$1</code>')}</li>`).join('');
// version.json: Admin's Check for updates reads this to list what changed since the pasted version.
const VJ = fs.readFileSync(path.join(R, 'CHANGELOG.md'), 'utf8').split(/\n(?=## )/).filter(x => /^## v\d/.test(x)).slice(0, 40).map(x => {
  const h = x.match(/^## (v[\d.]+)(?: \(([^)]+)\))?/);
  return { v: h[1], date: h[2] || '', items: x.split('\n').slice(1).filter(l => /^- /.test(l)).map(l => l.slice(2).replace(/`([^`]+)`/g, '$1')) };
});
fs.writeFileSync(path.join(OUT, 'app/version.json'), JSON.stringify({ version: VERSION, parts: SP.total, changes: VJ }, null, 1));
// The demo loads Echelon the way a site does: the starter in Echelon, the pieces in Echelon-Part-1 and on.
const APPS = JSON.stringify(Object.assign({ Echelon: 'app/echelon.html?v=' + VERSION }, ...SP.parts.map((p, i) => ({ ['Echelon-Part-' + (i + 1)]: `app/echelon-part-${i + 1}.html?v=${VERSION}` })), { 'Echelon-Lists': 'app/echelon-lists.html?v=' + VERSION }));
const PIECES = SP.parts.map((p, i) => `<tr><td><code>Echelon-Part-${i + 1}</code></td><td><a href="download/echelon-part-${i + 1}.txt">Piece ${i + 1} of ${SP.total}</a> (${Math.round(p.length / 1024)} KB)</td></tr>`).join('');
const fill = (s) => s.split('{{VERSION}}').join(VERSION).split('{{NEWS}}').join(NEWS).split('{{APPS}}').join(APPS).split('{{PIECES}}').join(PIECES).split('{{PARTS}}').join(String(SP.total));
fs.writeFileSync(path.join(OUT, 'index.html'), fill(fs.readFileSync(path.join(R, 'site/index.template.html'), 'utf8')).replace('{{LOADER}}', () => fs.readFileSync(path.join(R, 'loader.html'), 'utf8')));
fs.writeFileSync(path.join(OUT, 'setup.html'), fill(fs.readFileSync(path.join(R, 'site/setup.html'), 'utf8')));
if (fs.existsSync(path.join(R, 'CNAME'))) cp('CNAME', 'CNAME');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('Built _site for', VERSION, 'with Echelon in', SP.total, 'pieces');
