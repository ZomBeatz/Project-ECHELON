/* Echelon AppRegistry loader, as a file. Built from loader.html by scripts/build-app.js: edit loader.html, not this file.
   Use it when SharePoint's script policy blocks the loader pasted into the Modern Script Editor web part.
   1. Upload this file to a library on the Echelon site that Echelon Users can read, for example Site Assets.
   2. In the Script Editor web part, replace the loader with these two lines (use the file's own address):
      <div id="ech-mount" data-app="Echelon"></div>
      <script src="/sites/YourSite/SiteAssets/loader.js"></script> */
(function () {
  var mount = document.getElementById('ech-mount');
  if (!mount || mount.getAttribute('data-loaded')) return;
  mount.setAttribute('data-loaded', '1');

  var qs = new URLSearchParams(location.search);
  var say = function (html) { mount.innerHTML = '<div style="padding:16px;font:14px/1.5 Segoe UI,system-ui,sans-serif;color:#374151;border:1px dashed #cbd2dc;border-radius:10px;margin:10px 0;">' + html + '</div>'; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); };

  if ((qs.get('mode') || '').toLowerCase() === 'edit') { say('<b>AppRegistry loader paused</b> while the page is being edited.'); return; }

  var site = (window._spPageContextInfo && _spPageContextInfo.webAbsoluteUrl) ||
    ((location.href.match(/(https:\/\/[^\/]+\/(?:sites|teams)\/[^\/?#]+)/i) || [])[1]) || location.origin;
  var api = site + "/_api/web/lists/getByTitle('AppRegistry')/items";
  var get = function (url) {
    return fetch(url, { headers: { Accept: 'application/json;odata=nometadata' }, credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('AppRegistry read failed (' + r.status + ')'); return r.json(); })
      .then(function (j) { return j.value || []; });
  };

  var listApps = function (note) {
    return get(api + '?$select=Title&$orderby=Title&$top=500').then(function (items) {
      var links = items.map(function (it) {
        var u = new URL(location.href); u.searchParams.set('app', it.Title);
        return '<li><a href="' + esc(u.toString()) + '">' + esc(it.Title) + '</a></li>';
      }).join('');
      say((note ? note + '<br>' : '') + '<b>AppRegistry items</b><ul style="margin:6px 0 0 18px;padding:0;">' + (links || '<li>(none yet)</li>') + '</ul>');
    });
  };

  // #app=Name works too, for when a redirect or Teams drops the ?query part of the address.
  var hs = new URLSearchParams(location.hash.replace(/^#/, ''));
  var name = qs.has('app') ? qs.get('app') : hs.has('app') ? hs.get('app') : (mount.getAttribute('data-app') || 'Echelon');
  name = String(name).trim();
  if (!name) { listApps('').catch(function (e) { say('<b>Loader error:</b> ' + esc(e.message)); }); return; }

  var filter = encodeURIComponent("Title eq '" + name.replace(/'/g, "''") + "'");
  get(api + '?$select=Id,Title,Payload&$filter=' + filter + '&$top=1').then(function (items) {
    if (!items.length || !items[0].Payload) return listApps('No AppRegistry item named <b>' + esc(name) + '</b>, or its Payload is empty.');
    if (/^\s*<!--ech-part /.test(items[0].Payload)) return say('<b>' + esc(name) + '</b> is one piece of an app kept in pieces. Open the app itself (the item without -Part- in its name).');
    window.ECH_ITEM = { Id: items[0].Id, Title: items[0].Title }; // the app updates exactly this item
    var tpl = document.createElement('template');
    tpl.innerHTML = items[0].Payload;
    var scripts = Array.prototype.slice.call(tpl.content.querySelectorAll('script'));
    scripts.forEach(function (s) { s.parentNode.removeChild(s); });
    mount.innerHTML = '';
    mount.appendChild(tpl.content);
    scripts.forEach(function (s, i) {
      try { new Function(s.textContent)(); }
      catch (e) { console.error('[AppRegistry] ' + name + ' script ' + (i + 1) + ' failed', e); say('<b>' + esc(name) + ' failed to start:</b> ' + esc(e.message) + '. Press F12 and check the Console for details.'); }
    });
  }).catch(function (e) { say('<b>Loader error:</b> ' + esc(e.message)); });
})();
