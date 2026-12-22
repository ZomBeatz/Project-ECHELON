// Splits echelon.html into pieces small enough for one SharePoint item each.
// SharePoint refuses an AppRegistry item over about 1 MB ("Item length is too long"), in the list form and through REST alike,
// and Echelon passed that in v0.0.63. So the item named Echelon holds a small starter (starter.html), and the app itself goes
// into the items Echelon-Part-1, Echelon-Part-2 and so on. The starter reads them, checks they belong together and joins them.
//
// Each piece starts with one line the starter reads:  <!--ech-part 2/5 v0.0.65 1a2b3c4d5e6f7a8b-->
// (piece number, how many pieces, version, and the first 16 hex digits of the SHA-256 of the whole joined app).
// Pieces are cut where both sides are visible characters, so a paste that trims spaces or line breaks at the ends changes nothing.
const crypto = require('crypto');

const PART_MAX = 240000; // characters per piece: well under the 1 MB item limit, even as JSON with every quote escaped
const ITEM_MAX = 1000000; // the app never saves more than this into one item (Update now checks before it saves anything)
const HEAD = /^\s*<!--ech-part (\d+)\/(\d+) (v[\d.]+) ([0-9a-f]{16})-->\s*/;

const clean = (app) => String(app).replace(/\r/g, '').trim();
const sha16 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
const okCut = (s, i) => /\S/.test(s[i - 1]) && /\S/.test(s[i]) && !(s.charCodeAt(i) >= 0xDC00 && s.charCodeAt(i) <= 0xDFFF);

function split(app, version, max = PART_MAX) {
  const body = clean(app), sha = sha16(body);
  const total = Math.max(1, Math.ceil(body.length / max)), size = Math.ceil(body.length / total);
  const cuts = [0];
  for (let i = 1; i < total; i++) { let c = i * size; while (c < body.length && !okCut(body, c)) c++; cuts.push(c); }
  cuts.push(body.length);
  const chunks = cuts.slice(1).map((c, i) => body.slice(cuts[i], c));
  if (chunks.join('') !== body || chunks.some(c => !c || c.length > max + 2000)) throw new Error('split-app: the pieces do not join back into the app');
  const parts = chunks.map((c, i) => `<!--ech-part ${i + 1}/${total} ${version} ${sha}-->\n${c}\n`);
  return { version, sha, total, parts };
}

// The same join the starter does, for tests and the build's own check.
function join(payloads) {
  const got = {}; let total = 0, ver = '', sha = '';
  for (const p of payloads) { const t = String(p || '').replace(/\r/g, ''), m = t.match(HEAD); if (!m) continue; got[m[1]] = t.slice(m[0].length).trim(); total = +m[2]; ver = m[3]; sha = m[4]; }
  const body = Array.from({ length: total }, (_, i) => got[i + 1]);
  if (!total || body.some(x => x == null)) return null;
  const s = body.join('');
  return sha16(s) === sha ? { version: ver, sha, body: s } : null;
}

// AppRegistry as a set-up site has it, from appregistry.json: echelon.html becomes the starter (item Echelon) and its pieces
// (Echelon-Part-1 and on). Used by the tests and the local demo.
function registryItems(root) {
  const fs = require('fs'), path = require('path'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const out = [];
  for (const [title, file] of Object.entries(JSON.parse(read('appregistry.json')))) {
    const txt = read(file);
    if (file !== 'echelon.html') { out.push({ Title: title, Payload: txt }); continue; }
    const sp = split(txt, (txt.match(/ECH_VERSION = '(v[\d.]+)'/) || [])[1] || 'v0.0.0');
    out.push({ Title: title, Payload: read('starter.html') });
    sp.parts.forEach((p, i) => out.push({ Title: `${title}-Part-${i + 1}`, Payload: p }));
  }
  return out.map((x, i) => Object.assign({ Id: i + 1 }, x));
}

module.exports = { split, join, sha16, clean, registryItems, PART_MAX, ITEM_MAX, HEAD };
