// Joins src/ into the single echelon.html that gets pasted into SharePoint (AppRegistry).
// Edit the files in src/, never echelon.html. Run: node scripts/build-app.js
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), S = (f) => fs.readFileSync(path.join(R, 'src', f), 'utf8');
const js = fs.readdirSync(path.join(R, 'src')).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const out = '<style>\n' + S('style.css') + '</style>\n' + S('mount.html') + '<script>\n' + js.map(S).join('') + '</script>\n';
fs.writeFileSync(path.join(R, 'echelon.html'), out);
// loader.js: the same loader as loader.html, as a file. For sites where SharePoint's script policy blocks script typed into the
// Script Editor web part: put loader.js in a site library and point a script tag at it (docs/GO-LIVE.md). Built from loader.html so they never differ.
const loader = fs.readFileSync(path.join(R, 'loader.html'), 'utf8'), body = (loader.match(/<script>\n?([\s\S]*?)<\/script>/) || [])[1];
if (!body) throw new Error('loader.html has no <script> block');
fs.writeFileSync(path.join(R, 'loader.js'), `/* Echelon AppRegistry loader, as a file. Built from loader.html by scripts/build-app.js: edit loader.html, not this file.
   Use it when SharePoint's script policy blocks the loader pasted into the Modern Script Editor web part.
   1. Upload this file to a library on the Echelon site that Echelon Users can read, for example Site Assets.
   2. In the Script Editor web part, replace the loader with these two lines (use the file's own address):
      <div id="ech-mount" data-app="Echelon"></div>
      <script src="/sites/YourSite/SiteAssets/loader.js"></script> */
${body}`);
if (require.main === module) console.log('Built echelon.html from', js.length + 2, 'files,', Math.round(out.length / 1024), 'KB');
