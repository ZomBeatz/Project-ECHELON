// Echelon home demo: a fake SharePoint site that runs the real loader.html and AppRegistry items.
// Start: node demo/server.js   then open http://localhost:4173
// Edit echelon.html (or any file in appregistry.json), refresh the browser, and you see the change.
const http = require('http');
const fs = require('fs');
const path = require('path');
const makeMock = require('../test/mock');
const { seedDemo } = require('./seed');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(__dirname, 'data.json');
const PORT = Number(process.env.PORT) || 4173;
const PAGE = '/teams/DemoSite/SitePages/Echelon.aspx';

const mock = makeMock();
const save = () => {
  const out = {};
  for (const k in mock.lists) if (k !== 'AppRegistry') out[k] = mock.lists[k];
  fs.writeFileSync(DATA, JSON.stringify(out));
};
const reset = () => { seedDemo(mock); save(); };
if (fs.existsSync(DATA)) {
  seedDemo(mock); // makes sure every list in the schema exists
  try { Object.assign(mock.lists, JSON.parse(fs.readFileSync(DATA, 'utf8'))); } catch (e) { console.warn('demo/data.json unreadable, starting fresh'); reset(); }
} else reset();

// AppRegistry is rebuilt from the files on disk on every request.
const loadRegistry = () => {
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'appregistry.json'), 'utf8'));
  mock.lists.AppRegistry.items = Object.entries(map).map(([title, file], i) => ({ Id: i + 1, Title: title, Payload: fs.readFileSync(path.join(ROOT, file), 'utf8') }));
};

const cookie = (req, k) => { const m = (req.headers.cookie || '').match(new RegExp('(?:^|; )' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; };
const setUser = (req) => {
  const email = cookie(req, 'demoAs') || 'alex.morgan@us.af.mil';
  const m = mock.lists.Ech_Members.items.find(x => String(x.Email).toLowerCase() === email.toLowerCase());
  Object.assign(mock.user, { Title: m ? m.Title : email, Email: email, UserPrincipalName: email, LoginName: 'i:0#.f|membership|' + email });
};

const shell = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Echelon (home demo)</title>
<style>
body{margin:0;background:#faf9f8;font-family:"Segoe UI",system-ui,sans-serif;color:#323130}
.demo{background:#fff4ce;border-bottom:1px solid #e0c36a;padding:6px 16px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:13px}
.demo b{color:#6b4105}.demo select,.demo button,.demo a{font:inherit;font-size:13px}
.demo button{border:1px solid #c8a740;background:#fff;border-radius:6px;padding:3px 10px;cursor:pointer}
.suite{height:48px;background:#1f1f1f;color:#fff;display:flex;align-items:center;padding:0 16px;font-weight:600;font-size:15px;gap:16px}
.suite .dots{display:grid;grid-template-columns:repeat(3,4px);gap:3px}.suite .dots i{width:4px;height:4px;background:#fff;border-radius:50%;display:block}
.site{background:#fff;border-bottom:1px solid #edebe9;padding:18px 32px;display:flex;align-items:center;gap:14px}
.site .logo{width:48px;height:48px;border-radius:6px;background:#0b1f4b;color:#f5b942;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px}
.site h1{font-size:22px;font-weight:600;margin:0}.site nav{font-size:14px;color:#605e5c;margin-top:4px}
.canvas{max-width:1240px;margin:0 auto;padding:16px 24px 40px}
.ptitle{font-size:28px;font-weight:600;margin:8px 0 12px}
</style></head><body>
<div class="demo"><b>HOME DEMO</b><span>Fake SharePoint on this computer. Nothing here reaches DAF365.</span>
<label>View as <select id="d-as"><option>Loading...</option></select></label>
<label>App <select id="d-app"></select></label>
<a id="d-edit" href="#">Preview edit mode</a>
<button type="button" id="d-reset">Reset demo data</button></div>
<div class="suite"><span class="dots">${'<i></i>'.repeat(9)}</span><span>SharePoint</span></div>
<div class="site"><div class="logo">B</div><div><h1>Demo Site</h1><nav>Home &nbsp; Documents &nbsp; Pages &nbsp; Site contents</nav></div></div>
<div class="canvas"><div class="ptitle">Echelon</div>
${fs.readFileSync(path.join(ROOT, 'loader.html'), 'utf8')}
</div>
<script>
(async () => {
  const H = { Accept: 'application/json;odata=nometadata' };
  const j = (u) => fetch(u, { headers: H }).then(r => r.json()).then(x => x.value || []);
  const qs = new URLSearchParams(location.search);
  const me = (document.cookie.match(/(?:^|; )demoAs=([^;]*)/) || [])[1];
  const mem = await j("/_api/web/lists/getByTitle('Ech_Members')/items");
  const as = document.getElementById('d-as');
  as.innerHTML = mem.map(m => '<option value="' + m.Email + '">' + m.Title + ' (' + m.RoleLevel + ', ' + m.TeamName + ')</option>').join('') + '<option value="nobody@us.af.mil">Someone not on the roster</option>';
  as.value = me ? decodeURIComponent(me) : 'alex.morgan@us.af.mil';
  as.onchange = () => { document.cookie = 'demoAs=' + encodeURIComponent(as.value) + '; path=/'; location.reload(); };
  const apps = await j("/_api/web/lists/getByTitle('AppRegistry')/items?$select=Title");
  const ap = document.getElementById('d-app');
  ap.innerHTML = '<option value="">(default)</option>' + apps.map(a => '<option>' + a.Title + '</option>').join('') + '<option value="?">(list all items)</option>';
  ap.value = qs.has('app') ? (qs.get('app') || '?') : '';
  ap.onchange = () => { const u = new URL(location.href); u.searchParams.delete('mode'); if (ap.value === '') u.searchParams.delete('app'); else u.searchParams.set('app', ap.value === '?' ? '' : ap.value); location.href = u; };
  const ed = document.getElementById('d-edit'), u = new URL(location.href);
  if (u.searchParams.get('mode') === 'edit') { ed.textContent = 'Leave edit mode'; u.searchParams.delete('mode'); } else u.searchParams.set('mode', 'edit');
  ed.href = u;
  document.getElementById('d-reset').onclick = async () => { if (!confirm('Reset all demo data back to the starting sample?')) return; await fetch('/demo/reset', { method: 'POST' }); location.reload(); };
})();
</script></body></html>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/') { res.writeHead(302, { Location: PAGE }); return res.end(); }
  if (url.pathname === '/demo/reset' && req.method === 'POST') { reset(); res.writeHead(204); return res.end(); }
  if (url.pathname.includes('/_api/')) {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        loadRegistry(); setUser(req);
        const r = mock.handle(req.method, url.href, body, req.headers);
        if (req.method === 'POST' && !url.pathname.endsWith('/contextinfo') && r.status < 300) save();
        res.writeHead(r.status, r.contentType ? { 'Content-Type': r.contentType } : {});
        res.end(r.body);
      } catch (e) { console.error(e); res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { message: { value: e.message } } })); }
    });
    return;
  }
  if (url.pathname.toLowerCase().endsWith('.aspx')) {
    try { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(shell()); }
    catch (e) { res.writeHead(500); return res.end(String(e)); }
  }
  res.writeHead(404); res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => console.log(`Echelon home demo: http://localhost:${PORT}  (Ctrl+C to stop)`));
