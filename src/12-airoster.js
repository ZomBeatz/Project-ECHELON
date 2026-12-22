  /* ===================== Roster files through GenAI.mil (test feature) =====================
     With the GenAI.mil relay on and Admin > Turn roster files on, Update from a roster takes a file (CSV, TSV, text or Excel .xlsx)
     or pasted text, sends it with the same prompt a lead would copy, and drops GenAI.mil's answer into the same preview.
     - Only the lead's own people are named in the prompt, and tuPlan skips anyone outside the lead's team and the teams under it,
       whatever GenAI.mil returns. Nothing saves until the lead ticks and presses Save; Undo works for 24 hours as before.
     - GenAI.mil is approved for CUI and PII, not PHI. Columns whose heading looks medical are cut out here, in code, before
       anything is sent, and the prompt's privacy rules tell GenAI.mil to skip health details.
     - Echelon sends none of its own records: GenAI.mil reads the product, Echelon compares. */
  const TU_MAX_TEXT = 50000;
  const TU_MED_RE = /medic|health|profile|\bimr\b|\bpha\b|dental|immuni|vaccin|shot|diagnos|condition|medication|pregnan|duty\s*lim|\bdlc\b|mental|\bmhc\b|\bptsd\b|deployab|fitness\s*waiver|\bpes\b|\bsick|injur|illness|disab|allerg|blood|hiv|lab\s*result|\bimm\b/i;
  const tuAiOn = () => typeof aiRelay === 'function' && aiRelay() && !!orgCfg().aiRoster;

  // A tiny .xlsx reader: a zip of XML files. Reads every worksheet as tab-separated rows.
  const tuUnzip = async (buf) => {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), td = new TextDecoder();
    let e = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('That file is not an Excel workbook (.xlsx). Save it as .xlsx or CSV and try again.');
    const files = {}; let p = dv.getUint32(e + 16, true);
    for (let k = 0, n = dv.getUint16(e + 10, true); k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      files[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { m: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) };
      p += 46 + nl + xl + cl;
    }
    const read = async (name) => { const f = files[name]; if (!f) return '';
      const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.subarray(start, start + f.size);
      if (f.m === 0) return td.decode(data);
      if (f.m !== 8 || typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open that Excel file. Save it as CSV and try again.');
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
    return { names: Object.keys(files), read };
  };
  const tuXlsx = async (file) => {
    const z = await tuUnzip(await file.arrayBuffer()), xml = (s) => new DOMParser().parseFromString(s || '<x/>', 'application/xml');
    const kids = (el, tag) => [...el.getElementsByTagName('*')].filter(x => x.localName === tag);
    const shared = kids(xml(await z.read('xl/sharedStrings.xml')), 'si').map(si => kids(si, 't').map(t => t.textContent).join(''));
    const names = kids(xml(await z.read('xl/workbook.xml')), 'sheet').map(s => s.getAttribute('name') || '');
    const sheets = z.names.filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => num(a.match(/(\d+)\.xml$/)[1]) - num(b.match(/(\d+)\.xml$/)[1]));
    const col = (ref) => { const l = String(ref || '').replace(/\d+/g, ''); let n = 0; for (const ch of l) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
    const tables = [];
    for (let i = 0; i < sheets.length; i++) {
      const rows = kids(xml(await z.read(sheets[i])), 'row').map(r => { const out = [];
        kids(r, 'c').forEach(c => { const t = c.getAttribute('t'), v = kids(c, 'v')[0], txt = t === 's' ? shared[num(v && v.textContent)] : t === 'inlineStr' ? kids(c, 't').map(x => x.textContent).join('') : v ? v.textContent : '';
          const at = c.getAttribute('r') ? col(c.getAttribute('r')) : out.length; out[at] = String(txt == null ? '' : txt).replace(/[\t\r\n]+/g, ' ').trim(); });
        return Array.from(out, x => x || ''); }).filter(r => r.some(Boolean));
      if (rows.length) tables.push({ name: names[i] || `Sheet ${i + 1}`, rows });
    }
    return tables;
  };
  // CSV or TSV text to rows (quotes understood). Plain text with no delimiters comes back as null.
  const tuRows = (text) => {
    const first = String(text).split(/\r?\n/).find(l => l.trim()) || '', tabs = (first.match(/\t/g) || []).length, commas = (first.match(/,/g) || []).length;
    const d = tabs >= 1 && tabs >= commas ? '\t' : commas >= 2 ? ',' : ''; if (!d) return null;
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) { const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; continue; }
      if (ch === '"' && !cell) q = true; else if (ch === d) { row.push(cell.trim()); cell = ''; } else if (ch === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch; }
    if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
    return rows.filter(r => r.some(Boolean));
  };
  // Cut medical-looking columns out of a table: the heading row is the first row with three or more filled cells.
  const tuCut = (rows) => { const h = rows.findIndex(r => r.filter(Boolean).length >= 3); if (h < 0) return { rows, cut: [] };
    const drop = new Set(), cut = []; rows[h].forEach((v, i) => { if (TU_MED_RE.test(v)) { drop.add(i); cut.push(v); } });
    return { rows: rows.map(r => r.filter((_, i) => !drop.has(i))), cut }; };
  const tuTsv = (rows) => rows.map(r => r.join('\t')).join('\n');
  // The product to send, from the file (if any) or the pasted text, with medical columns cut out.
  const tuProduct = async (file, pasted) => {
    let parts = [], cut = [], name = '';
    if (file) { name = file.name;
      if (/\.xlsx$/i.test(file.name)) (await tuXlsx(file)).forEach(t => { const x = tuCut(t.rows); cut.push(...x.cut); parts.push(`Sheet: ${t.name}\n${tuTsv(x.rows)}`); });
      else if (/\.(csv|tsv|txt)$/i.test(file.name)) { const t = await file.text(), r = tuRows(t); if (r) { const x = tuCut(r); cut.push(...x.cut); parts.push(tuTsv(x.rows)); } else parts.push(t); }
      else throw new Error('Use a CSV, Excel (.xlsx) or text file. For a PDF, copy its text into the box instead.');
    } else if (String(pasted || '').trim()) { const r = tuRows(pasted); if (r) { const x = tuCut(r); cut.push(...x.cut); parts.push(tuTsv(x.rows)); } else parts.push(String(pasted)); }
    const text = parts.join('\n\n').trim();
    return { text, cut: [...new Set(cut)], name, xlsx: /\.xlsx$/i.test(name) };
  };
  const tuAiPrompt = (uid, what, prod) => tuPrompt(uid, what) + prod.text + (prod.xlsx ? '\n\n(Dates from Excel may be serial numbers: days since 1899-12-30, so 46022 is 2025-12-31. Write every date as YYYY-MM-DD.)' : '');
  const tuAiMessages = (uid, what, prod) => [{ role: 'system', content: 'You turn a personnel product into JSON for Echelon, following the user\'s rules exactly. Answer with only the JSON.' }, { role: 'user', content: tuAiPrompt(uid, what, prod) }];

  // The part of Update from a roster that sends the product to GenAI.mil.
  const tuAiHtml = (uid, what, n) => { if (!tuAiOn()) return ''; const T = S.tu || {}, pr = T.prod;
    const sendTxt = pr && pr.text ? tuAiPrompt(uid, what, pr) : '';
    return `<div class="card" id="tu-ai" style="margin:6px 0"><div class="ch"><h4 style="margin:0">Or let GenAI.mil read it</h4><span class="chip t-amb">Test</span></div>
      <div class="muted" style="font-size:12.5px">Attach the product (CSV, Excel .xlsx or a text file) or paste its text. For a PDF, copy its text into the box. GenAI.mil is approved for CUI and PII, not PHI: Echelon leaves out columns that look medical before sending, and the prompt tells GenAI.mil to skip health details. Only your ${n} ${n === 1 ? 'person is' : 'people are'} named, and anyone else in the file is skipped when you check the changes.</div>
      <div class="row"><input type="file" id="tu-file" accept=".csv,.tsv,.txt,.xlsx" aria-label="Roster or tracker file" />${pr && pr.name ? `<button type="button" class="btn sm" id="tu-unfile">Remove ${esc(pr.name)}</button>` : ''}</div>
      ${pr && pr.name ? '' : `<textarea id="tu-text" style="height:70px;font-size:12px" placeholder="Or paste the product's text here" aria-label="Product text">${esc(T.paste || '')}</textarea>`}
      ${pr && pr.text ? `<div class="muted" id="tu-filenote" style="font-size:12.5px">${pr.name ? esc(pr.name) + ': ' : ''}${pr.text.length.toLocaleString()} characters to send.${pr.cut.length ? ` Left out ${pr.cut.length} column${pr.cut.length === 1 ? ' that looks' : 's that look'} medical: ${esc(pr.cut.slice(0, 8).join(', '))}.` : ''}</div>
        <details id="tu-sendprev"><summary>See exactly what will be sent</summary><pre id="tu-sendtxt" style="white-space:pre-wrap;max-height:240px;overflow:auto;font-size:12px">${esc(sendTxt)}</pre></details>` : ''}
      ${T.aiErr ? `<div class="err" role="alert" id="tu-err" style="color:#b00020;font-size:13px;white-space:pre-wrap">${esc(T.aiErr)}</div>` : ''}
      ${T.aiBusy ? '<div class="muted" id="tu-wait" role="status">Waiting for GenAI.mil... 0s</div>' : ''}
      <div class="row"><button type="button" class="btn pri" id="tu-ask" ${T.aiBusy ? 'disabled' : ''}>${T.aiBusy ? 'Sending...' : 'Send to GenAI.mil'}</button><span class="muted" style="font-size:12.5px">Counts as one of your Ask AI questions. The answer fills step 3 and the preview.</span></div></div>`; };

  const tuAiSend = async () => {
    const T = S.tu, what = tuWhat(), uid = num(T.uid);
    if (!T.prod || !T.prod.text) { const pasted = ($('tu-text') || {}).value || T.paste || ''; T.paste = pasted; T.prod = await tuProduct(null, pasted); }
    const pr = T.prod; T.aiErr = '';
    if (!pr.text) { T.aiErr = 'Attach a file or paste the product first.'; render(); return; }
    if (pr.text.length > TU_MAX_TEXT) { T.aiErr = `That is ${pr.text.length.toLocaleString()} characters, more than the ${TU_MAX_TEXT.toLocaleString()} Echelon sends at once. Split the file, or keep only the columns you need.`; render(); return; }
    if (aiUsed() >= aiCap()) { T.aiErr = `You have asked ${aiCap()} questions in the last 24 hours, the most this site allows. Try again later.`; render(); return; }
    const me = S.realMe || S.me, prompt = JSON.stringify(tuAiMessages(uid, what, pr));
    T.aiBusy = true; render();
    try {
      const it = await spCreate(L.aireq, { Title: `Roster: ${me.Title}, ${unitTitle(uid)}`.slice(0, 250), Kind: 'Roster', Prompt: prompt, Status: 'Waiting', AskedById: num(me.Id), AskedByName: me.Title, AskedAt: new Date().toISOString(), HasCUI: false });
      (S.aireq = S.aireq || []).push(it);
      const r = await aiPoll(it.Id, 'tu-wait', AI_WAIT_MS * 2);
      if (r) Object.assign(it, r);
      if (S.tu !== T) return; // closed or started over while waiting
      if (!r) T.aiErr = 'No answer after 6 minutes. The unit relay (a Power Automate flow) may be off or failing. Let your Echelon admin know.';
      else if (r.Status === 'Done') {
        const a = String(r.Answer || '').trim();
        if (!jsonBlocks(a).length) T.aiErr = 'GenAI.mil answered, but not with the JSON Echelon needs. Try again, or copy the prompt into GenAI.mil yourself.';
        else { T.json = a; T.plan = tuPlan(uid, a, what); }
      } else if (r.Status === 'Limited') T.aiErr = r.Error || 'The unit has used its GenAI.mil limit for now. Try again later.';
      else T.aiErr = `GenAI.mil could not answer: ${r.Error || 'no details came back'}${r.RequestId ? ` (request id ${r.RequestId}, for a support ticket)` : ''}`;
    } catch (e) { const m = String(e && e.message || e); T.aiErr = /\((403|401)\)/.test(m) ? `You cannot save in ${L.aireq}. Ask an admin to run Who can open Echelon > Fix it, or the list checker.` : `Could not send it: ${m}`; }
    T.aiBusy = false; render();
    const t = root.querySelector('.tu-t, .tu .focus, #tu-err'); if (t) t.scrollIntoView({ block: 'nearest' });
  };
  const wireTuAi = () => {
    if (!S.modal || S.modal.type !== 'teamupd' || !$('tu-ai')) return;
    const f = $('tu-file'); if (f) f.onchange = () => run(async () => { const file = f.files[0]; if (!file) return;
      try { S.tu.prod = await tuProduct(file, ''); S.tu.aiErr = S.tu.prod.text ? '' : 'That file looks empty.'; } catch (e) { S.tu.prod = null; S.tu.aiErr = String(e && e.message || e); }
      S.tu.json = ($('tu-json') || {}).value || S.tu.json || ''; render(); });
    const t = $('tu-text'); if (t) t.oninput = () => { S.tu.paste = t.value; S.tu.prod = null; };
    if (t) t.onchange = () => run(async () => { S.tu.paste = t.value; S.tu.prod = t.value.trim() ? await tuProduct(null, t.value) : null; S.tu.json = ($('tu-json') || {}).value || S.tu.json || ''; render(); });
    on('tu-unfile', () => { S.tu.prod = null; S.tu.aiErr = ''; render(); });
    on('tu-ask', () => tuAiSend());
  };
