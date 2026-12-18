// Tests: keyboard, screen readers, help, readable colors.
// Runs after the parts before it (npm test), or alone from the state they left (npm run test:part -- a11y).
module.exports = async (h) => {
  const { pg, ok, as, people, menus } = h;
  const active = () => pg.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.dataset.act || a.tagName) : ''; });

  await as(people.morgan.Email);
  await pg.keyboard.press('/');
  ok(await active() === 'ech-srch', 'keyboard: / jumps to search');
  await pg.keyboard.press('Escape'); await pg.click('main h3');
  await pg.keyboard.press('Shift+Slash');
  ok(await pg.isVisible('.modal.help') && /How Echelon works/.test(await pg.textContent('.modal.help')) && /Intent/.test(await pg.textContent('.modal.help')), 'help: ? opens how Echelon works and what its words mean');
  ok(await pg.$eval('.modal.help', m => m.getAttribute('role') === 'dialog' && m.getAttribute('aria-modal') === 'true' && document.getElementById(m.getAttribute('aria-labelledby')).textContent === 'How Echelon works'), 'windows: screen readers are told it is a dialog, and its name');
  ok(await pg.evaluate(() => document.querySelector('.modal.help').contains(document.activeElement)), 'windows: focus moves into the window when it opens');
  for (let i = 0; i < 6; i++) await pg.keyboard.press('Tab');
  ok(await pg.evaluate(() => document.querySelector('.modal.help').contains(document.activeElement)), 'windows: Tab stays inside the open window');
  await pg.keyboard.press('Escape');
  ok(!(await pg.$('.modal.help')), 'windows: Esc closes');

  // Focus goes back to what opened the window
  const tid = await pg.$eval('.qmain .ql [data-act=openModal]', e => e.dataset.id);
  await pg.focus(`.qmain .ql [data-act=openModal][data-id="${tid}"]`); await pg.keyboard.press('Enter'); await pg.waitForSelector('#md-close');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(100);
  ok(await pg.evaluate((id) => { const a = document.activeElement; return !!a && a.dataset.act === 'openModal' && a.dataset.id === id; }, tid), 'windows: closing gives focus back to the task you opened');

  // Menus work with arrow keys
  await pg.focus('.umenu summary'); await pg.keyboard.press('ArrowDown');
  ok(await pg.$eval('.umenu', d => d.open) && ['ech-theme', 'ech-admin'].includes(await active()), 'menus: arrow down opens the menu and moves into it');
  await pg.keyboard.press('ArrowUp');
  ok(await active() === 'ech-help', 'menus: arrow up wraps to the last item');
  await pg.keyboard.press('Escape');
  ok(!(await pg.$eval('.umenu', d => d.open)) && await pg.evaluate(() => document.activeElement.classList.contains('e-me')), 'menus: Esc closes and returns to the menu button');

  // Skip link and spoken messages
  ok(await pg.$eval('#ech-skip', e => e.getBoundingClientRect().left < 0), 'skip link: hidden until you Tab to it');
  await menus(); await pg.click('#ech-help'); await pg.click('#hp-close');
  await pg.fill('#ech-qlog', 'Fixed the printer'); await pg.click('#ech-qlog-btn'); await pg.waitForTimeout(300);
  ok(/./.test(await pg.$eval('#ech-live', e => e.textContent).catch(() => '')) && await pg.$eval('#ech-live', e => e.getAttribute('aria-live')) === 'polite', 'messages like Saved are read out by screen readers');

  // Text on accent buttons stays readable with a light accent
  await pg.click('#lk-open'); await pg.click('[data-lktab=themes]'); await pg.click('[data-lkth="1"]'); await pg.click('#lk-save'); await pg.waitForTimeout(300);
  ok(await pg.$eval('.btn.pri', e => getComputedStyle(e).color) === 'rgb(17, 24, 39)', 'colors: a light accent (Green terminal) gets dark text on its buttons');
  await pg.click('#lk-open'); await pg.click('#lk-reset'); await pg.click('#lk-save').catch(() => {});
};
