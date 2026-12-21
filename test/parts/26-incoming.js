// Tests: Incoming people under each section on the org chart (added from + Add or change), for gains not in the GAL yet, and the pool of gains not placed yet.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- incoming).
module.exports = async (h) => {
  const { pg, mock, ok, idle, as, tab, people, units, day } = h;
  const M = () => mock.lists.Ech_Members.items, byName = (n) => M().find(m => m.Title === n);
  await as(people.morgan.Email); await tab('org'); await pg.click('[data-act=orgTab][data-tab=people]');
  ok(!(await pg.$(`[data-drop="${units.ta.Id}"] .oinc`)) && !!(await pg.$('.oinc-pool')), 'incoming: a section with nobody incoming has no empty Incoming row, and there is a pool for gains not placed yet');
  await pg.click(`[data-act=addTo][data-id="${units.ta.Id}"]`); await pg.click(`.modal [data-act=incNew][data-id="${units.ta.Id}"]`); await pg.fill('#in-name', 'Amn Inbound Gain'); await pg.fill('#in-arr', day(25)); await pg.fill('#in-afsc', '1d731'); await pg.click('#in-save'); await idle();
  const g = byName('Amn Inbound Gain');
  ok(g && !g.Email && g.UnitId === units.ta.Id && g.ArrivalDate === day(25) && g.AFSC === '1D731', 'incoming: add someone to a section without a GAL account');
  const taInc = await pg.textContent(`[data-drop="${units.ta.Id}"] .oinc`);
  ok(/Amn Inbound Gain/.test(taInc) && /Not in the GAL yet/.test(taInc) && /Arrives/.test(taInc), 'incoming: they show under the section, marked not in the GAL and when they arrive');
  await pg.click('[data-act=incNew][data-id="0"]'); await pg.fill('#in-name', 'SrA Pool Person'); await pg.click('#in-save'); await idle();
  ok(byName('SrA Pool Person').UnitId === 0 && /SrA Pool Person/.test(await pg.textContent('.oinc-pool')), 'incoming: a gain with no section yet waits in the pool');
  const pp = byName('SrA Pool Person');
  await pg.dragAndDrop(`.oinc-pool [data-act=person][data-id="${pp.Id}"]`, `[data-drop="${units.tb.Id}"] .obox-h`); await idle(); await pg.waitForTimeout(600);
  ok(byName('SrA Pool Person').UnitId === units.tb.Id, 'incoming: drag them from the pool to a section to place them');
  await tab('acct').catch(() => {});
  ok(!/Amn Inbound Gain/.test(await pg.textContent('main')), 'incoming: they stay off roll call until they arrive');
  await tab('org'); await pg.click(`[data-act=person][data-id="${g.Id}"]`); await pg.click('#pm-gal'); await pg.waitForTimeout(500);
  ok(/Not in the GAL yet|in the GAL by that name/.test(await pg.textContent('#pm-galnote')), 'incoming: GAL in Edit person searches by name when there is no email');
  await pg.fill('#pm-email', 'inbound.gain@us.af.mil'); await pg.fill('#pm-DutyStart', day(26)).catch(() => {}); await pg.click('#pm-save'); await idle();
  ok(byName('Amn Inbound Gain').Email === 'inbound.gain@us.af.mil', 'incoming: their email is added once they have an account');
  await pg.click(`[data-act=person][data-id="${pp.Id}"]`); await pg.fill('#pm-name', 'SrA Pool Persons'); await pg.click('#pm-save'); await idle();
  ok(byName('SrA Pool Persons') && !byName('SrA Pool Persons').Email, 'incoming: someone with no email can still be edited and saved');
};
