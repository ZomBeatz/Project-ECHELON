// Echelon browser demo. Fakes the SharePoint REST API inside the page so the real
// loader.html and echelon.html run unchanged. Data is kept in this browser only (localStorage).
(function () {
  var KEY = 'echelon-demo-data', AS = 'echelon-demo-as', VER = 'echelon-demo-ver';
  var base = location.pathname.replace(/[^\/]*$/, '');
  var mock = window.__echMock = window.makeMock();
  var save = function () { var out = {}; for (var k in mock.lists) if (k !== 'AppRegistry') out[k] = mock.lists[k]; try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) {} };
  var reset = function () { for (var k in mock.lists) delete mock.lists[k]; window.seedDemo(mock); save(); };
  window.seedDemo(mock);
  var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  // Saved data is kept only if it is from this version AND has everyone the current sample has.
  // (A stale cached sample file could otherwise get saved under the new version and stick.)
  var fresh = mock.lists.Ech_Members.items.map(function (m) { return String(m.Email).toLowerCase(); });
  var have = saved && saved.Ech_Members ? saved.Ech_Members.items.map(function (m) { return String(m.Email).toLowerCase(); }) : [];
  var matches = fresh.every(function (e) { return have.indexOf(e) >= 0; });
  if (saved && matches && localStorage.getItem(VER) === window.ECH_DEMO_VERSION) Object.assign(mock.lists, saved); else { reset(); localStorage.setItem(VER, window.ECH_DEMO_VERSION); }
  var me = localStorage.getItem(AS) || 'alex.morgan@us.af.mil';
  var m = mock.lists.Ech_Members.items.find(function (x) { return String(x.Email).toLowerCase() === me.toLowerCase(); });
  Object.assign(mock.user, { Title: m ? m.Title : me, Email: me, UserPrincipalName: me, LoginName: 'i:0#.f|membership|' + me });
  window._spPageContextInfo = { webAbsoluteUrl: location.origin + base.replace(/\/$/, '') };
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url;
    if (url.indexOf('/_api/') < 0) return realFetch(input, init);
    init = init || {};
    var h = {}, src = init.headers || {};
    if (src instanceof Headers) src.forEach(function (v, k) { h[k.toLowerCase()] = v; }); else Object.keys(src).forEach(function (k) { h[k.toLowerCase()] = src[k]; });
    var method = (init.method || 'GET').toUpperCase(), body = typeof init.body === 'string' ? init.body : init.body == null ? null : init.body;
    return ready.then(function () {
      var r;
      try { r = mock.handle(method, new URL(url, location.href).href, body, h); }
      catch (e) { r = { status: 500, contentType: 'application/json', body: JSON.stringify({ error: { message: { value: e.message } } }) }; }
      if (method === 'POST' && !/\/contextinfo$/.test(url) && r.status < 300) save();
      return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: r.contentType ? { 'Content-Type': r.contentType } : {} });
    });
  };
  var ready = Promise.all(Object.keys(window.ECH_APPS).map(function (t, i) {
    return realFetch(window.ECH_APPS[t]).then(function (r) { return r.text(); }).then(function (txt) { return { Id: i + 1, Title: t, Payload: txt }; });
  })).then(function (items) { mock.lists.AppRegistry.items = items; });
  window.__echDemo = {
    reset: reset, me: me,
    people: function () { return mock.lists.Ech_Members.items.filter(function (x) { return !x.DepartedOn; }); },
    viewAs: function (email) { localStorage.setItem(AS, email); location.reload(); }
  };
})();
