/* Homepage behavior. Vanilla JS, no dependencies. Everything degrades: the page is fully readable without it. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(pointer: fine)').matches;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ---- theme ---- */
  var site = $('.site');
  function applyTheme(t) {
    root.setAttribute('data-theme', t); if (site) site.setAttribute('data-theme', t);
    var m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', t === 'light' ? '#EDEEF4' : '#0B0A10');
    d.dispatchEvent(new CustomEvent('themechange', { detail: t }));
  }
  function toggleTheme() {
    var t = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('theme', t); } catch (e) {}
    applyTheme(t);
  }
  applyTheme(root.getAttribute('data-theme') || 'dark');
  $$('[data-theme-toggle]').forEach(function (b) { b.addEventListener('click', toggleTheme); });

  /* ---- header ---- */
  var hdr = $('.hdr');
  function onScrollHdr() { hdr && hdr.classList.toggle('scrolled', scrollY > 12); }
  addEventListener('scroll', onScrollHdr, { passive: true }); onScrollHdr();

  /* ---- live clock (Cape May, NJ) ---- */
  var clock = $('#clock');
  if (clock) {
    var fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
    var tick = function () { clock.textContent = fmt.format(new Date()) + ' ET'; };
    tick(); setInterval(tick, 1000);
  }

  /* ---- hero headline: weight swells toward the pointer ---- */
  var title = $('.title');
  var chars = [];
  if (title) {
    $$('.ln', title).forEach(function (ln) {
      var text = ln.textContent; ln.textContent = '';
      text.split('').forEach(function (c) {
        if (c === ' ') { var sp = d.createElement('span'); sp.className = 'sp'; ln.appendChild(sp); return; }
        var s = d.createElement('span'); s.className = 'ch'; s.setAttribute('aria-hidden', 'true'); s.textContent = c;
        ln.appendChild(s); chars.push({ el: s, w: 560, cx: 0, cy: 0 });
      });
    });
    var measure = function () { chars.forEach(function (o) { var r = o.el.getBoundingClientRect(); o.cx = r.left + r.width / 2 + scrollX; o.cy = r.top + r.height / 2 + scrollY; }); };
    d.fonts && d.fonts.ready.then(measure); addEventListener('resize', measure); addEventListener('load', measure);
    if (!reduce) {
      var px = -9999, py = -9999;
      addEventListener('pointermove', function (e) { px = e.pageX; py = e.pageY; }, { passive: true });
      var run = true;
      (function loop() {
        if (run) {
          for (var i = 0; i < chars.length; i++) {
            var o = chars[i], dx = o.cx - px, dy = o.cy - py, dist = Math.sqrt(dx * dx + dy * dy);
            var target = 560 + Math.max(0, 1 - dist / 260) * 240;
            if (Math.abs(target - o.w) > .4) { o.w = lerp(o.w, target, .14); o.el.style.fontVariationSettings = '"wght" ' + o.w.toFixed(0) + ',"wdth" 92'; }
          }
        }
        requestAnimationFrame(loop);
      })();
      new IntersectionObserver(function (e) { run = e[0].isIntersecting; }).observe(title);
    }
  }

  /* ---- hero flow field ---- */
  var cv = $('#flow');
  if (cv && cv.getContext) {
    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2), P = [], mx = -9999, my = -9999, vis = true, t0 = 0;
    var hero = cv.parentElement;
    var N = function () { return Math.round(Math.min(1100, Math.max(260, W * H / 1900))); };
    function seed() { P = []; for (var i = 0; i < N(); i++) P.push({ x: Math.random() * W, y: Math.random() * H, a: Math.random() * 6.28 }); }
    function size() { var r = hero.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); seed(); }
    size(); addEventListener('resize', size);
    hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }, { passive: true });
    hero.addEventListener('pointerleave', function () { mx = my = -9999; });
    var cs = function (v) { return getComputedStyle(root).getPropertyValue(v).trim(); };
    var c1 = cs('--hot'), c2 = cs('--cool');
    d.addEventListener('themechange', function () { c1 = cs('--hot'); c2 = cs('--cool'); ctx.clearRect(0, 0, W, H); });
    new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(hero);
    var field = function (x, y, t) { return Math.sin(x * .0023 + t * .00018) * 2.4 + Math.cos(y * .0031 - t * .00013) * 2.4 + Math.sin((x + y) * .0016 + t * .0001) * 1.6; };
    function frame(t) {
      requestAnimationFrame(frame);
      if (!vis || d.hidden) return;
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.075)'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 1.2;
      for (var i = 0; i < P.length; i++) {
        var p = P[i], a = field(p.x, p.y, t), ox = p.x, oy = p.y;
        var vx = Math.cos(a) * 1.15, vy = Math.sin(a) * 1.15;
        var dx = p.x - mx, dy = p.y - my, dd = dx * dx + dy * dy;
        if (dd < 32000) { var f = (1 - dd / 32000) * 3.2, l = Math.sqrt(dd) + .01; vx += dx / l * f + (-dy / l) * f * .9; vy += dy / l * f + (dx / l) * f * .9; }
        p.x += vx; p.y += vy;
        if (p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) { p.x = Math.random() * W; p.y = Math.random() * H; continue; }
        ctx.strokeStyle = (i % 5 === 0) ? c1 : c2; ctx.globalAlpha = (i % 5 === 0) ? .85 : .55;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (reduce) { for (var k = 0; k < 140; k++) { for (var j = 0; j < P.length; j++) { var q = P[j], aa = field(q.x, q.y, 4000), ox2 = q.x, oy2 = q.y; q.x += Math.cos(aa) * 1.15; q.y += Math.sin(aa) * 1.15; ctx.strokeStyle = j % 5 === 0 ? c1 : c2; ctx.globalAlpha = .35; ctx.beginPath(); ctx.moveTo(ox2, oy2); ctx.lineTo(q.x, q.y); ctx.stroke(); } } }
    else requestAnimationFrame(frame);
  }

  /* ---- marquee: drifts, speeds up with scroll ---- */
  var mq = $('.mq-track');
  if (mq && !reduce) {
    var pos = 0, last = scrollY, vel = 0;
    (function mloop() {
      vel = lerp(vel, Math.min(Math.abs(scrollY - last), 60), .12); last = scrollY;
      pos -= .5 + vel * .35;
      var half = mq.scrollWidth / 2; if (-pos >= half) pos += half;
      mq.style.transform = 'translate3d(' + pos + 'px,0,0)';
      requestAnimationFrame(mloop);
    })();
  }

  /* ---- about: words light up with scroll ---- */
  var ab = $('.about p');
  if (ab) {
    var words = ab.textContent.trim().split(/\s+/); ab.textContent = '';
    var ws = words.map(function (w, i) { var s = d.createElement('span'); s.className = 'w'; s.textContent = w; ab.appendChild(s); if (i < words.length - 1) ab.appendChild(d.createTextNode(' ')); return s; });
    var upd = function () {
      if (reduce) { ws.forEach(function (s) { s.classList.add('on'); }); return; }
      var r = ab.getBoundingClientRect(), vh = innerHeight;
      var prog = Math.min(1, Math.max(0, (vh * .85 - r.top) / (r.height + vh * .35)));
      var n = Math.round(prog * ws.length); ws.forEach(function (s, i) { s.classList.toggle('on', i < n); });
    };
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  }

  /* ---- in-view helpers ---- */
  function onView(el, fn, th) { if (!el) return; if (!('IntersectionObserver' in window)) { fn(); return; } var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { fn(); io.disconnect(); } }, { threshold: th || .25 }); io.observe(el); }
  onView($('.tl'), function () { $('.tl').classList.add('in'); }, .2);
  onView($('.term'), function () { $('.term').classList.add('go'); }, .3);

  /* ---- counters ---- */
  $$('[data-count]').forEach(function (el) {
    var raw = el.getAttribute('data-count'), m = raw.match(/^(\D*)([\d.]+)(\D*)$/); if (!m) return;
    var pre = m[1], num = parseFloat(m[2]), suf = m[3];
    if (reduce) return;
    el.textContent = pre + '0' + suf;
    onView(el, function () {
      var t0 = performance.now(), dur = 1400;
      (function step(t) { var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = pre + Math.round(num * e) + suf; if (k < 1) requestAnimationFrame(step); })(t0);
    }, .5);
  });

  /* ---- reel: drag + buttons ---- */
  var reel = $('.reel');
  if (reel) {
    var down = false, sx = 0, sl = 0, moved = 0;
    reel.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = reel.scrollLeft; });
    addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); if (moved > 4) reel.classList.add('drag'); reel.scrollLeft = sl - dx; });
    addEventListener('pointerup', function () { down = false; reel.classList.remove('drag'); });
    $$('[data-reel]').forEach(function (b) { b.addEventListener('click', function () { var w = ($('.stat', reel) || {}).offsetWidth || 400; reel.scrollBy({ left: (b.getAttribute('data-reel') === 'next' ? 1 : -1) * (w + 16), behavior: 'smooth' }); }); });
  }

  /* ---- tile spotlight ---- */
  $$('.tile').forEach(function (t) { t.addEventListener('pointermove', function (e) { var r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px'); }); });

  /* ---- ambient cursor glow ---- */
  var glow = $('.glow');
  if (glow && fine && !reduce) {
    var gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy;
    addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; glow.classList.add('on'); }, { passive: true });
    (function gl() { gx = lerp(gx, tx, .08); gy = lerp(gy, ty, .08); glow.style.transform = 'translate3d(' + gx + 'px,' + gy + 'px,0)'; requestAnimationFrame(gl); })();
  }

  /* ---- command palette ---- */
  var pal = $('.pal'), pin = $('.pal-in'), plist = $('.pal-list'), sel = 0, items = [], view = [];
  var chatFab = function () { return $('.chat-fab'); };
  function go(id) { var el = d.getElementById(id); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }
  items = [
    { t: 'Message Scott', h: 'chat', f: function () { var f = chatFab(); f && f.click(); } },
    { t: 'Email hello@scottprelewicz.com', h: 'mail', f: function () { location.href = 'mailto:hello@scottprelewicz.com'; } },
    { t: 'Track record', h: 'jump', f: function () { go('work'); } },
    { t: 'Career timeline', h: 'jump', f: function () { go('career'); } },
    { t: 'Stack', h: 'jump', f: function () { go('stack'); } },
    { t: 'Games and playlist', h: 'jump', f: function () { go('beyond'); } },
    { t: 'Recommendations', h: 'jump', f: function () { go('recs'); } },
    { t: 'Work with me', h: 'jump', f: function () { go('services'); } },
    { t: 'FAQ', h: 'jump', f: function () { go('faq'); } },
    { t: 'Open résumé', h: 'page', f: function () { location.href = '/resume'; } },
    { t: 'Download résumé (PDF)', h: 'file', f: function () { var a = d.createElement('a'); a.href = '/assets/Scott-Prelewicz-Resume.pdf'; a.download = 'Scott-Prelewicz-Resume.pdf'; a.click(); } },
    { t: 'Play Friendscene', h: 'link', f: function () { open('https://playfriendscene.com', '_blank', 'noopener'); } },
    { t: 'Play Buffale', h: 'link', f: function () { open('https://buffale.com', '_blank', 'noopener'); } },
    { t: 'Play Local Legends', h: 'link', f: function () { open('https://locallegends.fun/?ref=scottprelewicz', '_blank', 'noopener'); } },
    { t: 'Play Kat Math', h: 'link', f: function () { open('https://katmath.kpground.com', '_blank', 'noopener'); } },
    { t: 'Play Kat Trap 3D', h: 'link', f: function () { open('https://kattrap-3d.onrender.com', '_blank', 'noopener'); } },
    { t: 'Listen: my playlist on Amazon Music', h: 'link', f: function () { open('https://music.amazon.com/user-playlists/fa0627f6-6d2d-432b-8116-891313f16c9c', '_blank', 'noopener'); } },
    { t: 'Toggle light / dark', h: 'theme', f: toggleTheme }
  ];
  function render(q) {
    q = (q || '').toLowerCase().trim();
    view = items.filter(function (i) { return !q || (i.t + ' ' + i.h).toLowerCase().indexOf(q) > -1; });
    sel = 0; plist.textContent = '';
    if (!view.length) { var e = d.createElement('li'); e.className = 'pal-empty'; e.textContent = 'Nothing matches. Try "career" or "message".'; plist.appendChild(e); return; }
    view.forEach(function (i, n) {
      var li = d.createElement('li'); li.className = 'pal-item'; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', n === 0 ? 'true' : 'false');
      var a = d.createElement('span'); a.textContent = i.t; var b = d.createElement('small'); b.textContent = i.h;
      li.appendChild(a); li.appendChild(b);
      li.addEventListener('click', function () { run(n); }); li.addEventListener('pointermove', function () { setSel(n); });
      plist.appendChild(li);
    });
  }
  function setSel(n) { sel = n; $$('.pal-item', plist).forEach(function (li, i) { li.setAttribute('aria-selected', i === n ? 'true' : 'false'); if (i === n) li.scrollIntoView({ block: 'nearest' }); }); }
  function run(n) { var it = view[n]; if (!it) return; closePal(); setTimeout(it.f, 30); }
  var prev = null;
  function openPal() { prev = d.activeElement; pal.classList.add('open'); pin.value = ''; render(''); setTimeout(function () { pin.focus(); }, 10); }
  function closePal() { pal.classList.remove('open'); prev && prev.focus && prev.focus(); }
  $$('[data-pal]').forEach(function (b) { b.addEventListener('click', openPal); });
  pal.addEventListener('click', function (e) { if (e.target === pal) closePal(); });
  pin.addEventListener('input', function () { render(pin.value); });
  pin.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel(Math.min(view.length - 1, sel + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(Math.max(0, sel - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
  });
  d.addEventListener('keydown', function (e) {
    var typing = /INPUT|TEXTAREA/.test((d.activeElement || {}).tagName || '');
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); pal.classList.contains('open') ? closePal() : openPal(); }
    else if (e.key === 'Escape' && pal.classList.contains('open')) closePal();
    else if (e.key === '/' && !typing && !pal.classList.contains('open')) { e.preventDefault(); openPal(); }
  });
})();
