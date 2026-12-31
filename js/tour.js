/*
  The live tour on the home page: a small working copy of KubeLumen with sample data.
  It runs only in the browser. It never connects to a cluster and sends nothing.

  The story: "api" looks for a database called payment-db, but the service is payments-db.
*/
{
  const root = document.getElementById('demo'), steps = document.getElementById('steps'), tale = document.getElementById('tale');
  if (root && steps && tale) {
    const GOOD = 'payments-db', BAD = 'payment-db';
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    /* ---------- sample cluster ---------- */
    const work = [
      { name: 'api', ns: 'production', kind: 'Deployment', want: 2, image: 'shop/api:1.9.0' },
      { name: 'web', ns: 'production', kind: 'Deployment', want: 3, image: 'shop/web:2.4.1', pods: ['web-7d9c8f4b6c-abc12', 'web-7d9c8f4b6c-def34', 'web-7d9c8f4b6c-ghi56'] },
      { name: 'payments-db', ns: 'production', kind: 'StatefulSet', want: 1, image: 'postgres:17', pods: ['payments-db-0'] },
      { name: 'grafana', ns: 'monitoring', kind: 'Deployment', want: 1, image: 'grafana/grafana:12.0', pods: ['grafana-5f8c9d7b6c-m4n5p'] },
      { name: 'coredns', ns: 'kube-system', kind: 'Deployment', want: 2, image: 'coredns:1.12', pods: ['coredns-7db6d8ff4d-2xk9q', 'coredns-7db6d8ff4d-8vw3z'] },
      { name: 'kindnet', ns: 'kube-system', kind: 'DaemonSet', want: 3, image: 'kindnetd:v2025', pods: ['kindnet-4hx7d', 'kindnet-9tq2s', 'kindnet-w6b8r'] },
      { name: 'kube-proxy', ns: 'kube-system', kind: 'DaemonSet', want: 3, image: 'kube-proxy:v1.33.1', pods: ['kube-proxy-fghij', 'kube-proxy-p3s5v', 'kube-proxy-z8c1n'] }
    ];
    const services = [
      { name: 'web', ns: 'production', port: 80, to: 'web' },
      { name: 'api', ns: 'production', port: 8080, to: 'api' },
      { name: 'payments-db', ns: 'production', port: 5432, to: 'payments-db' },
      { name: 'grafana', ns: 'monitoring', port: 3000, to: 'grafana' },
      { name: 'kube-dns', ns: 'kube-system', port: 53, to: 'coredns' }
    ];
    const nodes = [['kind-control-plane', 'control-plane', 5, 14], ['kind-worker', 'worker', 23, 36], ['kind-worker2', 'worker', 12, 24]];

    /* ---------- state ---------- */
    const fresh = () => ({ view: 'daylight', list: 'w', ns: '', only: '', sel: '', tab: 'summary', writes: false, host: BAD, draft: BAD, api: 'bad', ready: 0, rev: 0, modal: '', next: '', note: '', errors: false });
    let s = fresh(), opener = '', log = [], logFor = '', timers = [], count = 0;

    const byName = n => work.find(w => w.name === n);
    const podsOf = w => w.name !== 'api' ? w.pods : s.rev % 2 ? ['api-7f9d4c6b8a-q8r2t', 'api-7f9d4c6b8a-h5j7w'] : ['api-6b7c8d9f5e-xyz78', 'api-6b7c8d9f5e-k2m4p'];
    const readyOf = w => w.name === 'api' ? s.ready : w.want;
    const podState = (w, i) => w.name !== 'api' || i < s.ready ? 'Running' : s.api === 'bad' ? 'CrashLoopBackOff' : 'ContainerCreating';
    const allPods = () => work.flatMap(w => podsOf(w).map((name, i) => ({ name, ns: w.ns, of: w, state: podState(w, i) })));
    const tone = st => st === 'Running' ? 'ok' : st === 'CrashLoopBackOff' ? 'bad' : 'wait';
    const wTone = w => readyOf(w) === w.want ? 'ok' : s.api === 'bad' ? 'bad' : 'wait';
    // sel is "w:api", "s:web", "i:web-ingress" or "p:<pod name>"
    const target = () => {
      const [k, name] = [s.sel[0], s.sel.slice(2)];
      if (k === 'p') { const p = allPods().find(x => x.name === name); return p && { k, name, ns: p.ns, kind: 'Pod', w: p.of, pods: [p.name], tone: tone(p.state), label: p.state }; }
      if (k === 's') { const v = services.find(x => x.name === name), w = byName(v.to); return { k, name, ns: v.ns, kind: 'Service', w, svc: v, pods: podsOf(w), tone: readyOf(w) ? 'ok' : wTone(w), label: readyOf(w) + ' of ' + w.want + ' pods ready' }; }
      if (k === 'i') return { k, name, ns: 'production', kind: 'Ingress', w: byName('web'), pods: podsOf(byName('web')), tone: 'ok', label: 'Healthy' };
      if (k === 'w') { const w = byName(name); return { k, name, ns: w.ns, kind: w.kind, w, pods: podsOf(w), tone: wTone(w), label: wTone(w) === 'ok' ? 'Available' : wTone(w) === 'bad' ? 'Critical' : 'Starting' }; }
      return null;
    };

    /* ---------- small pieces ---------- */
    const icons = {
      daylight: '<path d="M3 17h18M6 21h12M7 17a5 5 0 0 1 10 0M12 5v3M4.5 9.5l2 1.6M19.500 9.500l-2 1.600"/>',
      lantern: '<path d="m12 3 4 2.300v4.500L12 12 8 9.800V5.300ZM7 12l4 2.300v4.500L7 21l-4-2.200v-4.500ZM17 12l4 2.300v4.500L17 21l-4-2.200v-4.500Z"/>',
      beacon: '<path d="M9 21 10.500 9h3L15 21M8 21h8M9.500 9h5M10.500 9V5.500L12 4l1.500 1.500V9M3 5l4 1.500M3 10l4-1.500M21 5l-4 1.500M21 10l-4-1.500"/>',
      spectrum: '<path d="M3 12h6M9 12l11-7M9 12h12M9 12l11 7"/>',
      lock: '<path d="M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>',
      open: '<path d="M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 6.800-1.200"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>'
    };
    const icon = n => `<svg class="k-i" viewBox="0 0 24 24" aria-hidden="true">${icons[n]}</svg>`;
    const btn = (act, text, cls = '', key = act) => `<button type="button" class="k-b ${cls}" data-act="${act}" data-k="${key}">${text}</button>`;
    const pill = (t, text) => `<span class="k-p ${t}">${esc(text)}</span>`;
    const bar = (v, t = 'ok') => `<svg class="k-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><rect class="t" width="100" height="4"/><rect class="${t}" width="${v}" height="4"/></svg>`;
    const head = (name, plain, extra = '') => `<div class="k-head"><div><b>${name}</b><small>${plain}</small></div>${extra}</div>`;

    /* ---------- views ---------- */
    const daylight = () => {
      const pods = allPods(), n = st => pods.filter(p => p.state === st).length;
      const rows = [['bad', 'CrashLoopBackOff'], ['wait', 'ContainerCreating'], ['ok', 'Running']].filter(r => n(r[1]));
      let x = 0;
      const split = rows.map(([t, st]) => { const w = n(st) / pods.length * 100, r = `<rect class="${t}" x="${x}" width="${w}" height="4"/>`; x += w; return r; }).join('');
      return head('Daylight', 'Overview') + `<div class="k-three">
        <section class="k-card"><h4>Nodes ${pill('ok', '3/3 Ready')}</h4>${nodes.map(v => `<div class="k-node"><code>${v[0]}</code>${pill('ok', 'Ready')}<small>${v[1]} · v1.33.1</small></div>`).join('')}</section>
        <section class="k-card"><h4>CPU and memory</h4>${nodes.map(v => `<div class="k-use"><code>${v[0]}</code><span>CPU</span>${bar(v[2])}<span>${v[2]}%</span><span>Memory</span>${bar(v[3])}<span>${v[3]}%</span></div>`).join('')}</section>
        <section class="k-card"><h4>Pods ${pill('info', pods.length + ' total')}</h4><svg class="k-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">${split}</svg>
          ${rows.map(([t, st]) => `<button type="button" class="k-row ${t}" data-act="only:${st}" data-k="only:${st}"><i></i>${st}<b>${n(st)}</b></button>`).join('')}</section>
        </div><section class="k-card"><h4>Recent warnings</h4>${s.api === 'ok' ? '<p class="k-calm">No new warnings. Everything is running.</p>'
          : podsOf(byName('api')).map(p => `<button type="button" class="k-row bad" data-act="pod:${p}" data-k="warn:${p}"><i></i><span><code>${p}</code> ${s.api === 'bad' ? 'Back-off restarting failed container' : 'New pod is starting'}</span></button>`).join('')}</section>`;
    };

    const beacon = () => head('Beacon', 'Problems') + (s.api === 'ok' ? '<div class="k-card k-calm"><b>No problems found</b><p>Every workload has all its pods ready.</p></div>'
      : s.api === 'rolling' ? '<div class="k-card k-calm"><b>Checking again</b><p>New api pods are starting.</p></div>'
      : `<article class="k-card k-find"><h4>${pill('bad', 'Critical')} api keeps crashing</h4><dl>
        <dt>Cause</dt><dd>The container starts, stops with an error and is started again. No pod is ready.</dd>
        <dt>Evidence</dt><dd><code>CrashLoopBackOff</code>, exit code 1, 7 restarts in production</dd>
        <dt>Next step</dt><dd>Read the logs from just before it stopped.</dd></dl>
        <div class="k-acts">${btn('logs:api', 'Open logs', 'main')}${btn('map:w:api', 'Show on the map')}</div></article>`);

    const card = (key, kind, name, sub, t) => `<button type="button" class="k-node2 ${t}${s.sel === key ? ' on' : ''}" data-act="map:${key}" data-k="map:${key}" aria-pressed="${s.sel === key}"><i aria-hidden="true">${t === 'ok' ? '✓' : t === 'bad' ? '!' : '…'}</i><span><small>${kind}</small><b>${name}</b><small>${sub}</small></span></button>`;
    const wCard = n => { const w = byName(n); return card('w:' + n, w.kind, n, readyOf(w) + '/' + w.want + ' pods', wTone(w)); };
    const sCard = n => { const v = services.find(x => x.name === n), w = byName(v.to); return card('s:' + n, 'Service', n, 'Port ' + v.port, readyOf(w) ? 'ok' : wTone(w)); };
    const link = '<span class="k-link" aria-hidden="true"></span>';
    const spectrum = () => {
      const t = target(), bad = s.api === 'bad';
      return head('Spectrum', 'Live Map', `<span class="k-sum">Dashed lines are expected connections.</span>`) + `<div class="k-split${t ? ' has' : ''}"><div class="k-map${t ? ' dim' : ''}" data-s="map">
        <section class="k-ns"><h4>production ${bad ? pill('bad', '1 problem') : pill('ok', s.api === 'ok' ? 'Healthy' : 'Starting')}</h4>
          <div>${card('i:web-ingress', 'Ingress', 'web-ingress', 'shop.example', 'ok')}${link}${sCard('web')}${link}${wCard('web')}</div>
          <div>${sCard('api')}${link}${wCard('api')}</div><div>${sCard('payments-db')}${link}${wCard('payments-db')}</div></section>
        <section class="k-ns"><h4>monitoring ${pill('ok', 'Healthy')}</h4><div>${sCard('grafana')}${link}${wCard('grafana')}</div></section>
        <section class="k-ns"><h4>kube-system ${pill('ok', 'Healthy')}</h4><div>${sCard('kube-dns')}${link}${wCard('coredns')}</div></section></div>
        ${t ? mapSide(t) : ''}</div>`;
    };
    const why = t => t.tone === 'ok' ? (t.k === 'i' ? 'Sends visitors to the web service.' : 'All pods are ready (' + t.w.want + ' of ' + t.w.want + ').')
      : t.tone === 'wait' ? 'New pods are starting (' + s.ready + ' of ' + t.w.want + ' ready).'
      : 'No pods are ready (0 of ' + t.w.want + '). Container api keeps crashing with exit code 1.';
    const sideTop = t => `<div class="k-side-top"><div><small>${t.kind} in ${t.ns}</small><b>${esc(t.name)}</b></div>${pill(t.tone, t.label)}<button type="button" class="k-x" data-act="close" data-k="close" aria-label="Close details">${icon('close')}</button></div>`;
    const podList = t => `<h5>Pods</h5>${t.pods.map((p, i) => { const st = t.k === 'p' ? t.label : podState(t.w, i); return `<button type="button" class="k-row ${tone(st)}" data-act="pod:${p}" data-k="side:${p}"><i></i><span><code>${p}</code><small>${st}</small></span></button>`; }).join('')}`;
    const mapSide = t => `<aside class="k-side" aria-label="Details">${sideTop(t)}<div class="k-in" data-s="side"><h5>Health</h5><p>${why(t)}</p>
      ${t.k === 'i' ? '' : `<div class="k-acts">${btn('logs:' + t.w.name, 'Open logs', 'main')}${btn('lantern:' + s.sel, 'Open in Lantern')}</div>`}${podList(t)}</div></aside>`;

    const yaml = w => ['apiVersion: apps/v1', 'kind: ' + w.kind, 'metadata:', '  name: ' + w.name, '  namespace: ' + w.ns, 'spec:', ...(w.kind === 'DaemonSet' ? [] : ['  replicas: ' + w.want]), '  template:', '    spec:', '      containers:', '        - name: ' + w.name, '          image: ' + w.image,
      ...(w.name === 'api' ? ['          env:', '            - name: DB_HOST', '              value: ' + s.host] : [])];
    const tabsFor = t => t.k === 's' ? ['summary'] : t.k === 'p' ? ['summary', 'logs'] : ['summary', 'logs', 'yaml'];
    const lantern = () => {
      const t = target(), names = { w: 'Workloads', p: 'Pods', s: 'Services' };
      const all = s.list === 'w' ? work.map(w => ({ key: 'w:' + w.name, name: w.name, ns: w.ns, t: wTone(w), info: readyOf(w) + '/' + w.want }))
        : s.list === 'p' ? allPods().filter(p => !s.only || p.state === s.only).map(p => ({ key: 'p:' + p.name, name: p.name, ns: p.ns, t: tone(p.state), info: p.state }))
        : services.map(v => ({ key: 's:' + v.name, name: v.name, ns: v.ns, t: 'info', info: 'Port ' + v.port }));
      const rows = all.filter(r => !s.ns || r.ns === s.ns);
      return head('Lantern', 'Explorer', `<div class="k-tools"><div class="k-seg" role="group" aria-label="Kind">${Object.keys(names).map(k => `<button type="button" data-act="list:${k}" data-k="list:${k}" aria-pressed="${s.list === k}">${names[k]}</button>`).join('')}</div>
        <select data-k="ns" aria-label="Namespace">${['', 'production', 'monitoring', 'kube-system'].map(n => `<option value="${n}"${n === s.ns ? ' selected' : ''}>${n || 'All namespaces'}</option>`).join('')}</select></div>`)
        + `<div class="k-split${t ? ' has' : ''}"><div class="k-list" data-s="list">${s.only && s.list === 'p' ? `<p class="k-filter">Showing only ${s.only} ${btn('list:p', 'Show all', '', 'all')}</p>` : ''}
        <table><thead><tr><th scope="col">Name</th><th scope="col">Namespace</th><th scope="col">${s.list === 'w' ? 'Ready' : s.list === 'p' ? 'Status' : 'Port'}</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="${s.sel === r.key ? 'on' : ''}" data-act="pick:${r.key}"><td><button type="button" data-act="pick:${r.key}" data-k="pick:${r.key}">${r.name}</button></td><td>${r.ns}</td><td>${pill(r.t, r.info)}</td></tr>`).join('') || '<tr><td colspan="3">Nothing here now.</td></tr>'}</tbody></table></div>
        ${t ? lanternSide(t) : ''}</div>`;
    };
    const lanternSide = t => {
      const tabs = tabsFor(t), tab = tabs.includes(s.tab) ? s.tab : 'summary';
      const body = tab === 'logs' ? `<div class="k-logbar"><span class="k-live">Sample lines, streaming</span><button type="button" class="k-b" data-act="errors" data-k="errors" aria-pressed="${s.errors}">Only errors</button></div><div class="k-log" data-log tabindex="0" role="group" aria-label="Logs of ${esc(t.name)}">${logLines(t)}</div>`
        : tab === 'yaml' ? `<pre class="k-yaml" tabindex="0" aria-label="YAML of ${esc(t.name)}">${yaml(t.w).map(esc).join('\n')}</pre>`
        : `<div class="k-in" data-s="side"><h5>Health</h5><p>${why(t)}</p>${t.svc ? `<h5>Address inside the cluster</h5><p><code>${t.svc.name}</code>, port ${t.svc.port}</p>` : `<h5>Image</h5><p><code>${t.w.image}</code></p>`}${t.k === 'p' ? '' : podList(t)}</div>`;
      return `<aside class="k-side wide" aria-label="Details">${sideTop(t)}${t.w.name === 'api' && t.k !== 's' ? `<div class="k-acts pad">${btn('edit', 'Edit YAML of api', 'main')}</div>` : ''}
        <div class="k-tabs" role="group" aria-label="Details to show">${tabs.map(x => `<button type="button" data-act="tab:${x}" data-k="tab:${x}" aria-pressed="${x === tab}">${x === 'yaml' ? 'YAML' : x[0].toUpperCase() + x.slice(1)}</button>`).join('')}</div>${body}</aside>`;
    };

    /* ---------- logs ---------- */
    const crash = () => ['Starting api 1.9.0', `Connecting to the database at ${s.host}:5432`, `ERROR Cannot find a service called ${s.host}`, 'ERROR Stopped with exit code 1'];
    const texts = w => {
      const calm = s.api === 'ok';
      if (w.name === 'api') return s.api === 'bad' ? crash() : s.ready ? [`Connected to ${s.host}:5432`, 'GET /orders 200 12ms', 'POST /payments 201 31ms', 'GET /orders/118 200 9ms'] : ['Starting api 1.9.0'];
      if (w.name === 'web') return calm ? ['GET / 200 8ms', 'GET /checkout 200 42ms', 'GET /cart 200 11ms'] : ['GET / 200 8ms', 'ERROR GET /checkout 502, api did not answer', 'GET /cart 200 11ms'];
      if (w.name === 'payments-db') return ['Checkpoint complete', 'Ready to accept connections on port 5432'];
      return ['Health check passed', 'Nothing to report'];
    };
    const clock = ms => new Date(ms).toTimeString().slice(0, 8);
    const add = (t, at) => { const list = texts(t.w), n = count++, p = t.pods.length; log.push([clock(at), t.pods[Math.floor(n / list.length) % p], list[n % list.length]]); if (log.length > 80) log.shift(); };
    const lineHtml = l => `<div class="${l[2].startsWith('ERROR') ? 'err' : ''}"><time>${l[0]}</time> <span>[${l[1]}]</span> ${esc(l[2])}</div>`;
    const shown = () => log.filter(l => !s.errors || l[2].startsWith('ERROR')).map(lineHtml).join('');
    const logLines = t => {
      const key = [s.sel, s.rev, s.api, s.ready].join();
      if (key !== logFor) { logFor = key; log = []; count = 0; for (let i = 14; i > 0; i--) add(t, Date.now() - i * 1400); }
      return shown();
    };
    setInterval(() => {
      const box = root.querySelector('[data-log]'), r = box && box.getBoundingClientRect();
      if (!box || s.modal || document.hidden || r.bottom < 0 || r.top > innerHeight) return;
      const end = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
      add(target(), Date.now()); box.innerHTML = shown();
      if (end) box.scrollTop = box.scrollHeight;
    }, 1400);

    /* ---------- windows ---------- */
    const where = `<dl class="k-where"><dt>Cluster</dt><dd>kind-local</dd><dt>Namespace</dt><dd>production</dd><dt>Resource</dt><dd>Deployment api</dd></dl>`;
    const modals = {
      lock: () => ['Turn on changes for this cluster?', '<p>Every new cluster starts read-only. After you turn changes on, you still review and confirm each one.</p>', btn('cancel', 'Keep read-only') + btn('unlock', 'Turn on changes', 'main')],
      edit: () => ['Edit api', `<p>Change the database name, then review it.</p><div class="k-yaml k-edit"><span>env:</span><span>  - name: DB_HOST</span><label><span>    value: </span><input data-k="host" data-first type="text" value="${esc(s.draft)}" maxlength="40" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Value of DB_HOST"></label></div><p class="k-hint" role="status">${esc(s.note) || 'Hint: Lantern, Services shows the real name of the database.'}</p>`, btn('cancel', 'Cancel') + btn('review', 'Review the change', 'main')],
      review: () => ['Review the change', `${where}<h5>Lines that change</h5><div class="k-diff"><span>  - name: DB_HOST</span><del>-   value: ${esc(s.host)}</del><ins>+   value: ${esc(s.draft)}</ins></div><p>Nothing has been sent to the cluster yet.</p>`, btn('edit', 'Back') + btn('confirm', 'Apply', 'main')],
      confirm: () => ['Send this change?', `${where}<p>This is the last step. In the app, it is a window from your own system.</p>`, btn('cancel', 'Cancel') + btn('send', 'Send the change', 'main')]
    };

    /* ---------- the story under the window ---------- */
    const step = () => ['edit', 'review', 'confirm'].includes(s.modal) ? 4 : s.view === 'daylight' ? 1 : s.view === 'spectrum' ? 2 : s.view === 'lantern' && s.sel && s.tab === 'logs' ? 3 : 0;
    const story = () => {
      if (s.api === 'rolling') return ['Sent.', 'Kubernetes is starting new api pods. Watch them come up.'];
      if (s.modal === 'lock') return ['Read-only comes first.', 'Nobody changes a new cluster by accident.'];
      if (s.modal === 'confirm') return ['One last look.', 'Check the cluster and the name. Only your click sends the change.'];
      if (s.modal === 'review') return ['See the exact lines first.', 'This is the whole change. If it looks right, press Apply.'];
      if (s.modal === 'edit') return ['Fix the name.', 'The database service is called payments-db.'];
      if (s.api === 'ok') return ['You fixed it.', 'Both api pods are running. You saw the exact line before anything was sent.'];
      if (s.host !== BAD) return ['Still crashing.', `No service is called ${s.host}. Open Lantern, Services to find the right name.`];
      if (s.view === 'lantern' && s.only === 'CrashLoopBackOff' && !s.sel) return ['Both belong to api.', 'Select one to see more, then open its logs.'];
      if (s.view === 'beacon') return ['Beacon already found it.', 'It gives the cause, the evidence and the next step. Open the logs.'];
      return [['Look around.', 'Lantern lists everything in the cluster. Beacon lists what is wrong.'],
        ['Something is down.', 'Two pods keep crashing. Select CrashLoopBackOff to see which ones.'],
        s.sel === 'w:api' ? ['It is api.', 'No pod is ready, so the shop cannot take payments. Open its logs to see why.'] : ['See what is connected.', 'Select the red card to find out what is wrong.'],
        target()?.w.name === 'api' ? ['The logs give the reason.', 'api looks for payment-db, but the service is called payments-db. One letter is missing. Press Edit YAML to fix it.'] : ['Logs from every pod, in one place.', 'Each line starts with its pod name. Open the logs of api to find the error.']][step()];
    };

    /* ---------- draw ---------- */
    const views = { daylight, lantern, beacon, spectrum };
    let lastView = '';
    const draw = () => {
      const had = root.contains(document.activeElement), key = had ? document.activeElement.dataset.k : '';
      const same = lastView === s.view, at = {};
      root.querySelectorAll('[data-s]').forEach(e => { at[e.dataset.s] = [e.scrollLeft, e.scrollTop]; });
      const m = s.modal && modals[s.modal]();
      root.innerHTML = `<div class="k-app"${m ? ' inert' : ''}><div class="k-top"><svg class="k-logo" aria-hidden="true"><use href="#mark"/></svg><span class="k-cluster"><i></i>kind-local</span>
        <div class="k-nav" role="group" aria-label="Views in the demo">${Object.keys(views).map(v => `<button type="button" data-act="view:${v}" data-k="view:${v}" aria-pressed="${s.view === v}">${icon(v)}<span>${v[0].toUpperCase() + v.slice(1)}</span>${v === 'beacon' && s.api === 'bad' ? '<em aria-label="1 problem">1</em>' : ''}</button>`).join('')}</div>
        <button type="button" class="k-lock" data-act="lock" data-k="lock" aria-pressed="${!s.writes}">${icon(s.writes ? 'open' : 'lock')}<span>${s.writes ? 'Changes on' : 'Read-only'}</span></button></div>
        <div class="k-main ${s.view}" data-s="main" tabindex="-1">${views[s.view]()}</div></div>
        ${m ? `<div class="k-veil"><div class="k-modal" role="dialog" aria-modal="true" aria-label="${m[0]}"><h4>${m[0]}</h4>${m[1]}<div class="k-acts right">${m[2]}</div></div></div>` : ''}`;
      if (same) root.querySelectorAll('[data-s]').forEach(e => { if (at[e.dataset.s]) [e.scrollLeft, e.scrollTop] = at[e.dataset.s]; });
      const box = root.querySelector('[data-log]'); if (box) box.scrollTop = box.scrollHeight;
      if (had) {
        const find = k => k && [...root.querySelectorAll('[data-k]')].find(e => e.dataset.k === k && !e.closest('[inert]'));
        const el = m ? root.querySelector('.k-modal [data-first]') || root.querySelector('.k-modal .main') : find(key) || find(opener) || root.querySelector('.k-main');
        el.focus({ preventScroll: true });
      }
      lastView = s.view;
      const [b, text] = story(), full = b + ' ' + text;
      if (tale.textContent !== full) { const strong = document.createElement('b'); strong.textContent = b; tale.replaceChildren(strong, ' ' + text); }
      const now = step();
      steps.querySelectorAll('button:not(.again)').forEach(e => e.setAttribute('aria-pressed', String(+e.dataset.step === now)));
    };

    /* ---------- actions ---------- */
    const stop = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (ms, f) => timers.push(setTimeout(() => { f(); draw(); }, ms));
    const send = () => {
      stop(); Object.assign(s, { host: s.draft, modal: '', api: 'rolling', ready: 0, rev: s.rev + 1, view: 'spectrum', sel: 'w:api' });
      if (s.host === GOOD) { later(1300, () => { s.ready = 1; }); later(2600, () => { s.ready = 2; s.api = 'ok'; }); }
      else later(1800, () => { s.api = 'bad'; });
    };
    const act = a => {
      const i = a.indexOf(':'), verb = i < 0 ? a : a.slice(0, i), arg = i < 0 ? '' : a.slice(i + 1);
      ({
        view: () => Object.assign(s, { view: arg, sel: '', tab: 'summary', only: '' }),
        only: () => Object.assign(s, { view: 'lantern', list: 'p', only: arg, ns: '', sel: '' }),
        list: () => Object.assign(s, { list: arg, only: '', sel: '' }),
        pick: () => { s.sel = s.sel === arg ? '' : arg; },
        pod: () => Object.assign(s, { view: 'lantern', list: 'p', only: '', ns: '', sel: 'p:' + arg, tab: 'logs' }),
        logs: () => Object.assign(s, { view: 'lantern', list: 'w', only: '', ns: '', sel: 'w:' + arg, tab: 'logs' }),
        lantern: () => Object.assign(s, { view: 'lantern', list: arg[0], only: '', ns: '', sel: arg, tab: 'summary' }),
        map: () => { s.sel = s.view === 'spectrum' && s.sel === arg ? '' : arg; s.view = 'spectrum'; },
        tab: () => { s.tab = arg; },
        close: () => { s.sel = ''; },
        errors: () => { s.errors = !s.errors; },
        lock: () => { if (s.writes) s.writes = false; else Object.assign(s, { modal: 'lock', next: '' }); },
        unlock: () => { s.writes = true; s.modal = s.next; s.next = ''; },
        edit: () => {
          if (s.modal !== 'review') s.draft = s.host;
          s.note = ''; if (s.writes) s.modal = 'edit'; else Object.assign(s, { modal: 'lock', next: 'edit' });
        },
        review: () => {
          s.draft = s.draft.trim();
          s.note = !s.draft ? 'Type a name first.' : !/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(s.draft) ? 'Use small letters, numbers and dashes only.' : s.draft === s.host ? 'Nothing has changed yet.' : '';
          if (!s.note) s.modal = 'review';
        },
        confirm: () => { s.modal = 'confirm'; },
        cancel: () => { s.modal = ''; s.next = ''; },
        send
      })[verb]?.();
    };
    root.addEventListener('click', e => {
      const el = e.target.closest('[data-act]'); if (!el || !root.contains(el)) return;
      if (!s.modal) opener = el.dataset.k || '';
      act(el.dataset.act); draw();
    });
    root.addEventListener('change', e => { if (e.target.dataset.k === 'ns') { s.ns = e.target.value; s.sel = ''; draw(); } });
    root.addEventListener('input', e => { if (e.target.dataset.k === 'host') s.draft = e.target.value; });
    root.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (s.modal || s.sel)) { act(s.modal ? 'cancel' : 'close'); draw(); }
      if (e.key === 'Enter' && e.target.dataset.k === 'host') { act('review'); draw(); }
      if (e.key === 'Tab' && s.modal) {
        const f = [...root.querySelectorAll('.k-modal button,.k-modal input')], to = e.shiftKey ? f[0] : f[f.length - 1];
        if (document.activeElement === to) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
      }
    });
    steps.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const n = +b.dataset.step;
      if (!n || (n === 4 && s.api !== 'bad')) { stop(); s = fresh(); opener = ''; }
      Object.assign(s, { modal: '', next: '', note: '', only: '', ns: '' });
      if (n < 2) act('view:daylight');
      if (n === 2) Object.assign(s, { view: 'spectrum', sel: 'w:api' });
      if (n === 3) act('logs:api');
      if (n === 4) { act('logs:api'); Object.assign(s, { writes: true, draft: GOOD, modal: 'review' }); }
      draw();
      if (n === 4) root.querySelector('.k-modal .main').focus({ preventScroll: true });
    });

    steps.hidden = false; root.classList.add('live'); draw();
  }
}
