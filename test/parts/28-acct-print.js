// Tests: printed roll call sheet (Accountability > Print sheet). Runs after the parts before it, or alone (npm run test:part -- acct-print).
module.exports = async (h) => {
  const { pg, ok, as, units } = h;
  await as(h.people.morgan.Email); await pg.click('[data-nav=acct]'); await pg.click('[data-actab=take]'); await pg.waitForTimeout(300);
  const opts = await pg.$$eval('#ac-unit option', os => os.map(o => o.value));
  if (opts.includes(String(units.ta.Id))) await pg.selectOption('#ac-unit', String(units.ta.Id)); else if (opts.length) await pg.selectOption('#ac-unit', opts.find(v => v !== 'all')); await pg.waitForTimeout(400);
  await pg.evaluate(() => { window.__printed = []; const f = HTMLIFrameElement.prototype; const d = Object.getOwnPropertyDescriptor(f, 'contentWindow');
    Object.defineProperty(f, 'contentWindow', { get() { const w = d.get.call(this); if (w) w.print = () => window.__printed.push(w.document.documentElement.outerHTML); return w; } }); });
  await pg.click('[data-act=acctPrint]');
  ok(!!(await pg.$('#ap-go')) && !!(await pg.$('[data-apo=init]')) && !!(await pg.$('[data-apo=sign]')), 'print sheet: options for initials, signature and more');
  await pg.check('[data-apo=sign]'); await pg.fill('#ap-blank', '3'); await pg.click('#ap-go'); await pg.waitForTimeout(800);
  const html = await pg.evaluate(() => window.__printed[0] || ''); require('fs').writeFileSync(require('path').join(__dirname, '..', 'out', 'print-sheet.html'), html);
  ok(/Initials/.test(html) && /Signature/.test(html) && /Taken by/.test(html), 'print sheet: initials and signature columns, and a taken by line');
  ok((html.match(/UNCLASSIFIED/g) || []).length >= 2, 'print sheet: classification line at top and bottom');
  ok(/Not on the list/.test(html) && /Roll call:/.test(html), 'print sheet: names, and blank rows for people not on the list');
  await pg.click('#md-close');
};
