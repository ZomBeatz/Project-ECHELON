// Builds tools/echelon-guide.html (the guide page admins can add as the Echelon-Guide item) from the GUIDE list in src/13-guide.js,
// so the page and Help > Full guide always say the same thing. Run by scripts/build-app.js.
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
module.exports = () => {
  const src = fs.readFileSync(path.join(R, 'src', '13-guide.js'), 'utf8');
  const m = src.match(/const GUIDE = (\[[\s\S]*?\n  \]);/); if (!m) throw new Error('src/13-guide.js has no GUIDE list');
  const GUIDE = Function('"use strict"; return ' + m[1])();
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const body = (lines) => { let out = '', ol = '', ul = ''; const flush = () => { if (ol) out += `<ol>${ol}</ol>`; if (ul) out += `<ul>${ul}</ul>`; ol = ul = ''; };
    lines.forEach(l => { const n = l.match(/^(\d+)\. (.*)$/); if (n) { if (ul) flush(); ol += `<li>${esc(n[2])}</li>`; } else if (l.startsWith('- ')) { if (ol) flush(); ul += `<li>${esc(l.slice(2))}</li>`; } else { flush(); out += l.startsWith('! ') ? `<p class="tip">${esc(l.slice(2))}</p>` : `<p>${esc(l)}</p>`; } });
    flush(); return out; };
  const who = { lead: 'For leads', admin: 'For admins' };
  const secs = [...new Set(GUIDE.map(g => g[1]))], sid = (s) => 'g-' + s.toLowerCase().replace(/[^a-z]+/g, '-');
  const html = `<style>
#echg{font:15px/1.6 "Inter","Segoe UI",system-ui,sans-serif;color:#18212c;background:#eceff3;max-width:1100px;margin:10px auto;border:1px solid #d5dbe2;border-radius:6px;display:grid;grid-template-columns:240px minmax(0,1fr)}
#echg .ban{grid-column:1/-1;background:#007a33;color:#fff;text-align:center;font-weight:700;font-size:12px;padding:3px;border-radius:6px 6px 0 0}
#echg nav{padding:16px 14px;border-right:1px solid #d5dbe2;position:sticky;top:0;align-self:start;max-height:100vh;overflow:auto;background:#fff}
#echg nav b{display:block;margin-bottom:8px}#echg nav a{display:block;color:#24476f;text-decoration:none;padding:2px 6px;border-radius:3px;font-size:14px}#echg nav a:hover{background:#e3e9f1}
#echg nav .s{font-weight:600;color:#5a6573;font-size:13px;margin:10px 0 2px 6px}
#echg main{padding:20px 28px;background:#fff;border-radius:0 0 6px 0}
#echg h1{font-size:24px;margin:0 0 6px;font-weight:600}#echg h2{font-size:19px;margin:28px 0 6px;padding-top:10px;border-top:1px solid #d5dbe2;font-weight:600}#echg h3{font-size:15.5px;margin:16px 0 4px;font-weight:600}
#echg .who{font-size:12px;font-weight:600;color:#5a6573;margin-left:6px}
#echg .tip{background:#f3f5f8;border:1px solid #d5dbe2;padding:8px 12px;border-radius:4px;margin:10px 0}
#echg ol,#echg ul{padding-left:22px}
@media (max-width:800px){#echg{grid-template-columns:1fr}#echg nav{position:static;border-right:0;border-bottom:1px solid #d5dbe2;max-height:none}}
</style>
<div id="echg">
<div class="ban">UNCLASSIFIED // CUI WHERE MARKED. DO NOT ENTER CLASSIFIED INFORMATION OR PHI</div>
<nav aria-label="Guide contents"><b>Echelon guide</b>
${secs.map(s => `<div class="s"><a href="#${sid(s)}">${esc(s)}</a></div>${GUIDE.filter(g => g[1] === s).map(g => `<a href="#g-${g[0]}">${esc(g[2])}</a>`).join('')}`).join('\n')}
<a href="#" id="echg-back">Back to Echelon</a></nav>
<main>
<h1>Echelon guide</h1>
<p>Every part of Echelon, step by step. Inside Echelon, press ? and Full guide, or type what you want to do in the search box.</p>
${secs.map(s => `<h2 id="${sid(s)}">${esc(s)}</h2>\n${GUIDE.filter(g => g[1] === s).map(g => `<h3 id="g-${g[0]}">${esc(g[2])}${who[g[3]] ? `<span class="who">${who[g[3]]}</span>` : ''}</h3>${body(g[5])}`).join('\n')}`).join('\n')}
</main></div>
<script>
(function () { var b = document.getElementById('echg-back'); if (b) b.onclick = function (e) { e.preventDefault(); var u = new URL(location.href); u.searchParams.delete('app'); u.hash = ''; location.href = u.toString(); }; })();
</script>
`;
  fs.writeFileSync(path.join(R, 'tools', 'echelon-guide.html'), html);
  return GUIDE.length;
};
