/*
  Lumi, the KubeLumen character. Live 3D, no libraries, no model files.

  In HTML:   <canvas data-lumi="idle" data-still="assets/lumi/idle.png"></canvas>
  In code:   const lumi = Lumi.mount(canvas, { mood: 'idle' });
             lumi.mood('think');      idle, happy, hello, think, found, sleep, shine, glad, spot, mad, logo, peek
             lumi.play('happy', 1500) a mood for a moment, then back
             lumi.poke();             hop and wink into the logo; five quick pokes make Lumi mad for a moment
             lumi.look(yaw, pitch);   point the face; lumi.look(yaw, pitch, .2) also follows the pointer a little;
                                      lumi.look(null) follows it fully again
             lumi.hold(true);         stop moving; lumi.hold(false) goes on
             lumi.destroy();
  Options:   { mood, head: true } shows only the head, for small avatars. { ground: true } adds a shadow.
             In HTML: data-head, data-ground.
  A picture: Lumi.still('hello', 512) gives a canvas with a transparent background.
*/
window.Lumi = (() => {
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform mat3 uRot; uniform vec3 uOff; uniform float uSq;
uniform vec2 uGaze; uniform vec4 uEye; uniform vec4 uFace; uniform vec4 uMood;
uniform vec3 uHL, uHR; uniform vec4 uDots; uniform float uAlert, uLine, uGround;
#define HAPPY uEye.z
#define SLEEP uEye.w
#define LOGO uFace.x
#define GRIN uFace.y
#define BLUSH uFace.z
#define SHINE uFace.w
#define GLOW uMood.x
#define DIM uMood.y
#define OH uMood.z
#define MAD uMood.w

float hexagon(vec2 p, float r){
  const vec3 k = vec3(-.8660254, .5, .5773503);
  p = abs(p); p -= 2. * min(dot(k.xy, p), 0.) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
float oval(vec2 p, vec2 r){ float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / max(b, 1e-3); }
float arc(vec2 p, vec2 sc, float ra, float rb){
  p.x = abs(p.x);
  return (sc.y * p.x > sc.x * p.y ? length(p - sc * ra) : abs(length(p) - ra)) - rb;
}
float beamShape(vec2 p, float r1, float r2, float he){
  vec2 k1 = vec2(r2, he), k2 = vec2(r2 - r1, 2. * he);
  p.x = abs(p.x);
  vec2 ca = vec2(p.x - min(p.x, p.y < 0. ? r1 : r2), abs(p.y) - he);
  vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / dot(k2, k2), 0., 1.);
  return (cb.x < 0. && ca.y < 0. ? -1. : 1.) * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
float stick(vec3 p, vec3 a, vec3 b, float r){ vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
float blend(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }

vec2 eyeAt(float s){ return vec2(s * .3, .07) + uGaze * vec2(.075, .06); }
float eye(vec2 q, float s){
  vec2 c = q - eyeAt(s);
  float open = s < 0. ? uEye.x : uEye.y;
  float e = oval(c, vec2(.14, max(.2 * open, .02)));
  e = mix(e, arc(c + vec2(0., .07), vec2(.867, .498), .13, .036), HAPPY);
  e = mix(e, arc(vec2(c.x, .06 - c.y), vec2(.841, .54), .13, .026), SLEEP);
  e = mix(e, max(e, (c.y - .055 - .62 * s * c.x) * .85), MAD);      // angry eyelids
  float l = s < 0. ? length(q - vec2(-.404, 0.)) - .228 : beamShape(vec2(q.y, q.x - .237), .115, .365, .272) - .035;
  return mix(e, l, LOGO);
}
float mouth(vec2 q){
  vec2 c = q - vec2(0., -.17) - uGaze * vec2(.07, .05);
  float m = arc(vec2(c.x, -c.y - .02), vec2(.783, .622), .105, .021);
  vec2 g = c + vec2(0., .02);
  float grin = max(length(g) - .15, g.y - .02) - .012;
  m = mix(m, grin, GRIN);
  m = mix(m, oval(c + vec2(0., .06), vec2(.055, .07)), OH);
  m = mix(m, arc(c + vec2(0., .13), vec2(.783, .622), .1, .024), MAD);
  return m + LOGO * .3;
}
float brow(vec2 q){
  vec2 p = vec2(abs(q.x - uGaze.x * .075), q.y - uGaze.y * .06) - vec2(.15, .2), b = vec2(.3, .185);
  return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)) - .034 + (1. - MAD) * .3;
}
vec3 toBody(vec3 p){
  p = uRot * (p - uOff);
  p.y = (p.y + 1.) / uSq - 1.; p.xz *= sqrt(uSq);
  return p;
}
// x: distance, y: part (0 body, 1 arms and legs, 2 thinking dots)
vec2 map(vec3 w){
  vec3 p = toBody(w);
  float edge = hexagon(p.yx, .626) - .24;
  float thick = .45 - .16 * dot(p.xy, p.xy);
  vec2 v = vec2(edge + .23, abs(p.z) - thick + .23);
  float body = length(max(v, 0.)) + min(max(v.x, v.y), 0.) - .23;
  if (body < .08) {
    if (p.z > .08) body += .022 * smoothstep(.02, -.03, min(eye(p.xy, -1.), eye(p.xy, 1.)));
    body += .014 * (1. - smoothstep(0., .028, abs(p.z - .03)));
  }
  float limb = blend(stick(p, vec3(-.76, -.24, .1), uHL, .075), length(p - uHL) - .165, .1);
  limb = min(limb, blend(stick(p, vec3(.76, -.24, .1), uHR, .075), length(p - uHR) - .165, .1));
  vec3 f = vec3(abs(p.x) - .33, p.y + 1.04, p.z - .07);
  vec3 r = vec3(.2, .125, .26);
  float k0 = length(f / r), k1 = length(f / (r * r));
  limb = min(limb, blend(stick(f, vec3(0., .4, -.07), vec3(0., .02, -.05), .085), k0 * (k0 - 1.) / max(k1, 1e-3), .08));
  limb += uDots.y * 9.;                       // head only
  vec2 res = body < limb ? vec2(body, 0.) : vec2(limb, 1.);
  if (uDots.w > .01) {
    vec3 a = w - uOff;
    for (int i = 0; i < 3; i++) {
      float t = uDots.x + float(i) * 2.0944;
      float d = length(a - vec3(cos(t) * .52, 1.24 + .05 * sin(t * 2.), sin(t) * .34)) - .085 * uDots.w;
      if (d < res.x) res = vec2(d, 2.);
    }
  }
  if (uDots.z > .01) {                        // steam
    vec3 a = w - uOff; a.x = abs(a.x);
    for (int i = 0; i < 3; i++) {
      float f = fract(uDots.x * .42 + float(i) / 3.);
      float d = length(a - vec3(.6 + .42 * f, .66 + .6 * f, 0.)) - .15 * uDots.z * sin(3.1416 * sqrt(f));
      if (d < res.x) res = vec2(d, 3.);
    }
  }
  return res;
}
vec3 normalAt(vec3 p){
  vec2 e = vec2(1., -1.) * .0022;
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}
vec3 paint(vec3 p, vec3 rd, float part, float px){
  vec3 n = normalAt(p), q = toBody(p);
  vec3 L = normalize(vec3(-.5, .8, .7));
  float ao = 1.;
  for (int i = 1; i < 4; i++) { float h = float(i) * .07; ao -= (h - map(p + n * h).x) * 1.1; }
  ao = clamp(ao, .25, 1.);
  float wrap = dot(n, L) * .5 + .5, light = smoothstep(.1, 1.02, wrap) * mix(.42, 1., ao);
  float rim = pow(1. - clamp(dot(n, -rd), 0., 1.), 3.);
  vec3 ref = reflect(rd, n);
  float soft = smoothstep(.86, .97, dot(ref, L));

  vec3 blueDark = vec3(.045, .13, .47), blueLight = vec3(.19, .42, .97);
  vec3 blue = mix(blueDark, blueLight, light) + soft * .55 + rim * vec3(.25, .4, .7);
  if (part > 2.5) return mix(vec3(.72, .78, .92), vec3(1.), light);
  if (part > 1.5) return mix(vec3(.13, .33, .9), vec3(.5, .68, 1.), light) + soft * .5;
  if (part > .5) return blue;

  float lit = mix(light, 1., GLOW * .3);
  vec3 white = mix(vec3(.47, .57, .88), vec3(.985, .99, 1.), lit) + soft * .12 + rim * vec3(.1, .16, .3);
  white *= mix(vec3(1.), vec3(.6, .7, .93), DIM);
  white *= mix(vec3(1.), mix(vec3(1., .8, .78), vec3(1., .5, .46), smoothstep(-.7, .9, q.y)), MAD);
  float seam = px / max(dot(n, -rd), .12);
  vec3 col = mix(blue, white, smoothstep(-seam, seam, q.z - .03));
  if (q.z > .08) {
    vec2 f = q.xy;
    // cheeks
    vec2 b = vec2(abs(f.x - uGaze.x * .05) - .51, f.y + .13 - uGaze.y * .04);
    col = mix(col, vec3(1., .56, .54), smoothstep(.15, .02, length(b * vec2(.85, 1.2))) * BLUSH * .62 * (1. - LOGO));
    // mouth
    float m = mouth(f), mk = smoothstep(px, -px, m);
    vec2 t = f - vec2(0., -.33) - uGaze * vec2(.07, .05);
    vec3 inside = mix(vec3(.06, .1, .24), vec3(1., .5, .48), smoothstep(px * 1.5, -px * 1.5, length(t * vec2(.8, 1.)) - .085) * GRIN);
    col = mix(col, inside, mk);
    col = mix(col, vec3(.05, .08, .2), smoothstep(px, -px, brow(f)));
    // eyes: dark glass with light inside
    float s = f.x < uGaze.x * .075 * (1. - LOGO) - .24 * LOGO * .5 ? -1. : 1.;
    float e = eye(f, s), ek = smoothstep(px, -px, e);
    vec2 c = f - mix(eyeAt(s), vec2(s < 0. ? -.404 : .237, 0.), LOGO);
    float plain = (1. - HAPPY) * (1. - SLEEP) * (1. - LOGO) * smoothstep(.35, .8, s < 0. ? uEye.x : uEye.y);
    vec3 glass = mix(vec3(.035, .07, .17), vec3(.06, .12, .27), smoothstep(.2, -.2, c.y));
    float iris = smoothstep(.02, -.09, length((c - uGaze * vec2(.03, .035)) * vec2(1.25, .95)) - .13) ;
    float low = smoothstep(.07, -.15, c.y - uGaze.y * .05);
    glass += vec3(.16, .4, 1.) * iris * mix(low * .95, .35 + low, SHINE) * plain;
    glass += vec3(.35, .55, .9) * smoothstep(.03, -.03, length(c - vec2(.0, -.115) - uGaze * .02) - .055) * .55 * plain;
    float hi = smoothstep(px * 1.5, -px * 1.5, length((c - vec2(-.045, .08) - uGaze * vec2(.02, .02)) * vec2(1., .9)) - .043);
    float lo = smoothstep(px * 1.5, -px * 1.5, length(c - vec2(.055, -.035) - uGaze * vec2(.02, .02)) - .019);
    glass = mix(glass, vec3(1.), max(hi, lo * .85) * plain);
    glass += rim * .15 + soft * .1 * LOGO;
    col = mix(col, glass, ek);
  }
  return col;
}
void main(){
  float view = mix(1.55, 1.12, uDots.y);
  vec2 uv = (gl_FragCoord.xy * 2. - uRes) / uRes.y * view;
  float px = 2. * view / uRes.y;
  vec3 ro = vec3(0., 0., 7.), rd = normalize(vec3(uv, -7.));
  float t = 5.1, near = 1e3, best = 0., close = 1e3; vec2 h;
  bool empty = length(uv - vec2(0., uOff.y * .5)) > 1.5 && uDots.w + uDots.z < .01;   // nothing to see in the corners
  for (int i = 0; i < 50; i++) {
    if (empty) break;
    h = map(ro + rd * t);
    close = min(close, h.x);
    if (h.x < near) { near = h.x; best = t; }
    if (h.x < px * .12 || t > 9.) break;
    t += h.x * .86;
  }
  float cover = clamp(1. - (near - px * .12) / px, 0., 1.);
  vec3 tone = mix(vec3(.576, .706, 1.), vec3(1., .52, .48), uAlert);
  float halo = exp(-max(close, 0.) * 4.6) * GLOW * .5 * smoothstep(view, view * .61, length(uv));
  halo = max(0., halo + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.);
  float gt = (-1.19 - ro.y) / min(rd.y, -1e-3);
  vec3 g = ro + rd * gt - vec3(uOff.x, 0., 0.);
  float shade = uGround * .34 * exp(-(g.x * g.x * 2.2 + g.z * g.z * 2.6)) / (1. + 3. * max(uOff.y, 0.)) * step(uv.y, -.9);
  vec4 under = vec4(tone * halo, halo) + vec4(vec3(.05, .1, .26) * shade, shade) * (1. - halo);
  vec4 o = under;
  if (cover > 0.) {
    vec3 p = ro + rd * best;
    float part = map(p).y;
    vec3 b = toBody(p);
    if (uv.y < uLine && (part < .5 || min(length(b - uHL), length(b - uHR)) > .21)) cover = 0.;
    else o = vec4(clamp(paint(p, rd, part, px * 1.1), 0., 1.) * cover, cover) + under * (1. - cover);
  }
  if (uv.y < uLine && cover <= 0.) o = vec4(0.);
  gl_FragColor = o;
}`;

  /* Moods: each one lists only what differs from the resting face */
  const REST = { open: 1, happy: 0, sleep: 0, logo: 0, grin: 0, oh: 0, blush: .4, shine: 0, glow: .16, dim: 0, dots: 0, alert: 0, mad: 0, steam: 0, yaw: 0, pitch: 0, roll: 0, gx: 0, gy: 0, follow: 1, y: 0,
    lx: -1, ly: -.52, lz: .14, rx: 1, ry: -.52, rz: .14 };
  const MOODS = {
    idle: {},
    happy: { happy: 1, grin: 1, blush: 1, glow: .8, lx: -1.12, ly: -.02, rx: 1.12, ry: -.02 },
    hello: { grin: .9, blush: .8, glow: .6, roll: -.07, rx: 1.13, ry: .42, rz: .2 },
    think: { gx: .75, gy: .95, follow: .15, yaw: .16, roll: -.1, glow: .55, dots: 1, blush: .2, rx: .46, ry: -.44, rz: .66 },
    found: { open: 1.16, oh: 1, glow: .95, alert: 1, rx: 1.13, ry: .5, rz: .25, blush: .15 },
    sleep: { sleep: 1, oh: .8, dim: 1, glow: .05, roll: .13, pitch: -.16, follow: 0, blush: .5 },
    shine: { shine: 1, glow: .9, blush: .3 },
    glad: { shine: 1, glow: 1, grin: 1, blush: 1 },
    mad: { mad: 1, steam: 1, alert: 1, glow: .95, blush: 0, follow: 0, pitch: -.08, lx: -1.04, ly: -.56, lz: .34, rx: 1.04, ry: -.56, rz: .34 },
    spot: { shine: 1, glow: 1, oh: 1, rx: 1.1, ry: .4, rz: .3 },
    logo: { logo: 1, blush: 0, glow: .7, follow: 0 },
    peek: { y: -.46, lx: -.6, ly: 0, lz: .5, rx: .6, ry: 0, rz: .5, glow: .2, follow: .7 }
  };
  const SNAPPY = { mad: 80, open: 60, logo: 90, happy: 80, sleep: 160, shine: 160 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const all = new Set();
  let engine, frame = 0, last = 0, quality = 1;
  const pace = { frames: 0, total: 0, before: 0, settled: false };
  const pointer = { x: 0, y: 0, at: -1e9 };

  /* One graphics context draws every Lumi on the page */
  function start() {
    if (engine) return engine;
    engine = { ready: false, dead: false };
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) { engine.dead = true; return engine; }
    const build = () => {
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const prog = gl.createProgram(), v = make(gl.VERTEX_SHADER, VERT), f = make(gl.FRAGMENT_SHADER, FRAG);
      gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
      const par = gl.getExtension('KHR_parallel_shader_compile');
      const done = () => {
        if (gl.isContextLost()) return;
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          console.error('Lumi could not start: ' + (gl.getShaderInfoLog(f) || gl.getProgramInfoLog(prog)));
          engine.dead = true; all.forEach(l => l.fallback()); return;
        }
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        const u = {}; for (const n of ['uRes', 'uRot', 'uOff', 'uSq', 'uGaze', 'uEye', 'uFace', 'uMood', 'uHL', 'uHR', 'uDots', 'uAlert', 'uLine', 'uGround']) u[n] = gl.getUniformLocation(prog, n);
        Object.assign(engine, { gl, canvas, u, ready: true });
        waiting.splice(0).forEach(fn => fn()); all.forEach(l => l.refresh()); wake();
      };
      const poll = () => par && !gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR) ? setTimeout(poll, 30) : done();
      poll();
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); engine.ready = false; });
    canvas.addEventListener('webglcontextrestored', build);
    build();
    return engine;
  }
  const waiting = [];

  function paint(target, w, h, v) {
    const { gl, canvas, u } = engine;
    if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cx = Math.cos(-v.pitch), sx = Math.sin(-v.pitch), cz = Math.cos(v.roll), sz = Math.sin(v.roll);
    gl.uniform2f(u.uRes, w, h);
    gl.uniformMatrix3fv(u.uRot, false, [
      cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
      cx * sz, cx * cz, -sx,
      -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx]);
    gl.uniform3f(u.uOff, 0, v.y, 0); gl.uniform1f(u.uSq, v.sq);
    gl.uniform2f(u.uGaze, v.gx, v.gy);
    gl.uniform4f(u.uEye, v.openL, v.openR, v.happy, v.sleep);
    gl.uniform4f(u.uFace, v.logo, v.grin, v.blush, v.shine);
    gl.uniform4f(u.uMood, v.glow, v.dim, v.oh, v.mad);
    gl.uniform3f(u.uHL, v.lx, v.ly, v.lz); gl.uniform3f(u.uHR, v.rx, v.ry, v.rz);
    gl.uniform4f(u.uDots, v.spin, v.head, v.head ? 0 : v.steam, v.head ? 0 : v.dots); gl.uniform1f(u.uAlert, v.alert);
    gl.uniform1f(u.uLine, v.line); gl.uniform1f(u.uGround, v.ground);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    target.clearRect(0, 0, w, h);
    target.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
  }

  function mount(canvas, opt = {}) {
    if (canvas.lumi) return canvas.lumi;
    const ctx = canvas.getContext('2d');
    const line = opt.line ?? -9, ground = opt.ground ? 1 : 0, head = opt.head ? 1 : 0;
    let base = MOODS[opt.mood] ? opt.mood : 'idle', now = base, until = 0, hover = false, seen = false, fixed = null, alive = true, held = false;
    const s = { ...REST, ...MOODS[base] };                                   // eased values
    const spring = { yaw: [0, 0], pitch: [0, 0], roll: [0, 0], sq: [1, 0], hop: [0, 0] };  // [place, speed]
    let blinkAt = 1.5 + Math.random() * 2, glance = { x: 0, y: 0, next: 0 }, time = Math.random() * 9, jumpIn = 0, spin = 0, pokes = [], shown = null;

    const goal = () => ({ ...REST, ...MOODS[base === 'peek' ? 'peek' : now], ...(base === 'peek' && now !== 'peek' ? { ...pick(MOODS[now], ['happy', 'grin', 'blush', 'logo', 'oh', 'open', 'glow', 'mad', 'alert', 'pitch']), y: -.2 } : {}) });
    const pick = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
    const pull = (k, to, stiff, damp, dt) => { const a = spring[k]; a[1] += ((to - a[0]) * stiff - a[1] * damp) * dt; a[0] += a[1] * dt; };

    function lookAt() {
      if (!fixed) return wander();
      const w = fixed.free ? wander() : { x: 0, y: 0 };
      return { x: fixed.x + w.x * fixed.free, y: fixed.y + w.y * fixed.free };
    }
    function wander() {
      const t = performance.now();
      if (t - pointer.at < 5000) {
        const r = canvas.getBoundingClientRect(), reach = Math.max(260, innerWidth * .32);
        return { x: Math.tanh((pointer.x - r.left - r.width / 2) / reach), y: Math.tanh((r.top + r.height * .5 - pointer.y) / reach) };
      }
      if (time > glance.next) { glance = { x: Math.random() < .4 ? 0 : Math.random() * 1.3 - .65, y: Math.random() * .7 - .3, next: time + 1.6 + Math.random() * 2.6 }; }
      return glance;
    }
    const smile = () => base === 'shine' ? 'glad' : 'happy';
    // Pages can listen for "lumi" events: detail is "mad" or "calm"
    const tell = what => canvas.dispatchEvent(new CustomEvent('lumi', { detail: what }));
    function back() { const was = now; until = 0; now = hover && was !== 'mad' && !calm.matches ? smile() : base; if (was === 'mad') tell('calm'); }
    function step(dt) {
      time += dt;
      if (until && performance.now() > until) back();
      const g = goal(), look = lookAt();
      for (const k in g) if (k !== 'follow') s[k] += (g[k] - s[k]) * (1 - Math.exp(-dt * 1000 / (SNAPPY[k] || 120)));
      s.follow = g.follow;
      const f = fixed ? (g.follow ? 1 : 0) : g.follow;
      for (let left = dt; left > 0; left -= .012) {
        const d = Math.min(left, .012);
        pull('yaw', g.yaw + look.x * (fixed ? 1 : .62) * f, 70, 12, d); pull('pitch', g.pitch + look.y * (fixed ? 1 : .42) * f, 70, 12, d);
        pull('roll', g.roll + (fixed ? 0 : -look.x * .06 * f), 50, 9, d); pull('sq', 1, 320, 15, d);
        const hop = spring.hop;
        if (jumpIn > 0) { jumpIn -= d; if (jumpIn <= 0) { hop[1] = 3; spring.sq[1] += 3.2; } }
        if (hop[0] > 0 || hop[1] > 0) { hop[1] -= 15 * d; hop[0] += hop[1] * d; if (hop[0] <= 0) { hop[0] = 0; hop[1] = 0; spring.sq[1] -= 3.4; } }
      }
      const eyes = fixed ? { x: look.x * .8, y: look.y * 1.2 } : look, ex = g.gx + eyes.x * f, ey = g.gy + eyes.y * f, k = 1 - Math.exp(-dt * 1000 / 70);
      s.ex = (s.ex || 0) + (ex - (s.ex || 0)) * k; s.ey = (s.ey || 0) + (ey - (s.ey || 0)) * k;
      spin += dt * 2.6;
    }
    function values() {
      let lid = 1;
      if (!calm.matches) { const b = time - blinkAt; if (b > 0) { lid = clamp(Math.abs(b - .075) / .075, .06, 1); if (b > .15) { blinkAt = time + (Math.random() < .18 ? .12 : 2.2 + Math.random() * 3.4); lid = 1; } } }
      const live = calm.matches ? 0 : 1, breath = Math.sin(time * (now === 'sleep' ? 1.3 : 2.1)) * live, wave = now === 'hello' ? Math.sin(time * 9) * .13 * live : 0;
      const rage = now === 'mad' ? Math.sin(time * 41) * .03 * live : 0;
      const pulse = now === 'think' ? Math.sin(time * 3.4) * .2 * live : 0;
      return { ...s, yaw: spring.yaw[0], pitch: spring.pitch[0], roll: spring.roll[0] + (now === 'sleep' ? breath * .02 : 0) + rage, sq: clamp(spring.sq[0] + breath * .008, .72, 1.25),
        y: s.y + spring.hop[0] + breath * (ground ? 0 : .022), gx: clamp(s.ex || 0, -1, 1), gy: clamp(s.ey || 0, -1, 1), openL: s.open * lid, openR: s.open * lid,
        ly: s.ly + (base === 'peek' ? line + .05 - s.y - spring.hop[0] : breath * .025), ry: s.ry + (base === 'peek' ? line + .05 - s.y - spring.hop[0] : -breath * .025) + Math.abs(wave) * .3, rx: s.rx + wave,
        glow: clamp(s.glow + pulse, 0, 1), spin, line, ground, head };
    }
    function draw() {
      if (!engine.ready) return;
      const w = Math.round(Math.min(canvas.clientWidth * clamp(devicePixelRatio || 1, 1.6, 2) * quality, 720)); if (!w) return;
      const h = Math.round(w * canvas.clientHeight / canvas.clientWidth);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      shown = values(); paint(ctx, w, h, shown);
      if (opt.onframe) opt.onframe(self);
      canvas.classList.add('ready');
    }
    // With reduced motion there is no animation: each change is drawn once, already finished
    const settle = () => { const g = goal(), l = fixed || { x: 0, y: 0 }; Object.assign(s, g, { ex: g.gx, ey: g.gy }); spring.yaw = [g.yaw + l.x, 0]; spring.pitch = [g.pitch + l.y, 0]; spring.roll = [g.roll, 0]; };
    const refresh = () => { if (calm.matches) { settle(); draw(); } else wake(); };
    const self = {
      canvas, step, draw, refresh, seen: () => alive && seen && !held && !document.hidden, get dead() { return engine.dead; },
      hold(on) { held = on; if (!on) refresh(); return self; },
      mood(name) { if (MOODS[name]) { base = now = name; until = 0; if (!calm.matches && name !== 'sleep' && spring.hop[0] === 0) spring.sq[1] -= 1.6; refresh(); } return self; },
      play(name, ms = 1500) { if (MOODS[name]) { now = name; until = performance.now() + ms; if (calm.matches) setTimeout(() => { if (alive && now === name) { back(); refresh(); } }, ms); refresh(); } return self; },
      poke() {
        // Five quick pokes are too many
        const t = performance.now(); pokes = pokes.filter(x => t - x < 4000); pokes.push(t);
        if (now === 'mad') { if (!calm.matches) spring.sq[1] -= 2.5; return self; }
        if (pokes.length > 4) { pokes = []; self.play('mad', 3800); if (!calm.matches) spring.sq[1] -= 5; tell('mad'); return self; }
        if (!calm.matches && spring.hop[0] === 0 && jumpIn <= 0) { spring.sq[1] -= 4; jumpIn = .09; } return self.play('logo', 1500);
      },
      look(yaw, pitch = 0, free = 0) { fixed = yaw === null ? null : { x: yaw, y: pitch, free }; return self; },
      // Where light leaves the face, in pixels on the screen. In the logo wink it leaves the beam instead of the eyes
      eyes() {
        const v = shown; if (!v) return null;
        const r = canvas.getBoundingClientRect(), unit = r.height / (head ? 2.24 : 3.1), mix = (a, b) => a + (b - a) * v.logo;
        const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cx = Math.cos(-v.pitch), sx = Math.sin(-v.pitch), cz = Math.cos(v.roll), sz = Math.sin(v.roll);
        const at = side => {
          const x = mix(side * .3 + v.gx * .075, .52), y = mix(.07 + v.gy * .06, 0), z = .4;
          const wx = (cy * cz + sy * sx * sz) * x + (sy * sx * cz - cy * sz) * y + sy * cx * z;
          const wy = cx * sz * x + cx * cz * y - sx * z, wz = (cy * sx * sz - sy * cz) * x + (sy * sz + cy * sx * cz) * y + cy * cx * z;
          const near = 7 / (7 - wz);
          return { x: r.left + r.width / 2 + wx * near * unit, y: r.top + r.height / 2 - (((wy + 1) * v.sq - 1) + v.y) * near * unit };
        };
        return { left: at(-1), right: at(1), size: mix(.15, .36) * unit, unit, logo: v.logo, mad: v.mad, open: Math.min(1, v.openL) };
      },
      fallback() { if (!canvas.dataset.still || !canvas.isConnected) return; const i = new Image(); i.src = canvas.dataset.still; i.alt = canvas.getAttribute('aria-label') || ''; i.className = canvas.className + ' ready'; canvas.replaceWith(i); },
      destroy() { alive = false; all.delete(self); watcher.disconnect(); canvas.removeEventListener('pointerenter', enter); canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('click', self.poke); delete canvas.lumi; }
    };
    const enter = e => { if (e.pointerType === 'touch') return; hover = true; if (!until && (base === 'idle' || base === 'peek' || base === 'hello' || base === 'shine')) { now = smile(); refresh(); } };
    const leave = () => { hover = false; if (!until) { now = base; refresh(); } };
    canvas.addEventListener('pointerenter', enter); canvas.addEventListener('pointerleave', leave); canvas.addEventListener('click', self.poke);
    const watcher = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) refresh(); }); watcher.observe(canvas);
    canvas.lumi = self; all.add(self);
    if (start().dead) setTimeout(self.fallback);
    return self;
  }

  function loop(t) {
    frame = 0;
    const gap = t - last, dt = clamp(gap / 1000, 0, .1); last = t;
    let any = false;
    for (const l of all) if (l.seen()) { any = true; l.step(dt); l.draw(); }
    // On a slow computer, draw fewer pixels instead of fewer frames
    if (!pace.settled && gap < 200) {
      pace.total += gap;
      if (++pace.frames === 45) {
        const mean = pace.total / 45;
        if (pace.before && mean > pace.before * .88) { quality = Math.min(1, quality + .2); pace.settled = true; }   // it did not help: the screen itself is slow
        else if (mean > 24 && quality > .6) { pace.before = mean; quality -= .2; }
        else if (mean <= 24) pace.settled = true;
        pace.frames = pace.total = 0;
      }
    }
    if (any) frame = requestAnimationFrame(loop);
  }
  function wake() { if (!frame && engine && engine.ready && !calm.matches) { last = performance.now(); frame = requestAnimationFrame(loop); } }
  addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  /* A finished picture of one mood, for icons, avatars and documents */
  function still(mood, size = 512, opt = {}) {
    return new Promise((ok, no) => {
      const run = () => {
        const c = document.createElement('canvas'); c.width = c.height = size;
        const m = { ...REST, ...MOODS[mood] };
        paint(c.getContext('2d'), size, size, { ...m, yaw: opt.yaw ?? m.yaw, pitch: opt.pitch ?? m.pitch, sq: 1, openL: m.open, openR: m.open, spin: .5, line: opt.line ?? -9, ground: opt.ground ? 1 : 0, head: opt.head ? 1 : 0, gx: opt.gx ?? m.gx, gy: opt.gy ?? m.gy });
        ok(c);
      };
      if (start().dead) no(new Error('3D is not available')); else if (engine.ready) run(); else waiting.push(run);
    });
  }

  const auto = () => document.querySelectorAll('canvas[data-lumi]').forEach(c => mount(c, { mood: c.dataset.lumi, ground: 'ground' in c.dataset, head: 'head' in c.dataset, line: c.dataset.lumi === 'peek' ? -.62 : undefined }));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
  return { mount, still, moods: Object.keys(MOODS) };
})();
