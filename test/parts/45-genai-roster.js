// Tests: roster files through GenAI.mil (test feature on top of the unit relay). The Power Automate flow is played by the test.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- genai-roster).
const zlib = require('zlib');
// A small but real .xlsx: a zip with a workbook, shared strings and one sheet (deflated, like Excel writes).
const xlsx = (sheetName, rows) => {
  const strs = [], si = (v) => { let i = strs.indexOf(v); if (i < 0) { strs.push(v); i = strs.length - 1; } return i; };
  const colL = (i) => String.fromCharCode(65 + i);
  const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => typeof v === 'number' ? `<c r="${colL(ci)}${ri + 1}"><v>${v}</v></c>` : `<c r="${colL(ci)}${ri + 1}" t="s"><v>${si(v)}</v></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const files = {
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    'xl/workbook.xml': `<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="${sheetName}" sheetId="1"/></sheets></workbook>`,
    'xl/sharedStrings.xml': `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${strs.map(s => `<si><t>${s}</t></si>`).join('')}</sst>`,
    'xl/worksheets/sheet1.xml': sheet };
  const locals = [], centrals = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), data = zlib.deflateRawSync(raw), nm = Buffer.from(name), crc = zlib.crc32(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, nm, data); centrals.push(ch, nm); off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, end]);
};

module.exports = async (h) => {
  const { pg, mock, ok, as, tab, people, idle } = h;
  const L = (n) => mock.lists[n].items;
  const cfg = () => JSON.parse((mock.lists.Ech_Settings.items[0] || {}).Config || '{}');
  const RQ = () => L('Ech_AIRequests'), last = () => RQ().slice(-1)[0];
  const flow = (o) => Object.assign(last(), { AnsweredAt: new Date().toISOString(), Modified: new Date().toISOString() }, o);
  const lead = L('Ech_Members').find(m => m.Email === 'panellead@us.af.mil'), amn = L('Ech_Members').find(m => m.Email === 'panelamn@us.af.mil');
  const other = L('Ech_Members').find(m => m.Id === people.eberly.Id), pu = L('Ech_Units').find(u => u.Id === lead.UnitId);
  const open = async () => { await as(lead.Email); await tab('records'); await pg.click('[data-act=tuOpen]'); await idle(); if (await pg.$('#tu-unit')) { await pg.selectOption('#tu-unit', String(pu.Id)); await idle(); } };

  // Admin: the switch needs the relay, and is marked Test.
  await as(people.morgan.Email); await tab('admin');
  ok(await pg.isDisabled('#airoster-tog') && /Test/.test(await pg.textContent('#airelay-card')), 'roster files: the test switch waits for the relay and is marked Test');
  await open();
  ok(!(await pg.$('#tu-ai')), 'roster files: off, Update from a roster has no Send to GenAI.mil');
  await as(people.morgan.Email); await tab('admin'); await pg.click('#airelay-tog'); await idle(); await pg.click('#airoster-tog'); await idle();
  ok(cfg().aiRelay === true && cfg().aiRoster === true, 'roster files: an admin turns the relay and roster files on');

  // A CSV with a medical column: the column is cut before anything is sent.
  await open();
  ok(await pg.isVisible('#tu-ai') && /not PHI/.test(await pg.textContent('#tu-ai')), 'roster files: Update from a roster offers Send to GenAI.mil, and says GenAI.mil is not for PHI');
  const csv = `Name,DEROS,Medical Profile,Shop\n"${amn.Title.replace('A1C ', 'A1C Pat ')}",2029-05-20,4T knee,Cable\n${other.Title},2029-02-02,none,Radio\n`;
  await pg.setInputFiles('#tu-file', { name: 'alpha.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }); await idle();
  ok(/Left out 1 column that looks medical: Medical Profile/.test(await pg.textContent('#tu-filenote')), 'roster files: a medical column is left out, and the lead is told which');
  const prev = await pg.textContent('#tu-sendtxt');
  ok(prev.includes('ONLY THESE PEOPLE') && prev.includes('2029-05-20') && prev.includes('Cable') && !prev.includes('4T knee') && !prev.includes('Medical Profile'), 'roster files: the preview shows the prompt and the file as sent, without the medical column');
  const n0 = RQ().length;
  await pg.click('#tu-ask'); await pg.waitForTimeout(700);
  const it = last(); let msgs = []; try { msgs = JSON.parse(it.Prompt); } catch (e) {}
  ok(RQ().length === n0 + 1 && it.Kind === 'Roster' && it.AskedById === lead.Id && it.Status === 'Waiting', 'roster files: Send saves one Roster request for the flow');
  ok(msgs.length === 2 && msgs[1].content.includes('2029-05-20') && !it.Prompt.includes('4T knee') && msgs[1].content.includes(amn.Title), 'roster files: the request holds the prompt with the file, and no medical column');
  ok(await pg.isVisible('#tu-wait'), 'roster files: it shows that it is waiting for GenAI.mil');
  flow({ Status: 'Done', Answer: JSON.stringify({ echelon: 1, people: [{ name: amn.Title, deros: '2029-05-20' }, { name: other.Title, deros: '2029-02-02' }] }), CreditsLeft: 4000 });
  await pg.waitForTimeout(3800);
  const t = await pg.textContent('.modal');
  ok(/DEROS[\s\S]*2029/.test(t) && (await pg.$eval('#tu-json', e => e.value)).includes('2029-05-20'), "roster files: GenAI.mil's answer fills the JSON box and the preview");
  ok(t.includes(other.Title + ' (not in'), 'roster files: someone outside the lead\'s teams is skipped, with who can update them, even when GenAI.mil returns them');
  await pg.click('#tu-save'); await pg.waitForTimeout(1200);
  ok(String(L('Ech_Members').find(m => m.Id === amn.Id).DEROS || '').startsWith('2029-05-20') && !String(L('Ech_Members').find(m => m.Id === other.Id).DEROS || '').startsWith('2029-02-02'), 'roster files: Save changes only the lead\'s own people');
  await tab('records'); pg.once('dialog', d => d.accept()); await pg.click('#tu-undo'); await pg.waitForTimeout(1200);
  ok(!String(L('Ech_Members').find(m => m.Id === amn.Id).DEROS || '').startsWith('2029-05-20'), 'roster files: Undo puts it back');

  // An Excel file: every sheet read, a dental column cut, dates explained.
  await open();
  await pg.setInputFiles('#tu-file', { name: 'tracker.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsx('Accounts', [['Name', 'SIPR last login', 'Dental class', 'Unit'], [amn.Title, 46000, 'Class 2', 'Panel'], [other.Title, 46001, 'Class 1', 'Other']]) }); await idle();
  const xprev = await pg.textContent('#tu-sendtxt');
  ok(xprev.includes('Sheet: Accounts') && xprev.includes(amn.Title) && xprev.includes('46000') && !xprev.includes('Class 2') && /serial numbers/.test(xprev), 'roster files: an Excel file is read sheet by sheet, the dental column is cut, and Excel dates are explained');
  ok(/Dental class/.test(await pg.textContent('#tu-filenote')), 'roster files: the note names the column that was left out');
  await pg.click('#tu-ask'); await pg.waitForTimeout(700);
  flow({ Status: 'Done', Answer: 'Sorry, I cannot read that file.' });
  await pg.waitForTimeout(3800);
  ok(/not with the JSON/.test(await pg.textContent('#tu-err')), 'roster files: an answer with no JSON says so, and nothing is previewed');
  await pg.click('#md-close'); await idle();

  // Pasted text gets the same cut.
  await open();
  await pg.fill('#tu-text', `Name\tDEROS\tIMR status\n${amn.Title}\t2029-06-01\tRed\n`); await pg.press('#tu-text', 'Tab'); await idle();
  ok(/IMR status/.test(await pg.textContent('#tu-filenote')) && !(await pg.textContent('#tu-sendtxt')).includes('Red'), 'roster files: pasted text has medical columns cut too');
  await pg.click('#md-close'); await idle();

  const c = cfg(); delete c.aiRelay; delete c.aiRoster; mock.lists.Ech_Settings.items[0].Config = JSON.stringify(c);
  mock.lists.Ech_AIRequests.items = [];
};
