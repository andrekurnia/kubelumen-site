{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const cfg = window.KUBELUMEN || { downloads: {} };

  /* Menu on small screens */
  const menu = $('.menu'), nav = $('.head nav');
  if (menu) {
    const set = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); menu.textContent = open ? 'Close' : 'Menu'; };
    menu.addEventListener('click', () => set(!nav.classList.contains('open')));
    nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); menu.focus(); } });
  }

  /* Values from config.js */
  const web = url => /^https:\/\//.test(url || '');
  $$('[data-version]').forEach(el => { el.textContent = cfg.version; });
  $$('[data-repo]').forEach(el => {
    if (!web(cfg.repoUrl)) return;
    el.href = cfg.repoUrl.replace(/\/$/, '') + (el.dataset.repo || ''); el.hidden = false;
  });
  $$('[data-dl]').forEach(el => {
    const url = cfg.downloads[el.dataset.dl];
    if (!web(url)) return;
    const a = document.createElement('a');
    a.href = url; a.textContent = 'Download'; a.setAttribute('aria-label', 'Download ' + el.dataset.name);
    el.replaceWith(a);
  });

  /* Put the visitor's own system first in view */
  const ua = navigator.userAgent;
  const os = /Windows/.test(ua) ? 'win' : /Android|iPhone|iPad/.test(ua) ? '' : /Mac/.test(ua) ? 'mac' : /Linux/.test(ua) ? 'linux' : '';
  const mine = os && $(`[data-os="${os}"]`);
  if (mine) { mine.classList.add('you'); $('.small', mine).textContent += ' This looks like your system.'; }

  /* Walkthrough tabs */
  const tabs = $$('.steps [role=tab]');
  const pick = i => tabs.forEach((t, n) => {
    t.setAttribute('aria-selected', String(n === i)); t.tabIndex = n === i ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = n !== i;
  });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', e => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); const n = (to + tabs.length) % tabs.length; pick(n); tabs[n].focus();
    });
  });

  /* Feature list: one open at a time */
  const items = $$('.tour li');
  items.forEach(li => $('button', li).addEventListener('click', () => {
    items.forEach(x => { const on = x === li; x.classList.toggle('open', on); $('button', x).setAttribute('aria-expanded', String(on)); });
  }));

  /* Lumi's replies */
  const face = $('#meet'), bubble = $('#bubble');
  if (face && window.Lumi) {
    const lumi = Lumi.mount(face, { mood: 'hello', ground: true }), moods = $$('.moods button');
    const lines = {
      hello: ['Hi, I’m Lumi. I look at your cluster and explain what I see.'],
      think: ['Let me read the metrics, logs, events and traces you chose to send.'],
      found: ['The "api" pod keeps crashing because it cannot reach its database. Check the database first.'],
      sleep: ['Good night. I send nothing until you press Send.']
    };
    // Too many pokes
    face.addEventListener('lumi', e => {
      const on = moods.find(b => b.getAttribute('aria-pressed') === 'true');
      bubble.textContent = e.detail === 'mad' ? 'Hey! That’s enough poking. I’m trying to work here.' : lines[on.dataset.mood][0];
    });
    moods.forEach(b => b.addEventListener('click', () => {
      moods.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      lumi.mood(b.dataset.mood); bubble.textContent = lines[b.dataset.mood][0];
    }));
  }

  /* Safety demo */
  const sw = $('#readonly');
  if (sw) {
    const go = $('#scale'), ask = $('#ask'), say = $('#say'), gates = $$('.gates li');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let run = 0;
    const mark = (li, cls, text) => { li.className = cls; $('em', li).textContent = text; };
    const reset = msg => { run++; gates.forEach(li => mark(li, '', '')); ask.hidden = true; go.disabled = false; say.textContent = msg; };
    const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
    sw.addEventListener('click', () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      reset(on ? 'Read-only is on. Try to scale anyway.' : 'Writes are on. Every change still has to pass the other checks.');
    });
    go.addEventListener('click', async () => {
      reset(''); const id = run; go.disabled = true;
      if (sw.getAttribute('aria-checked') === 'true') {
        await wait(250); if (id !== run) return;
        mark(gates[0], 'stop', 'Stopped'); go.disabled = false;
        say.textContent = 'Stopped. This cluster is read-only, so nothing was sent. Turn read-only off to continue.'; return;
      }
      for (let i = 0; i < 4; i++) { await wait(480); if (id !== run) return; mark(gates[i], 'on', 'Passed'); }
      await wait(300); if (id !== run) return;
      mark(gates[4], '', 'Waiting for you'); ask.hidden = false;
      say.textContent = 'Scale "web" in "production" on kind-local from 3 to 4? Nothing has been sent yet.';
    });
    $('#yes').addEventListener('click', () => { mark(gates[4], 'on', 'Confirmed'); ask.hidden = true; go.disabled = false; say.textContent = 'Sent. Kubernetes now starts one more pod.'; go.focus(); });
    $('#no').addEventListener('click', () => { mark(gates[4], 'stop', 'Cancelled'); ask.hidden = true; go.disabled = false; say.textContent = 'Cancelled. The cluster was not changed.'; go.focus(); });
  }
}
