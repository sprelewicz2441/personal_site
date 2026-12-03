/* Direct-message widget. Vanilla JS, no dependencies.
   Any element with [data-chat-open] opens it. Threads live in Cloudflare KV
   (see functions/api/chat.js); the visitor's thread id is kept in localStorage. */
(function () {
  var LS_T = 'srp_chat_thread', LS_SEEN = 'srp_chat_seen';
  var thread = null, msgs = [], open = false, timer = null, sending = false;
  try { thread = localStorage.getItem(LS_T) || null; } catch (e) {}

  function h(tag, props, kids) {
    var n = document.createElement(tag);
    for (var k in props || {}) {
      if (k === 'class') n.className = props[k];
      else if (k === 'text') n.textContent = props[k];
      else n.setAttribute(k, props[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function api(method, path, body) {
    return fetch(path, {
      method: method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || 'Something went wrong.'); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  var root = h('div', { class: 'chat-root', 'data-theme': 'light' });
  var fab = h('button', { class: 'chat-fab', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, [
    h('span', { class: 'chat-fab-dot' }), h('span', { text: 'Message me' }), h('span', { class: 'chat-badge', hidden: '' })
  ]);
  var closeBtn = h('button', { class: 'chat-x', type: 'button', 'aria-label': 'Close chat', text: '×' });
  var panel = h('section', { class: 'chat', role: 'dialog', 'aria-label': 'Message Scott', hidden: '' }, [
    h('header', { class: 'chat-head' }, [
      h('div', {}, [h('div', { class: 'chat-title', text: 'Message Scott' }),
        h('div', { class: 'chat-sub', text: 'Leave a note. I read every one and reply here.' })]),
      closeBtn
    ])
  ]);
  var log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite' });
  var foot = h('div', { class: 'chat-foot' });
  panel.appendChild(log); panel.appendChild(foot);
  root.appendChild(panel); root.appendChild(fab);

  function setTheme() {
    var s = document.querySelector('.site');
    root.setAttribute('data-theme', (s && s.getAttribute('data-theme')) || (matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  }
  function watchTheme() {
    var s = document.querySelector('.site');
    if (!s) { return setTimeout(watchTheme, 300); }
    setTheme();
    new MutationObserver(setTheme).observe(s, { attributes: true, attributeFilter: ['data-theme'] });
  }

  function fmt(ts) { try { return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function renderLog() {
    log.textContent = '';
    if (!msgs.length) {
      log.appendChild(h('p', { class: 'chat-hint', text: 'Fractional leadership, a SaaS build, a game, a team that needs direction? Tell me the problem.' }));
    }
    msgs.forEach(function (m) {
      log.appendChild(h('div', { class: 'chat-msg ' + (m.from === 's' ? 'from-s' : 'from-v') }, [
        h('div', { class: 'chat-bubble', text: m.text }),
        h('div', { class: 'chat-ts', text: (m.from === 's' ? 'Scott, ' : 'You, ') + fmt(m.ts) })
      ]));
    });
    log.scrollTop = log.scrollHeight;
  }

  function err(msg) { var e = foot.querySelector('.chat-err'); if (e) e.textContent = msg || ''; }

  function buildForm() {
    foot.textContent = '';
    var intake = !thread;
    var name = intake && h('input', { class: 'chat-in', type: 'text', name: 'name', placeholder: 'Your name', autocomplete: 'name', maxlength: '80', 'aria-label': 'Your name', required: '' });
    var email = intake && h('input', { class: 'chat-in', type: 'email', name: 'email', placeholder: 'Your email, so I can reach you', autocomplete: 'email', maxlength: '200', 'aria-label': 'Your email', required: '' });
    var hp = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'chat-hp' });
    var ta = h('textarea', { class: 'chat-in chat-ta', name: 'text', rows: intake ? '4' : '2', placeholder: intake ? 'What do you need?' : 'Write a reply', maxlength: '2000', 'aria-label': 'Message', required: '' });
    var send = h('button', { class: 'chat-send', type: 'submit', text: 'Send' });
    var form = h('form', { class: 'chat-form', novalidate: '' }, [name, email, hp, ta, h('div', { class: 'chat-row' }, [h('span', { class: 'chat-err', role: 'alert' }), send])]);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (sending) return;
      var body = { text: ta.value, hp: hp.value };
      if (thread) body.thread = thread; else { body.name = name.value; body.email = email.value; }
      if (!ta.value.trim()) { err('Write a message first.'); return; }
      sending = true; send.disabled = true; send.textContent = 'Sending';
      api('POST', '/api/chat', body).then(function (j) {
        thread = j.thread; msgs = j.messages || [];
        try { localStorage.setItem(LS_T, thread); localStorage.setItem(LS_SEEN, String(countS(msgs))); } catch (e) {}
        renderLog(); buildForm(); startPoll();
        if (msgs.length === 1) log.appendChild(h('p', { class: 'chat-hint', text: 'Sent. I will reply here, and you can close this and come back.' }));
        log.scrollTop = log.scrollHeight;
      }).catch(function (e) {
        if (e.status === 404) { thread = null; msgs = []; try { localStorage.removeItem(LS_T); } catch (x) {} renderLog(); buildForm(); }
        err(e.message);
        send.disabled = false; send.textContent = 'Send';
      }).then(function () { sending = false; });
    });
    ta.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) form.requestSubmit(); });
    foot.appendChild(form);
    return name || ta;
  }

  function countS(a) { return a.filter(function (m) { return m.from === 's'; }).length; }
  function poll() {
    if (!thread) return;
    api('GET', '/api/chat?thread=' + encodeURIComponent(thread)).then(function (j) {
      var incoming = j.messages || [];
      var seen = parseInt((function () { try { return localStorage.getItem(LS_SEEN); } catch (e) { return '0'; } })() || '0', 10);
      if (open) {
        if (incoming.length !== msgs.length) { msgs = incoming; renderLog(); }
        try { localStorage.setItem(LS_SEEN, String(countS(incoming))); } catch (e) {}
        setBadge(0);
      } else {
        setBadge(Math.max(0, countS(incoming) - seen));
      }
    }).catch(function (e) { if (e.status === 404) { thread = null; try { localStorage.removeItem(LS_T); } catch (x) {} } });
  }
  function setBadge(n) {
    var b = fab.querySelector('.chat-badge');
    if (n > 0) { b.textContent = String(n); b.removeAttribute('hidden'); } else b.setAttribute('hidden', '');
  }
  function startPoll() { clearInterval(timer); if (thread) timer = setInterval(poll, open ? 8000 : 40000); }

  function openChat() {
    open = true; panel.removeAttribute('hidden'); fab.setAttribute('aria-expanded', 'true'); fab.classList.add('is-open');
    setTheme();
    var focusEl = buildForm();
    if (thread) {
      api('GET', '/api/chat?thread=' + encodeURIComponent(thread)).then(function (j) {
        msgs = j.messages || []; renderLog();
        try { localStorage.setItem(LS_SEEN, String(countS(msgs))); } catch (e) {}
      }).catch(function () { renderLog(); });
    }
    renderLog(); setBadge(0); startPoll();
    setTimeout(function () { focusEl && focusEl.focus && focusEl.focus(); }, 30);
  }
  function closeChat() {
    open = false; panel.setAttribute('hidden', ''); fab.setAttribute('aria-expanded', 'false'); fab.classList.remove('is-open');
    startPoll(); fab.focus();
  }

  fab.addEventListener('click', function () { open ? closeChat() : openChat(); });
  closeBtn.addEventListener('click', closeChat);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) closeChat(); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-chat-open]');
    if (t) { e.preventDefault(); if (!open) openChat(); }
  });

  function init() {
    document.body.appendChild(root); watchTheme();
    if (thread) { startPoll(); poll(); }
    if (location.hash === '#message') openChat();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
