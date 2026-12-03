// Cookie-free visit ping: one request per page per browser session. No IDs stored or sent.
(function () {
  try {
    if (localStorage.getItem('noTrack')) return; // run localStorage.setItem('noTrack','1') to exclude yourself
    var k = 'hit:' + location.pathname;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, '1');
    fetch('/api/hit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ p: location.pathname }), keepalive: true }).catch(function () {});
  } catch (e) {}
})();
