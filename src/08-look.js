  /* ===================== Profiles (details and notes) ===================== */
  const myEmail = () => String((S.realMe && S.realMe.Email) || (S.user && S.user.Email) || '').toLowerCase();
  const myNotes = () => (S.notes || []).filter(n => String(n.AuthorEmail || '').toLowerCase() === myEmail());
  const canProfile = (m) => !!m && num(m.Id) !== num(S.me.Id) && (isAdmin() || areaOf(S.me, 'all').has(num(m.UnitId)));
  const chainUnits = (m) => { const out = []; let u = S.units.find(x => num(x.Id) === num(m.UnitId)), g = 0; while (u && g++ < 20) { out.push(num(u.Id)); u = S.units.find(x => num(x.Id) === num(u.ParentUnitId) && num(x.Id) !== num(u.Id)); } return out; };
  const renderProfile = () => {
    const m = S.allMembers.find(x => num(x.Id) === num(S.modal.id)); if (!m) return '';
    const notes = myNotes(), cu = chainUnits(m);
    const teamFields = notes.filter(n => n.Kind === 'Field' && cu.includes(num(n.UnitId)));
    const vals = notes.filter(n => n.Kind === 'Value' && num(n.MemberId) === num(m.Id));
    const names = [...new Set(teamFields.map(f => f.Field).concat(vals.map(v => v.Field)))];
    const log = notes.filter(n => n.Kind === 'Note' && num(n.MemberId) === num(m.Id)).sort((a, b) => String(b.CreatedAt).localeCompare(String(a.CreatedAt)));
    const wl = workload(), p = wl.people.find(x => num(x.m.Id) === num(m.Id)), open = openOwned(m).sort(byPriority), lead = cu.map(unitLead).find(x => x && num(x.Id) !== num(m.Id));
    const myTeamsList = S.units.filter(u => areaOf(S.me, 'all').has(num(u.Id)) && cu.includes(num(u.Id)));
    return `<div class="veil" id="ech-veil"><div class="modal wide" role="dialog" aria-label="Profile">
      <div class="ch"><h3>${esc(m.Title)}</h3><button type="button" class="btn sm" id="md-close">Close</button></div>
      <div class="row"><span class="chip">${esc(m.TeamName || '')}</span>${lead ? `<span class="muted">Lead: ${esc(lead.Title)}</span>` : ''}<span class="muted">${esc(m.Email || '')}</span>${p ? `<span class="chip ${p.band.cls}">${p.band.label} ${p.pts}/${p.cap} pts</span>` : ''}</div>
      <div class="cols2">
        <div class="stk">
          <h4>Details you track</h4>
          ${names.map(n => { const v = vals.find(x => x.Field === n); return `<div class="f"><label>${esc(n)}${teamFields.some(f => f.Field === n) ? ' <span class="muted" style="font-size:11px">(team field)</span>' : ''}</label><input class="inp pf-v" data-field="${esc(n)}" data-vid="${v ? v.Id : ''}" value="${esc(v ? v.Value : '')}" /></div>`; }).join('') || '<div class="muted">No details yet.</div>'}
          <div class="row"><input id="pf-new" class="inp grow" maxlength="60" placeholder="New detail, e.g. Shirt size, Next PT test" aria-label="New detail name" />
            <select id="pf-scope" class="sel" style="width:auto" aria-label="Who gets this detail"><option value="0">Just ${esc(m.Title)}</option>${myTeamsList.map(u => `<option value="${u.Id}">Everyone in ${esc(u.Title)}</option>`).join('')}</select>
            <button type="button" class="btn sm" id="pf-add">Add</button></div>
          <div><button type="button" class="btn pri" id="pf-save" data-id="${m.Id}">Save details</button></div>
          <h4>Notes</h4>
          <div class="row"><textarea id="pf-note" style="height:70px" placeholder="Feedback, kudos, follow-ups, anything you want to remember"></textarea></div>
          <div><button type="button" class="btn sm" id="pf-note-add" data-id="${m.Id}">Add note</button></div>
          ${log.map(n => `<div class="pnote"><div class="ch"><span class="muted" style="font-size:12px">${esc(fmtDay(localDay(n.CreatedAt)))}</span><button type="button" class="btn sm" data-pfdel="${n.Id}" aria-label="Delete note">Delete</button></div><div style="white-space:pre-wrap">${esc(n.Value)}</div></div>`).join('')}
          <div class="muted" style="font-size:12px">Private: only you can see what you write here (and site owners, once Echelon-Lists > Permissions is set up). Do not put personal phone numbers, home addresses, SSNs or medical details here: site owners and backups can see them. Those belong in the official recall roster or personnel system.</div>
        </div>
        <div class="stk">
          <h4>Open tasks (${open.length})</h4>
          ${open.map(t => `<div class="row" style="font-size:13px">${rankChip(t)}<button type="button" class="lnk" data-act="openModal" data-id="${t.Id}">${esc(t.Title)}</button>${dueChip(t)}</div>`).join('') || '<div class="muted">Nothing open.</div>'}
          <div><button type="button" class="btn sm" data-act="prioFor" data-id="${m.Id}">Set their priorities</button></div>
        </div>
      </div>
    </div></div>`;
  };

  /* ===== Personal look: saved on your own roster item (Ech_Members.Prefs), so it follows you ===== */
  const ACCENTS = [['#1d4ed8', 'Blue'], ['#0f766e', 'Teal'], ['#15803d', 'Green'], ['#7c3aed', 'Purple'], ['#be185d', 'Rose'], ['#c2410c', 'Orange'], ['#475569', 'Slate'], ['#0b1f4b', 'Navy']];
  // Fonts that come with Windows and Office, so they work on any DAF365 computer. "Your own" takes any installed font name.
  const FONTS = [['', 'Standard (Segoe UI)'], ['Calibri, "Segoe UI", sans-serif', 'Calibri'], ['Verdana, Geneva, sans-serif', 'Verdana (wide, easy to read)'], ['Tahoma, Verdana, sans-serif', 'Tahoma'], ['"Trebuchet MS", sans-serif', 'Trebuchet'],
    ['Candara, Calibri, sans-serif', 'Candara (soft)'], ['Corbel, "Segoe UI", sans-serif', 'Corbel'], ['"Century Gothic", "Segoe UI", sans-serif', 'Century Gothic (round)'], ['"Franklin Gothic Medium", "Arial Narrow", sans-serif', 'Franklin Gothic'], ['"Gill Sans MT", "Gill Sans", sans-serif', 'Gill Sans'],
    ['Bahnschrift, "Segoe UI", sans-serif', 'Bahnschrift (stencil-ish)'], ['"Lucida Sans Unicode", "Lucida Grande", sans-serif', 'Lucida Sans'], ['Georgia, "Times New Roman", serif', 'Georgia (serif)'], ['Cambria, Georgia, serif', 'Cambria (serif)'], ['Constantia, Georgia, serif', 'Constantia (serif)'],
    ['"Palatino Linotype", "Book Antiqua", Palatino, serif', 'Palatino (book)'], ['Garamond, "Times New Roman", serif', 'Garamond (classic)'], ['"Sitka Text", Georgia, serif', 'Sitka'], ['Consolas, "Courier New", monospace', 'Consolas (typewriter)'], ['"Lucida Console", Monaco, monospace', 'Lucida Console (terminal)'],
    ['"Courier New", Courier, monospace', 'Courier (old typewriter)'], ['"Comic Sans MS", "Comic Sans", cursive', 'Comic Sans'], ['"Segoe Print", "Comic Sans MS", cursive', 'Segoe Print (handwritten)'], ['"Ink Free", "Segoe Print", cursive', 'Ink Free (marker)'], ['"Segoe Script", cursive', 'Segoe Script (cursive)'],
    ['Impact, "Arial Black", sans-serif', 'Impact (headings)'], ['"Arial Black", Arial, sans-serif', 'Arial Black (headings)'], ['Rockwell, "Courier New", serif', 'Rockwell (slab)']];
  const SIZES = { S: 0.92, M: 1, L: 1.1, XL: 1.22 };
  // [name, light version, dark version, text on the light version]. Dark mode always uses the dark version with light text.
  const BGS = {
    none: ['Plain', '', '', 'dark'],
    sunrise: ['Sunrise', 'linear-gradient(135deg,#fde68a,#fca5a5)', 'linear-gradient(135deg,#7c2d12,#831843)', 'dark'],
    ocean: ['Ocean', 'linear-gradient(135deg,#bae6fd,#a5b4fc)', 'linear-gradient(135deg,#0c4a6e,#312e81)', 'dark'],
    forest: ['Forest', 'linear-gradient(135deg,#bbf7d0,#99f6e4)', 'linear-gradient(135deg,#14532d,#134e4a)', 'dark'],
    dusk: ['Dusk', 'linear-gradient(135deg,#c4b5fd,#f9a8d4)', 'linear-gradient(135deg,#4c1d95,#831843)', 'dark'],
    sand: ['Sand', 'linear-gradient(135deg,#fef3c7,#e7e5e4)', 'linear-gradient(135deg,#57534e,#44403c)', 'dark'],
    steel: ['Steel', 'linear-gradient(135deg,#e2e8f0,#94a3b8)', 'linear-gradient(135deg,#334155,#1e293b)', 'dark'],
    night: ['Night', 'linear-gradient(135deg,#1e293b,#312e81)', 'linear-gradient(135deg,#0f172a,#1e1b4b)', 'light'],
    navy: ['Navy', 'linear-gradient(135deg,#0b1f4b,#1d4ed8)', 'linear-gradient(135deg,#071430,#1e3a8a)', 'light'],
    dots: ['Dots', 'radial-gradient(rgba(100,116,139,.35) 1.2px, transparent 1.5px) 0 0/16px 16px', 'radial-gradient(rgba(226,232,240,.18) 1.2px, transparent 1.5px) 0 0/16px 16px', 'dark'],
    grid: ['Grid', 'linear-gradient(rgba(100,116,139,.18) 1px,transparent 1px) 0 0/22px 22px, linear-gradient(90deg,rgba(100,116,139,.18) 1px,transparent 1px) 0 0/22px 22px', 'linear-gradient(rgba(226,232,240,.08) 1px,transparent 1px) 0 0/22px 22px, linear-gradient(90deg,rgba(226,232,240,.08) 1px,transparent 1px) 0 0/22px 22px', 'dark'],
    stripes: ['Stripes', 'repeating-linear-gradient(45deg,rgba(148,163,184,.18) 0 12px,transparent 12px 24px)', 'repeating-linear-gradient(45deg,rgba(148,163,184,.10) 0 12px,transparent 12px 24px)', 'dark']
  };

  /* ===== Look studio: colors, layered backgrounds, cards, fonts, your own CSS, theme codes ===== */
  const hexOk = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
  const tint = (hex, a) => hexOk(hex) ? (num(a) >= 100 || a === undefined ? hex : `color-mix(in srgb, ${hex} ${Math.max(0, Math.min(100, num(a)))}%, transparent)`) : 'transparent';
  // Patterns drawn with CSS only (no files), in the layer's color, at the layer's size.
  const PATTERNS = {
    dots: ['Dots', (c, z) => `radial-gradient(${c} ${Math.max(1, z / 10)}px, transparent ${Math.max(1, z / 10) + 0.5}px) 0 0/${z}px ${z}px`],
    grid: ['Grid', (c, z) => `linear-gradient(${c} 1px, transparent 1px) 0 0/${z}px ${z}px, linear-gradient(90deg, ${c} 1px, transparent 1px) 0 0/${z}px ${z}px`],
    stripes: ['Diagonal stripes', (c, z) => `repeating-linear-gradient(45deg, ${c} 0 ${z / 2}px, transparent ${z / 2}px ${z}px)`],
    hstripes: ['Lines', (c, z) => `repeating-linear-gradient(0deg, ${c} 0 ${Math.max(1, z / 8)}px, transparent ${Math.max(1, z / 8)}px ${z}px)`],
    vstripes: ['Pinstripes', (c, z) => `repeating-linear-gradient(90deg, ${c} 0 ${Math.max(1, z / 8)}px, transparent ${Math.max(1, z / 8)}px ${z}px)`],
    checker: ['Checkerboard', (c, z) => `conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0) 0 0/${z}px ${z}px`],
    diamonds: ['Diamonds', (c, z) => `linear-gradient(45deg, ${c} 25%, transparent 25% 75%, ${c} 75%) 0 0/${z}px ${z}px, linear-gradient(45deg, ${c} 25%, transparent 25% 75%, ${c} 75%) ${z / 2}px ${z / 2}px/${z}px ${z}px`],
    zigzag: ['Zigzag', (c, z) => `linear-gradient(135deg, ${c} 25%, transparent 25%) ${-z / 2}px 0/${z}px ${z}px, linear-gradient(225deg, ${c} 25%, transparent 25%) ${-z / 2}px 0/${z}px ${z}px, linear-gradient(315deg, ${c} 25%, transparent 25%) 0 0/${z}px ${z}px, linear-gradient(45deg, ${c} 25%, transparent 25%) 0 0/${z}px ${z}px`],
    plaid: ['Plaid', (c, z) => `repeating-linear-gradient(0deg, ${c} 0 ${z / 4}px, transparent ${z / 4}px ${z}px), repeating-linear-gradient(90deg, ${c} 0 ${z / 4}px, transparent ${z / 4}px ${z}px)`],
    waves: ['Scales', (c, z) => `radial-gradient(circle at 50% 100%, transparent ${z * 0.35}px, ${c} ${z * 0.35 + 1}px ${z * 0.45}px, transparent ${z * 0.45 + 1}px) 0 0/${z}px ${z / 2}px`],
    rings: ['Rings', (c, z) => `repeating-radial-gradient(circle at 50% 50%, ${c} 0 ${Math.max(1, z / 10)}px, transparent ${Math.max(1, z / 10)}px ${z / 3}px)`],
    stars: ['Stars', (c, z) => `radial-gradient(${c} 1px, transparent 1.5px) 0 0/${z}px ${z}px, radial-gradient(${c} 1.5px, transparent 2px) ${z * 0.37}px ${z * 0.61}px/${z * 1.7}px ${z * 1.7}px, radial-gradient(${c} 1px, transparent 1.5px) ${z * 0.8}px ${z * 0.2}px/${z * 1.3}px ${z * 1.3}px`],
    carbon: ['Carbon fiber', (c, z) => `linear-gradient(27deg, ${c} 5px, transparent 5px) 0 5px/${z}px ${z}px, linear-gradient(207deg, ${c} 5px, transparent 5px) 10px 0/${z}px ${z}px, linear-gradient(27deg, ${c} 5px, transparent 5px) 0 10px/${z}px ${z}px, linear-gradient(207deg, ${c} 5px, transparent 5px) 10px 5px/${z}px ${z}px`],
    noise: ['Grain', (c, z) => `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='${Math.round(z * 6)}' height='${Math.round(z * 6)}'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>") 0 0/${Math.round(z * 6)}px`]
  };
  const LAYER_KINDS = [['solid', 'Solid color'], ['linear', 'Gradient (straight)'], ['radial', 'Gradient (circle)'], ['conic', 'Gradient (sweep)'], ['pattern', 'Pattern'], ['image', 'Picture']];
  const FITS = [['cover', 'Fill (crop to fit)'], ['stretch', 'Stretch'], ['contain', 'Fit inside'], ['tile', 'Tile (repeat)'], ['center', 'Center, actual size']];
  const imgUrl = (u) => /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(u || '') || /^https:\/\/[^\s"'()]+$/i.test(u || '') ? u : '';
  const layerCss = (l) => {
    if (!l || l.off) return '';
    const a = l.a === undefined ? 100 : num(l.a), c = [l.c1, l.c2, l.c3].filter(hexOk).map(h => tint(h, a)), z = Math.max(4, Math.min(400, num(l.z) || 24)), ang = num(l.ang);
    if (l.k === 'solid') return c[0] ? `linear-gradient(${c[0]}, ${c[0]})` : '';
    if (l.k === 'linear') return c.length > 1 ? `linear-gradient(${ang}deg, ${c.join(', ')})` : '';
    if (l.k === 'radial') return c.length > 1 ? `radial-gradient(circle at ${l.x === undefined ? 50 : num(l.x)}% ${l.y === undefined ? 50 : num(l.y)}%, ${c.join(', ')})` : '';
    if (l.k === 'conic') return c.length > 1 ? `conic-gradient(from ${ang}deg at 50% 50%, ${c.join(', ')}, ${c[0]})` : '';
    if (l.k === 'pattern') return c[0] && PATTERNS[l.pat] ? PATTERNS[l.pat][1](c[0], z) : '';
    if (l.k === 'image') { const u = imgUrl(l.url); if (!u) return ''; const fit = { cover: 'center/cover no-repeat', stretch: '0 0/100% 100% no-repeat', contain: 'center/contain no-repeat', tile: `0 0/${z * 4}px auto repeat`, center: 'center/auto no-repeat' }[l.fit] || 'center/cover no-repeat';
      const w = num(l.wash), wash = w ? `linear-gradient(rgba(${w > 0 ? '0,0,0' : '255,255,255'},${Math.abs(w) / 100}), rgba(${w > 0 ? '0,0,0' : '255,255,255'},${Math.abs(w) / 100})), ` : '';
      return `${wash}url("${u}") ${fit}`; }
    return '';
  };
  const layersCss = (p) => { const ls = (p.layers || []).map(layerCss).filter(Boolean), base = p.col && hexOk(p.col.bg) ? `linear-gradient(${p.col.bg}, ${p.col.bg})` : ''; return ls.concat(base ? [base] : []).join(', '); };
  const pageBg = (p) => (p.layers && p.layers.length) || (p.col && hexOk(p.col.bg)) ? layersCss(p) : bgCss(p.bg, p.bgImg);
  // Your own CSS: only for your screen. No @import, scripts or outside links (pictures from https and data: are fine).
  const cleanCss = (css) => String(css || '').slice(0, 20000).replace(/<\/?\s*style/gi, '').replace(/@import[^;]*;?/gi, '').replace(/expression\s*\(/gi, '(').replace(/javascript\s*:/gi, '').replace(/behavior\s*:/gi, '').replace(/-moz-binding/gi, '')
    .replace(/url\(\s*(['"]?)\s*(?!https:|data:image\/)[^)]*\)/gi, 'none');
  const COLOR_KEYS = [['bg', 'Page'], ['panel', 'Cards'], ['ink', 'Text'], ['sub', 'Quiet text'], ['line', 'Borders'], ['soft', 'Soft fills'], ['navy', 'Top bar'], ['navInk', 'Top bar text'], ['link', 'Links']];
  const SHADOWS = { none: 'none', soft: '0 1px 3px rgba(15,23,42,.08)', lifted: '0 6px 18px rgba(15,23,42,.16)', strong: '0 12px 32px rgba(15,23,42,.30)', glow: '0 0 0 1px var(--acc), 0 0 18px color-mix(in srgb, var(--acc) 55%, transparent)', hard: '4px 4px 0 var(--ink)' };
  // Theme codes: your look as one line of text to share. Greeting, motto and personal settings stay out.
  const LOOK_KEYS = ['accent', 'headerAccent', 'font', 'fontHead', 'fontCustom', 'size', 'density', 'square', 'calm', 'banner', 'bannerImg', 'bg', 'bgImg', 'col', 'layers', 'bgWhere', 'bgFixed', 'card', 'css', 'spacing', 'lineH', 'bannerLayers'];
  const lookOf = (p) => Object.fromEntries(LOOK_KEYS.filter(k => p[k] !== undefined && p[k] !== '' && p[k] !== null).map(k => [k, p[k]]));
  const themeCode = (p) => { const j = JSON.stringify(Object.assign({ v: 1 }, lookOf(p))); return 'ECH1:' + btoa(unescape(encodeURIComponent(j))); };
  const readTheme = (code) => { const t = String(code || '').trim().replace(/^ECH1:/, ''); const o = JSON.parse(decodeURIComponent(escape(atob(t)))); if (!o || typeof o !== 'object') throw new Error('bad'); return lookOf(o); };
  const THEMES = [
    { name: 'Paper notebook', accent: '#9a3412', font: 'Georgia, Cambria, "Times New Roman", serif', fontHead: 'Georgia, Cambria, "Times New Roman", serif', col: { bg: '#f7f1e3', panel: '#fffdf6', ink: '#3b2f22', sub: '#6b5a45', line: '#e3d6bb' }, layers: [{ k: 'pattern', pat: 'hstripes', c1: '#93c5fd', a: 35, z: 28 }, { k: 'pattern', pat: 'noise', c1: '#000000', a: 100, z: 30 }], card: { radius: 4, shadow: 'lifted' }, bgWhere: 'all' },
    { name: 'Green terminal', accent: '#22c55e', fontHead: 'Consolas, "Cascadia Mono", "DejaVu Sans Mono", monospace', col: { bg: '#050a05', panel: '#0b140b', ink: '#b6f7c2', sub: '#5fbf74', line: '#1f3b22', soft: '#0f1f10', navy: '#020602', navInk: '#4ade80', link: '#4ade80' }, layers: [{ k: 'pattern', pat: 'hstripes', c1: '#22c55e', a: 8, z: 4 }], card: { radius: 0, shadow: 'glow', alpha: 92 }, bgWhere: 'all' },
    { name: 'Arcade night', accent: '#ec4899', fontHead: '"Segoe UI", "Helvetica Neue", Arial, sans-serif', col: { bg: '#12052e', panel: '#1d0b45', ink: '#f5e9ff', sub: '#c4b5fd', line: '#3b1d73', soft: '#26105a', navy: '#0b0220', navInk: '#f9a8d4', link: '#f472b6' }, layers: [{ k: 'pattern', pat: 'grid', c1: '#ec4899', a: 22, z: 34 }, { k: 'radial', c1: '#7c3aed', c2: '#12052e', a: 70, x: 50, y: 0 }], card: { radius: 14, shadow: 'glow', alpha: 88, blur: 6 }, bgWhere: 'all' },
    { name: 'Field camo', accent: '#65a30d', font: '"Segoe UI", "Helvetica Neue", Arial, sans-serif', fontHead: 'Bahnschrift, "Segoe UI", Arial, sans-serif', col: { bg: '#4d5532', panel: '#f3f1e6', ink: '#23261a', sub: '#4d5236', line: '#c9c6ad', navy: '#2f3520' }, layers: [{ k: 'pattern', pat: 'dots', c1: '#2f3520', a: 70, z: 46 }, { k: 'pattern', pat: 'waves', c1: '#7a6a43', a: 55, z: 60 }, { k: 'pattern', pat: 'dots', c1: '#8b956a', a: 60, z: 30 }], card: { radius: 2, shadow: 'lifted' }, square: true, bgWhere: 'all' },
    { name: 'Ocean glass', accent: '#0284c7', col: { panel: '#ffffff', navy: '#0c4a6e' }, layers: [{ k: 'radial', c1: '#e0f2fe', c2: '#7dd3fc', c3: '#1e3a8a', x: 20, y: 0 }], card: { radius: 18, shadow: 'lifted', alpha: 70, blur: 12 }, bgWhere: 'all' },
    { name: 'Sunset', accent: '#ea580c', fontHead: 'Georgia, Cambria, serif', layers: [{ k: 'linear', c1: '#fde68a', c2: '#fb923c', c3: '#be185d', ang: 160 }], col: { navy: '#7c2d12' }, card: { radius: 20, alpha: 85, blur: 8, shadow: 'soft' }, bgWhere: 'all' },
    { name: 'Blueprint', accent: '#38bdf8', fontHead: 'Consolas, "Cascadia Mono", "DejaVu Sans Mono", monospace', col: { bg: '#0b3d91', panel: '#0e4aa8', ink: '#e0f2fe', sub: '#bae6fd', line: '#5b8fd8', soft: '#0d4499', navy: '#072a66', navInk: '#ffffff', link: '#7dd3fc' }, layers: [{ k: 'pattern', pat: 'grid', c1: '#ffffff', a: 18, z: 20 }, { k: 'pattern', pat: 'grid', c1: '#ffffff', a: 10, z: 100 }], card: { radius: 0, shadow: 'none', alpha: 80 }, bgWhere: 'all' },
    { name: 'Candy shop', accent: '#db2777', font: '"Segoe UI", "Helvetica Neue", Arial, sans-serif', fontHead: '"Trebuchet MS", "Segoe UI", Arial, sans-serif', col: { bg: '#fdf2f8', panel: '#ffffff', navy: '#be185d' }, layers: [{ k: 'pattern', pat: 'stripes', c1: '#fbcfe8', a: 80, z: 40 }, { k: 'pattern', pat: 'dots', c1: '#a5f3fc', a: 90, z: 22 }], card: { radius: 22, shadow: 'hard', border: 2 }, bgWhere: 'all' },
    { name: 'Carbon', accent: '#f59e0b', col: { bg: '#111111', panel: '#1b1b1b', ink: '#f5f5f5', sub: '#a3a3a3', line: '#333333', soft: '#222222', navy: '#000000', link: '#fbbf24' }, layers: [{ k: 'pattern', pat: 'carbon', c1: '#262626', a: 100, z: 20 }], card: { radius: 6, shadow: 'strong' }, bgWhere: 'all' },
    { name: 'Starfield', accent: '#a78bfa', col: { bg: '#030712', panel: '#111827', ink: '#e5e7eb', sub: '#9ca3af', line: '#1f2937', soft: '#1f2937', navy: '#030712' }, layers: [{ k: 'pattern', pat: 'stars', c1: '#ffffff', a: 80, z: 60 }, { k: 'radial', c1: '#312e81', c2: '#030712', a: 80, x: 80, y: 20 }], card: { radius: 12, alpha: 85, blur: 4, shadow: 'lifted' }, bgWhere: 'all' }
  ];
  const getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  const setPath = (o, path, v) => { const ks = path.split('.'), out = JSON.parse(JSON.stringify(o || {})); let cur = out; ks.slice(0, -1).forEach((k, i) => { if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; cur = cur[k]; }); cur[ks[ks.length - 1]] = v; return out; };
  let prefs = {};
  const loadPrefs = () => {
    const who = S.realMe || S.me; let p = null;
    try { p = JSON.parse((who && who.Prefs) || 'null'); } catch (e) {}
    if (!p) { try { p = JSON.parse(localStorage.getItem('ech-prefs') || '{}'); } catch (e) { p = {}; } }
    prefs = p || {};
  };
  const P = () => S.prefDraft || prefs;
  // Pictures get a dark wash so white text stays readable on any photo.
  const bgCss = (key, img) => img && safeImg(img) ? `linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.28)), url("${img}") center/cover no-repeat` : ((BGS[key] || [])[ui.dark ? 2 : 1] || '');
  const bgLightText = (key, img) => !!(img && safeImg(img)) || (!!(BGS[key] || [])[1] && (ui.dark || (BGS[key] || [])[3] === 'light'));
  const applyPrefs = () => {
    const p = P(), st = root.style, hex = /^#[0-9a-f]{6}$/i.test(p.accent || '') ? p.accent : '';
    if (hex) {
      st.setProperty('--acc', hex);
      // Text on accent buttons: white, unless dark text is easier to read on this color.
      { const L = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((a, c, i) => a + c * [.2126, .7152, .0722][i], 0); }, a = L(hex);
        st.setProperty('--accFg', 1.05 / (a + .05) >= 4.5 || 1.05 / (a + .05) >= (a + .05) / (L('#111827') + .05) ? '#ffffff' : '#111827'); }
      st.setProperty('--accT', `color-mix(in srgb, ${hex} ${ui.dark ? 30 : 14}%, ${ui.dark ? '#171e28' : '#ffffff'})`);
      st.setProperty('--accInk', ui.dark ? `color-mix(in srgb, ${hex} 45%, #ffffff)` : `color-mix(in srgb, ${hex} 75%, #000000)`);
    } else ['--acc', '--accT', '--accInk', '--accFg'].forEach(k => st.removeProperty(k));
    if (hex && p.headerAccent) st.setProperty('--navy', `color-mix(in srgb, ${hex} 70%, #000000)`); else st.removeProperty('--navy');
    st.fontFamily = p.font || '';
    st.zoom = SIZES[p.size] && p.size !== 'M' ? String(SIZES[p.size]) : '';
    root.classList.toggle('compact', p.density === 'compact');
    root.classList.toggle('square', !!p.square);
    root.classList.toggle('calm', !!p.calm);
    // Studio colors (apply in light and dark mode alike). Dark card colors switch the rest (tags, warnings) to the dark palette.
    const col = p.col || {};
    const lum = (h) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    root.classList.toggle('dark', !!ui.dark || (hexOk(col.panel) && lum(col.panel) < 0.2));
    [['bg', '--bg'], ['panel', '--panel'], ['ink', '--ink'], ['sub', '--sub'], ['line', '--line'], ['soft', '--soft'], ['navInk', '--navInk'], ['link', '--link']].forEach(([k, v]) => { if (hexOk(col[k])) st.setProperty(v, col[k]); else st.removeProperty(v); });
    if (hexOk(col.navy)) st.setProperty('--navy', col.navy);
    root.classList.toggle('navink', hexOk(col.navInk)); root.classList.toggle('linkc', hexOk(col.link));
    if (hexOk(col.panel) || hexOk(col.ink)) { st.setProperty('--accT', `color-mix(in srgb, var(--acc) 16%, var(--panel))`); }
    // Chip text on the accent tint must stay readable (4.5:1) on any look: work out the real colors and pick the first that passes.
    if (hex) { const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, hx = (c) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
      const mix = (a, b, w) => { const x = rgb(a), y = rgb(b); return hx(x.map((v, i) => v * w + y[i] * (1 - w))); }, con = (a, b) => { const p1 = lum(a) + .05, p2 = lum(b) + .05; return Math.max(p1, p2) / Math.min(p1, p2); };
      const dk = root.classList.contains('dark'), panel = hexOk(col.panel) ? col.panel : dk ? '#171e28' : '#ffffff', tint = mix(hex, panel, hexOk(col.panel) || hexOk(col.ink) ? .16 : dk ? .30 : .14);
      const ink = [dk ? mix(hex, '#ffffff', .45) : mix(hex, '#000000', .75), mix(hex, '#ffffff', .25), mix(hex, '#000000', .5), '#ffffff', '#111827'].find(c => con(c, tint) >= 4.5) || (con('#ffffff', tint) > con('#111827', tint) ? '#ffffff' : '#111827');
      st.setProperty('--accT', tint); st.setProperty('--accInk', ink); }
    // Cards
    const cd = p.card || {}, stc = Object.keys(cd).length > 0;
    root.classList.toggle('stc', stc);
    if (stc) { st.setProperty('--cardA', `${cd.alpha === undefined ? 100 : Math.max(20, Math.min(100, num(cd.alpha)))}%`); st.setProperty('--cardBlur', `${Math.max(0, Math.min(30, num(cd.blur)))}px`); st.setProperty('--rad', `${cd.radius === undefined ? 12 : Math.max(0, Math.min(32, num(cd.radius)))}px`); st.setProperty('--cardBW', `${cd.border === undefined ? 1 : Math.max(0, Math.min(6, num(cd.border)))}px`); st.setProperty('--cardSh', SHADOWS[cd.shadow] || SHADOWS.soft); if (hexOk(cd.borderCol)) st.setProperty('--cardBC', cd.borderCol); else st.removeProperty('--cardBC'); }
    // Fonts
    const f1 = p.fontCustom ? `"${String(p.fontCustom).replace(/["\\;{}<>]/g, '')}", ${p.font || '"Segoe UI", sans-serif'}` : (p.font || '');
    st.fontFamily = f1;
    if (p.fontHead) st.setProperty('--hfont', p.fontHead); else st.removeProperty('--hfont');
    root.classList.toggle('hfont', !!p.fontHead);
    st.letterSpacing = num(p.spacing) ? `${num(p.spacing) / 100}em` : '';
    st.lineHeight = num(p.lineH) ? String(num(p.lineH) / 100) : '';
    // Background: queue only (drawn by renderQueue) or every page
    const all = p.bgWhere === 'all' && pageBg(p);
    root.classList.toggle('ubg-all', !!all); root.classList.toggle('ubg-fixed', !!(all && p.bgFixed));
    if (all) st.setProperty('--userbg', pageBg(p)); else st.removeProperty('--userbg');
    // Your own CSS, scoped to your screen only
    let us = document.getElementById('ech-usercss'); const css = testPerson() && !S.prefDraft ? '' : cleanCss(p.css);
    if (css) { if (!us) { us = document.createElement('style'); us.id = 'ech-usercss'; document.head.appendChild(us); } if (us.textContent !== css) us.textContent = css; } else if (us) us.remove();
    guardBanner();
  };
  // The classification banner always shows, whatever a personal look or custom CSS does.
  const BAN_GUARD = 'display:block !important;visibility:visible !important;opacity:1 !important;transform:none !important;filter:none !important;clip-path:none !important;height:auto !important;max-height:none !important;position:relative !important;z-index:5 !important;';
  const guardBanner = () => { const b = root.querySelector('.e-ban'); if (b) b.style.cssText = BAN_GUARD; };
  const queueBanner = (q, doneToday) => {
    const p = P(), bg = bgCss(p.banner, p.bannerImg), dark = bgLightText(p.banner, p.bannerImg);
    const title = p.title && !testPerson() ? p.title : `Hello, ${S.me.Title}`;
    return `<div class="qbanner ${bg ? 'has' : ''} ${dark ? 'on-dark' : ''}" ${bg ? `style="background:${esc(bg)}"` : ''}>
      <div class="grow"><h2 class="qb-title">${p.icon ? `<span class="qb-icon">${esc(p.icon)}</span>` : ''}${esc(title)}</h2>${p.motto ? `<div class="qb-motto">${esc(p.motto)}</div>` : ''}<div class="qb-sub">${q.length} to do${doneToday.length ? `, ${doneToday.length} done today` : ''}</div></div>
      <div class="row">${doneToday.length ? `<button type="button" class="btn sm" id="ech-dt-tog">${S.showDoneToday ? 'Hide' : 'Show'} done today (${doneToday.length})</button>` : ''}<button type="button" class="btn sm" id="lk-open">Customize</button></div>
    </div>`;
  };
  const colorIn = (path, val, label) => `<label class="lkrow" title="${esc(label)}"><input type="color" data-lkp="${path}" value="${esc(hexOk(val) ? val : '#ffffff')}" aria-label="${esc(label)}" /><input class="inp" style="width:92px;font-family:Consolas,monospace" data-lkhex="${path}" value="${esc(hexOk(val) ? val : '')}" placeholder="#rrggbb" maxlength="7" aria-label="${esc(label)} hex code" /> ${esc(label)}${hexOk(val) ? ` <button type="button" class="lnk" data-lkclr="${path}">clear</button>` : ''}</label>`;
  const rangeIn = (path, val, min, max, label, unit) => `<label class="lkrow">${esc(label)} <input type="range" data-lkp="${path}" data-num="1" min="${min}" max="${max}" value="${esc(val)}" /> <span class="muted" data-lkv="${path}">${esc(val)}${unit || ''}</span></label>`;
  const selIn = (path, val, opts, label) => `<label class="lkrow">${esc(label)} <select class="sel" style="width:auto" data-lkp="${path}" data-redraw="1">${opts.map(([v, n]) => `<option value="${esc(v)}" ${String(val ?? '') === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const layerEd = (l, i, n) => {
    const P0 = `layers.${i}`, k = l.k || 'solid', grad = ['linear', 'radial', 'conic'].includes(k);
    return `<div class="lyr"><div class="lyr-h"><span class="lyr-sw" style="background:${esc(layerCss(Object.assign({}, l, { off: false })) || 'transparent')}"></span><b>Layer ${i + 1}</b><span class="muted" style="font-size:12px">${i === 0 ? '(top)' : i === n - 1 ? '(bottom)' : ''}</span><span class="grow"></span>
      <label class="lkrow"><input type="checkbox" data-lkp="${P0}.off" data-bool="1" data-redraw="1" ${l.off ? 'checked' : ''} /> Hide</label>
      <button type="button" class="wt" data-lkly="up" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button type="button" class="wt" data-lkly="down" data-i="${i}" ${i < n - 1 ? '' : 'disabled'} aria-label="Move down">↓</button><button type="button" class="wt" data-lkly="del" data-i="${i}" aria-label="Remove layer">✕</button></div>
      <div class="lkrow">${selIn(P0 + '.k', k, LAYER_KINDS, 'Kind')}${k === 'pattern' ? selIn(P0 + '.pat', l.pat || 'dots', Object.entries(PATTERNS).map(([v, [nm]]) => [v, nm]), 'Pattern') : ''}${k === 'image' ? selIn(P0 + '.fit', l.fit || 'cover', FITS, 'Fit') : ''}</div>
      ${k !== 'image' ? `<div class="lkrow">${colorIn(P0 + '.c1', l.c1, grad ? 'Color 1' : 'Color')}${grad ? colorIn(P0 + '.c2', l.c2, 'Color 2') + colorIn(P0 + '.c3', l.c3, 'Color 3 (optional)') : ''}</div>` : `<div class="lkrow"><input class="inp grow" data-lkp="${P0}.url" data-redraw="1" value="${esc(String(l.url || '').startsWith('data:') ? '' : l.url || '')}" placeholder="${String(l.url || '').startsWith('data:') ? 'Using an uploaded picture' : 'Picture link (https://, e.g. from your OneDrive or this site)'}" /><label class="btn sm" for="lk-ly-${i}">Upload</label><input type="file" id="lk-ly-${i}" data-lkup="${i}" accept="image/*" hidden /></div>`}
      <div class="lkrow">${k !== 'image' ? rangeIn(P0 + '.a', l.a === undefined ? 100 : l.a, 0, 100, 'Strength', '%') : rangeIn(P0 + '.wash', num(l.wash), -80, 80, 'Darken (+) / lighten (-)', '')}${['linear', 'conic'].includes(k) ? rangeIn(P0 + '.ang', num(l.ang), 0, 360, 'Angle', '°') : ''}${k === 'radial' ? rangeIn(P0 + '.x', l.x === undefined ? 50 : l.x, 0, 100, 'Center left-right', '%') + rangeIn(P0 + '.y', l.y === undefined ? 50 : l.y, 0, 100, 'Center top-bottom', '%') : ''}${k === 'pattern' || (k === 'image' && l.fit === 'tile') ? rangeIn(P0 + '.z', num(l.z) || 24, 4, 160, 'Size', 'px') : ''}</div></div>`;
  };
  const studioTab = (tab, p) => {
    const col = p.col || {}, cd = p.card || {}, ls = p.layers || [];
    if (tab === 'themes') return `<div class="muted">Start from a full look, then change anything. Your greeting and motto stay.</div>
      <div class="thg">${THEMES.map((t, i) => `<button type="button" class="thc" data-lkth="${i}"><span class="thp" style="background:${esc(layersCss(t) || '#eee')}"><i style="background:${esc((t.col && t.col.panel) || '#fff')};border:2px solid ${esc(t.accent)}"></i></span><b>${esc(t.name)}</b></button>`).join('')}</div>`;
    if (tab === 'colors') return `<div class="muted">Pick from the wheel or type a hex code. These win over dark mode, so pick colors that read well together.</div>
      <div class="cols2"><div class="stk">${COLOR_KEYS.slice(0, 5).map(([k, l]) => colorIn('col.' + k, col[k], l)).join('')}</div><div class="stk">${colorIn('accent', p.accent, 'Accent (buttons, highlights)')}${COLOR_KEYS.slice(5).map(([k, l]) => colorIn('col.' + k, col[k], l)).join('')}</div></div>`;
    if (tab === 'bg') return `<div class="lkprev" style="background:${esc(pageBg(p) || 'var(--bg)')}"></div>
      <div class="lkrow">${selIn('bgWhere', p.bgWhere || 'queue', [['queue', 'Behind My dashboard only'], ['all', 'Behind every page']], 'Show it')}<label class="lkrow"><input type="checkbox" data-lkp="bgFixed" data-bool="1" ${p.bgFixed ? 'checked' : ''} /> Stays put when you scroll</label></div>
      <div class="muted" style="font-size:12px">Layers stack top to bottom, like a sticker sheet: patterns over gradients over pictures. The page color (Colors tab) sits under everything.</div>
      ${ls.map((l, i) => layerEd(l, i, ls.length)).join('') || '<div class="muted">No layers yet.</div>'}
      ${ls.length < 6 ? `<div class="row"><span class="muted">Add</span>${LAYER_KINDS.map(([k, n]) => `<button type="button" class="btn sm" data-lkadd="${k}">${esc(n)}</button>`).join('')}</div>` : '<div class="muted">Six layers is the most.</div>'}`;
    if (tab === 'cards') return `<div class="cols2"><div class="stk"><h4>Cards</h4>
      ${rangeIn('card.alpha', cd.alpha === undefined ? 100 : cd.alpha, 20, 100, 'See-through', '%')}${rangeIn('card.blur', num(cd.blur), 0, 30, 'Frosted glass', 'px')}${rangeIn('card.radius', cd.radius === undefined ? 12 : cd.radius, 0, 32, 'Corner round', 'px')}${rangeIn('card.border', cd.border === undefined ? 1 : cd.border, 0, 6, 'Border', 'px')}
      ${colorIn('card.borderCol', cd.borderCol, 'Border color')}${selIn('card.shadow', cd.shadow || 'soft', [['none', 'No shadow'], ['soft', 'Soft'], ['lifted', 'Lifted'], ['strong', 'Strong'], ['glow', 'Glow (accent color)'], ['hard', 'Hard offset (retro)']], 'Shadow')}</div>
      <div class="stk"><h4>Text</h4>
      <div class="f"><label>Body font</label><select class="sel" data-lkp="font" data-redraw="1">${FONTS.map(([v, n]) => `<option value="${esc(v)}" ${(p.font || '') === v ? 'selected' : ''} style="font-family:${esc(v || 'Segoe UI')}">${n}</option>`).join('')}</select></div>
      <div class="f"><label>Headings font</label><select class="sel" data-lkp="fontHead" data-redraw="1"><option value="">Same as body</option>${FONTS.filter(([v]) => v).map(([v, n]) => `<option value="${esc(v)}" ${(p.fontHead || '') === v ? 'selected' : ''} style="font-family:${esc(v)}">${n}</option>`).join('')}</select></div>
      <div class="f"><label>Or any font installed on your computer</label><input class="inp" data-lkp="fontCustom" maxlength="60" value="${esc(p.fontCustom || '')}" placeholder="e.g. Segoe UI Black" /></div>
      ${rangeIn('spacing', num(p.spacing), -5, 15, 'Letter spacing', '')}${rangeIn('lineH', num(p.lineH) || 150, 120, 200, 'Line height', '%')}</div></div>`;
    if (tab === 'css') return `<div class="muted">Write your own CSS for your screen only, like decorating your own page. Start selectors with <code>#ech</code>, for example <code>#ech .card { border: 2px dashed hotpink }</code>. Pictures need https:// or an upload. No @import or scripts. The classification banner always stays visible.</div>
      <textarea class="inp code" id="lk-css" spellcheck="false" placeholder="#ech h2 { text-transform: uppercase; }&#10;#ech .card:hover { transform: rotate(-.4deg); }&#10;#ech .qbanner { border: 3px double var(--acc); }">${esc(p.css || '')}</textarea>
      <div class="row"><button type="button" class="btn" id="lk-css-try">Try it</button><span class="muted" style="font-size:12px">${String(p.css || '').length.toLocaleString()} of 20,000 characters</span></div>
      <details><summary class="muted">Handy class names</summary><div class="muted" style="font-size:12px">.e-top (top bar), .e-nav (tabs), main (page), .card, .tile, .qbanner (your banner), .qb-title, .ql li (dashboard items), .next (top task), .chip, .btn, .wdg (widgets), .gpost (group posts), .modal. Colors: var(--acc), var(--ink), var(--panel), var(--bg), var(--line).</div></details>`;
    if (tab === 'share') return `<div class="muted">Your look as a code you can send to someone, or paste one you got. Greeting and motto are not included.</div>
      <textarea class="inp code" id="lk-code" readonly style="min-height:90px">${esc(themeCode(p))}</textarea>
      <div class="row"><button type="button" class="btn" id="lk-copy">Copy my code</button></div>
      <div class="f"><label for="lk-paste">Paste a code</label><textarea class="inp code" id="lk-paste" style="min-height:70px" placeholder="ECH1:..."></textarea></div>
      <div class="row"><button type="button" class="btn pri" id="lk-import">Use this look</button></div>`;
    return '';
  };
  const renderLook = () => {
    const p = P(), col = hasCol(S.allMembers, 'Prefs');
    const sw = (v, name) => `<button type="button" class="sw ${(p.accent || '#1d4ed8') === v ? 'on' : ''}" data-lk="accent" data-v="${v}" style="background:${v}" title="${name}" aria-label="${name}"></button>`;
    const bgPick = (field, cur) => `<div class="bgs">${Object.entries(BGS).map(([k, [n, lt, dk]]) => { const css = ui.dark ? dk : lt; return `<button type="button" class="bgsw ${(cur || 'none') === k ? 'on' : ''} ${css && (ui.dark || BGS[k][3] === 'light') ? 'lt' : ''}" data-lk="${field}" data-v="${k}" style="${css ? `background:${esc(css)}` : ''}" title="${n}">${n}</button>`; }).join('')}</div>`;
    const tab = S.lkTab || 'quick';
    const TABS = [['quick', 'Quick'], ['themes', 'Themes'], ['colors', 'Colors'], ['bg', 'Background'], ['cards', 'Cards and text'], ['css', 'Your own CSS'], ['share', 'Share']];
    return `<div class="veil" id="ech-veil"><div class="modal wide" role="dialog" aria-label="Customize">
      <div class="ch"><h3>Make it yours</h3><button type="button" class="btn sm" id="lk-cancel">Cancel</button></div>
      <div class="muted">Changes show behind this window as you go. Only you see them.${col ? ' They follow you to any computer.' : ' They are saved in this browser (ask an admin to run the list checker so they follow you).'}</div>
      <div class="lktabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-lktab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
      ${tab === 'quick' ? '' : studioTab(tab, p)}
      <div class="cols2" ${tab === 'quick' ? '' : 'hidden'}>
        <div class="stk">
          <h4>Color</h4><div class="row">${ACCENTS.map(([v, n]) => sw(v, n)).join('')}<label class="row" style="font-size:13px">Your own <input type="color" id="lk-color" value="${esc(p.accent || '#1d4ed8')}" aria-label="Pick any color" /></label></div>
          <label class="row" style="font-size:13px"><input type="checkbox" data-lkc="headerAccent" ${p.headerAccent ? 'checked' : ''} /> Use it for the top bar too</label>
          <h4>Text</h4>
          <div class="f"><label for="lk-font">Font</label><select id="lk-font" class="sel">${FONTS.map(([v, n]) => `<option value="${esc(v)}" ${(p.font || '') === v ? 'selected' : ''} style="font-family:${esc(v || 'Segoe UI')}">${n}</option>`).join('')}</select></div>
          <div class="seg">${Object.keys(SIZES).map(k => `<button type="button" data-lk="size" data-v="${k}" aria-selected="${(p.size || 'M') === k}">${{ S: 'Small', M: 'Normal', L: 'Large', XL: 'Extra large' }[k]}</button>`).join('')}</div>
          <h4>Layout</h4>
          <div class="seg"><button type="button" data-lk="density" data-v="" aria-selected="${p.density !== 'compact'}">Roomy</button><button type="button" data-lk="density" data-v="compact" aria-selected="${p.density === 'compact'}">Compact</button></div>
          <label class="row" style="font-size:13px"><input type="checkbox" data-lkc="square" ${p.square ? 'checked' : ''} /> Square corners</label>
          <label class="row" style="font-size:13px"><input type="checkbox" data-lkc="calm" ${p.calm ? 'checked' : ''} /> <span><b>Calm view</b>: fewer colors and tags, shorter lists, no animation. Due dates, priority, CUI and blocked still show.</span></label>
        </div>
        <div class="stk">
          <h4>Your banner</h4>
          <div class="fg"><div class="f"><label for="lk-title">Greeting</label><input id="lk-title" class="inp" maxlength="60" value="${esc(p.title || '')}" placeholder="Hello, ${esc(S.me.Title)}" /></div>
            <div class="f"><label for="lk-icon">Symbol (optional)</label><input id="lk-icon" class="inp" maxlength="4" style="width:90px" value="${esc(p.icon || '')}" placeholder="e.g. ⚡" /></div></div>
          <div class="f"><label for="lk-motto">Motto or reminder</label><input id="lk-motto" class="inp" maxlength="120" value="${esc(p.motto || '')}" placeholder="e.g. One thing at a time" /></div>
          <div class="muted" style="font-size:12px">Banner style</div>${bgPick('banner', p.banner)}
          <div class="row"><label class="btn sm" for="lk-bimg">Use a picture</label><input type="file" id="lk-bimg" accept="image/*" hidden />${p.bannerImg ? '<button type="button" class="btn sm" data-lk="bannerImg" data-v="">Remove picture</button>' : ''}</div>
          <h4>Page background</h4>${bgPick('bg', p.bg)}
          <div class="row"><label class="btn sm" for="lk-pimg">Use a picture</label><input type="file" id="lk-pimg" accept="image/*" hidden />${p.bgImg ? '<button type="button" class="btn sm" data-lk="bgImg" data-v="">Remove picture</button>' : ''}</div>
        </div>
      </div>
      <div class="row"><button type="button" class="btn pri" id="lk-save">Save my look</button><button type="button" class="btn" id="lk-reset">Back to standard</button></div>
    </div></div>`;
  };

