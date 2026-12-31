/* The interactive parts of the feature pages. Without JavaScript the pages still show their text and pictures. */
{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const press = (all, one) => all.forEach(b => b.setAttribute('aria-pressed', String(b === one)));

  /* Feature list: show the rows for one role */
  const roles = $('#roles');
  if (roles) {
    const buttons = $$('button', roles), rows = $$('.dir li'), count = $('#count');
    const show = b => {
      const role = b.dataset.role;
      press(buttons, b);
      rows.forEach(li => { li.hidden = !!role && !li.dataset.for.split(' ').includes(role); });
      $$('.dir section').forEach(s => { s.hidden = !$$('li', s).some(li => !li.hidden); });
      const n = rows.filter(li => !li.hidden).length;
      count.textContent = role ? `${n} of ${rows.length} questions for ${b.textContent.toLowerCase()}` : `${rows.length} questions`;
      history.replaceState(null, '', role ? '#' + role : location.pathname + location.search);
    };
    roles.hidden = false;
    buttons.forEach(b => b.addEventListener('click', () => show(b)));
    show(buttons.find(b => b.dataset.role && b.dataset.role === location.hash.slice(1)) || buttons[0]);
  }

  /* Dawn: where is my change? */
  const trip = $('#trip');
  if (trip) {
    const ok = 'ok', bad = 'bad', wait = 'wait', ask = 'ask';
    const trips = [
      [[ok, 'Done'], [ok, 'Done'], [ok, 'Done'], [ok, 'Done'], [ok, 'All copies ready'], 'This change is live. Every copy of the app runs the new version.'],
      [[ok, 'Done'], [ok, 'Done'], [bad, 'Build failed'], [wait, 'Not yet'], [wait, 'Not yet'], 'The build failed, so customers still use the old version. Open the build to see why.'],
      [[ok, 'Done'], [wait, 'Needs a review'], [wait, 'Not yet'], [wait, 'Not yet'], [wait, 'Not yet'], 'Nobody has approved this change yet. Ask a colleague to review the pull request.'],
      [[ask, 'Not known'], [ok, 'Done'], [ok, 'Done'], [ok, 'Done'], [ok, 'All copies ready'], 'This change is live, but no pull request was found for it. KubeLumen says Not known and does not guess.']
    ];
    const buttons = $$('[data-trip]', trip), stops = $$('.stops li', trip), say = $('#trip-say');
    const show = b => {
      const t = trips[b.dataset.trip];
      press(buttons, b);
      stops.forEach((li, i) => { li.className = t[i][0]; $('span', li).textContent = t[i][1]; });
      say.textContent = t[5];
    };
    trip.hidden = false;
    buttons.forEach(b => b.addEventListener('click', () => show(b)));
    show(buttons[0]);
  }

  /* Vigil: turn risky settings on and off */
  const lab = $('#lab');
  if (lab) {
    const checks = {
      priv: ['Serious', 'Full access to the node', 'Someone who breaks into this container can take over the whole node and everything that runs on it.', 'Remove "privileged: true".'],
      root: ['Medium', 'Runs as root', 'If someone breaks out of the container, they are root on the node too.', 'Use an image that works without root.'],
      pass: ['Medium', 'Password written in the workload', 'Everyone who may look at this workload can read it, and it often ends up in Git.', 'Move the value to a Secret and change the password.'],
      tag: ['Minor', 'Image without a fixed version', 'The next start can run different software than today, and nobody can tell which version runs.', 'Use a version tag such as "1.4.2".']
    };
    const flips = $$('[data-flip]', lab), yaml = $('#lab-yaml'), list = $('#lab-list'), say = $('#lab-say');
    const draw = () => {
      const on = Object.fromEntries(flips.map(b => [b.dataset.flip, b.getAttribute('aria-checked') === 'true']));
      const lines = [
        ['image: shop/web:' + (on.tag ? 'latest' : '1.4.2'), on.tag], ['securityContext:'],
        ['  privileged: ' + on.priv, on.priv], ['  runAsUser: ' + (on.root ? '0' : '1000'), on.root],
        ['env:'], ['  - name: DB_PASSWORD'],
        ...(on.pass ? [['    value: "summer-sale"', true]] : [['    valueFrom:'], ['      secretKeyRef: …']])
      ];
      yaml.replaceChildren(...lines.map(([text, risky]) => { const s = document.createElement(risky ? 'mark' : 'span'); s.textContent = text; return s; }));
      const found = Object.keys(checks).filter(k => on[k]);
      list.replaceChildren(...found.map(k => {
        const [level, title, why, fix] = checks[k], li = document.createElement('li');
        const add = (tag, text, cls) => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; li.append(el); };
        add('em', level, level.toLowerCase()); add('b', title); add('p', why); add('p', 'How to fix it: ' + fix, 'fix');
        return li;
      }));
      say.textContent = found.length ? `${found.length} ${found.length === 1 ? 'risk' : 'risks'} found` : 'These four checks found nothing. That does not prove that the app is safe.';
    };
    lab.hidden = false;
    flips.forEach(b => b.addEventListener('click', () => { b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); draw(); }));
    draw();
  }

  /* Ready to move? */
  const pick = $('#pick');
  if (pick) {
    const answers = [
      ['A container', 'It answers requests over the network. Serverless would work too, but it only saves money for an app that is used now and then.', 'Give the image a fixed version. “latest” can change without warning.'],
      ['Serverless', 'It is used only now and then, so paying only while it works saves money.', 'Measure how fast it starts. The first visitor waits for that.'],
      ['A container, with some work', 'It keeps files, so serverless does not fit.', 'Decide where its files go. A volume works for one copy. More copies need shared storage.'],
      ['Leave it where it is', 'It holds data, and moving data is the most risky part. The apps can move first and keep using it over the network.', 'Check that the cluster can reach it, and test that a backup can be restored.'],
      ['Leave it where it is', 'It has windows on a screen. Containers and serverless are for apps without a screen.', 'Nothing. Spend the time on an app that can move.'],
      ['Leave it where it is', 'It is tied to one machine by a licence or a device.', 'Remove this need first. Then check again.']
    ];
    const buttons = $$('[data-pick]', pick);
    const show = b => {
      press(buttons, b);
      ['#pick-what', '#pick-why', '#pick-do'].forEach((id, i) => { $(id).textContent = answers[b.dataset.pick][i]; });
    };
    pick.hidden = false;
    buttons.forEach(b => b.addEventListener('click', () => show(b)));
    show(buttons[0]);
  }

  /* The story: one step at a time, with buttons or the arrow keys */
  const story = $('#story');
  if (story) {
    const scenes = $$('.scene', story), prev = $('#prev'), next = $('#next'), full = $('#full'), where = $('#where');
    let at = 0;
    const show = (i, keep) => {
      at = Math.max(0, Math.min(scenes.length - 1, i));
      scenes.forEach((s, n) => s.classList.toggle('open', n === at));
      prev.disabled = at === 0; next.disabled = at === scenes.length - 1;
      where.textContent = `${at + 1} of ${scenes.length}`;
      if (!keep) { history.replaceState(null, '', '#step-' + (at + 1)); scrollTo({ top: 0, behavior: 'instant' }); }
    };
    const fromHash = () => { const m = /^#step-(\d+)$/.exec(location.hash); return m ? m[1] - 1 : 0; };
    story.classList.add('live');
    $('#turn').hidden = false;
    prev.addEventListener('click', () => show(at - 1));
    next.addEventListener('click', () => show(at + 1));
    addEventListener('hashchange', () => show(fromHash(), true));
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
      if (step) { e.preventDefault(); show(at + step); }
    });
    if (document.fullscreenEnabled) {
      full.addEventListener('click', () => { document.fullscreenElement ? document.exitFullscreen() : story.requestFullscreen(); });
      addEventListener('fullscreenchange', () => { full.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
    } else full.hidden = true;
    show(fromHash(), true);
  }
}
