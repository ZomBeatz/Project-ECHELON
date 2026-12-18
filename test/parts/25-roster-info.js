// Tests: personnel info from the roster import (duty start, DEROS, date of rank and more), and updating people already loaded.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- roster-info).
module.exports = async (h) => {
  const { pg, mock, ok, as, tab, people, units, day } = h;
  const M = () => mock.lists.Ech_Members.items, ash = () => M().find(m => m.Email === people.ashby.Email);
  const team = mock.lists.Ech_Units.items.find(u => u.Id === ash().UnitId).Title;
  ash().ArrivalDate = day(-400); ash().DutyTitle = 'Old title';
  const imp = async (deros, untick) => {
    await as(people.morgan.Email); await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]');
    await pg.fill('#imp-json', JSON.stringify({ echelon: 1, teams: [{ name: team, seats: [], teams: [], people: [
      { name: 'A1C Ashby', email: people.ashby.Email, dutyStart: day(-200), deros: deros, AFSC: '1d751', dutyTitle: 'Client Systems Technician' },
      { name: 'Amn Newby Info', email: 'newby.info@us.af.mil', arrived: day(-10), dutyStart: day(-5), dor: day(-90), deros: day(700), dutyTitle: 'Apprentice', phone: '555-0100' }] }] }));
    await pg.click('#imp-read'); await pg.waitForTimeout(1500);
    const box = await pg.$(`[data-iupd]`); const txt = box ? await pg.evaluate(b => b.parentElement.textContent, box) : '';
    if (untick && box) await box.click();
    await pg.selectOption('#imp-parent', String(units.wc.Id)); await pg.click('#imp-go'); await pg.waitForTimeout(1500);
    return txt;
  };
  const t1 = await imp(day(500));
  ok(/Update/.test(t1) && /DEROS/.test(t1) && /Duty start/.test(t1), 'roster info: the preview shows what will be updated for someone already on Echelon');
  const a = ash();
  ok(a.DEROS === day(500) && a.DutyStart === day(-200) && a.AFSC === '1D751' && a.DutyTitle === 'Client Systems Technician', 'roster info: re-importing updates DEROS, duty start, AFSC and duty title on someone already loaded');
  ok(String(a.ArrivalDate).slice(0, 10) === day(-400), 'roster info: a field the roster leaves out is kept, not cleared');
  const n = M().find(m => m.Email === 'newby.info@us.af.mil');
  ok(n && n.ArrivalDate === day(-10) && n.DutyStart === day(-5) && n.RankDate === day(-90) && n.DEROS === day(700) && n.DutyTitle === 'Apprentice', 'roster info: a new person comes in with arrival, duty start, date of rank, DEROS and duty title');
  ok(!Object.values(n).some(v => String(v).includes('555-0100')), 'roster info: anything not on the list (like a phone number) is never saved');
  const t2 = await imp(day(500));
  ok(!/Update/.test(t2), 'roster info: importing the same roster again has nothing to update');
  await imp(day(520), true);
  ok(ash().DEROS === day(500), 'roster info: unticking Update leaves that person as they were');
  // ----- Products without teams, or covering part of the unit: only update people already here -----
  const nb = () => M().find(m => m.Email === 'newby.info@us.af.mil'), nU = mock.lists.Ech_Units.items.length, nM = M().length, nbUnit = nb().UnitId;
  await as(people.morgan.Email); await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]');
  await pg.fill('#imp-json', JSON.stringify({ echelon: 1, people: [{ name: 'Amn Newby Info', deros: '15 Jan 2030', dor: '20250301' }, { name: 'SSgt Nobody Here', deros: '2029-01-01' }] }));
  await pg.click('#imp-read'); await pg.waitForTimeout(1500);
  const only = await pg.$eval('#imp-only', b => b.checked && b.disabled), pv = await pg.textContent('.itree');
  ok(only && /On roster/.test(pv) && /Not on Echelon: skipped/.test(pv), 'roster info: a list with no teams can only update, and shows who is not on Echelon');
  await pg.click('#imp-go'); await pg.waitForTimeout(1500);
  ok(nb().DEROS === '2030-01-15' && nb().RankDate === '2025-03-01', 'roster info: a plain list matches people by name and reads other date formats');
  ok(M().length === nM && mock.lists.Ech_Units.items.length === nU, 'roster info: nobody and no team is added from a plain list');
  await tab('org'); await pg.click('[data-act=orgTab][data-tab=import]');
  await pg.fill('#imp-json', JSON.stringify({ echelon: 1, teams: [{ name: 'Part Of The Unit', seats: [], teams: [], people: [{ name: 'Amn Newby Info', dutyTitle: 'Journeyman' }, { name: 'Amn Brand Newperson', email: 'brand.new@us.af.mil' }] }] }));
  await pg.click('#imp-read'); await pg.waitForTimeout(1500); await pg.check('#imp-only'); await pg.click('#imp-go'); await pg.waitForTimeout(1500);
  ok(nb().DutyTitle === 'Journeyman' && nb().UnitId === nbUnit && M().length === nM && mock.lists.Ech_Units.items.length === nU, 'roster info: Only update info changes the fields but adds and moves nobody');
};
