// Joins src/ into the single echelon.html that gets pasted into SharePoint (AppRegistry).
// Edit the files in src/, never echelon.html. Run: node scripts/build-app.js
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), S = (f) => fs.readFileSync(path.join(R, 'src', f), 'utf8');
const js = fs.readdirSync(path.join(R, 'src')).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const out = '<style>\n' + S('style.css') + '</style>\n' + S('mount.html') + '<script>\n' + js.map(S).join('') + '</script>\n';
fs.writeFileSync(path.join(R, 'echelon.html'), out);
if (require.main === module) console.log('Built echelon.html from', js.length + 2, 'files,', Math.round(out.length / 1024), 'KB');
