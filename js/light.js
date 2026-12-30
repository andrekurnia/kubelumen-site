/* The closing section: light leaves Lumi's eyes in two 3D cones and lands on the wall as one pool, where the text is. */
{
  const canvas = document.getElementById('light'), face = document.getElementById('keeper');
  const section = canvas && canvas.closest('.end'), words = section && section.querySelector('.in > div');
  const gl = canvas && window.Lumi && canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
precision highp float;
uniform float uScale, uH, uTime, uSize, uUnit, uPower, uLogo, uMad;
uniform vec2 uA, uB, uC, uR;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(float x){ float i = floor(x), f = fract(x); return mix(hash(vec2(i, 7.)), hash(vec2(i + 1., 7.)), f * f * (3. - 2. * f)); }
// How much lit air the eye looks through: the cone from a small lens to the ellipse on the wall, solved exactly
float cone(vec2 P, vec2 E, float seed){
  float s0 = uSize / uR.y, k = 1. - s0;
  vec2 q = (P - E) / uR, D = (uC - E) / uR;
  float a = max(dot(D, D) - k * k, .02), b = dot(q, D) + s0 * k, c = dot(q, q) - s0 * s0, d = b * b - a * c;
  if (d <= 0.) return 0.;
  d = sqrt(d);
  float t1 = max((b - d) / a, 0.), t2 = min((b + d) / a, 1.);
  if (t2 <= t1) return 0.;
  float t = (t1 + t2) * .5, s = s0 + k * t;
  float air = log((s0 + k * t2) / (s0 + k * t1)) / k;
  float side = (q.x * D.y - q.y * D.x) / (length(D) * s);
  float streak = .78 + .3 * noise(side * 5. + seed + uTime * .16) + .14 * noise(side * 17. - seed - uTime * .23);
  // Faint in front of the face, full once it has left it, so the eyes stay visible
  float out_ = mix(smoothstep(.25, 1.15, length(P - E) / uUnit) * .9 + .1, 1., uLogo);
  return pow(air, 1.2) * mix(1.7, .75, sqrt(t)) * streak * out_;
}
void main(){
  vec2 P = vec2(gl_FragCoord.x, uH - gl_FragCoord.y) / uScale;
  float air = (cone(P, uA, 1.) + cone(P, uB, 9.)) * uPower * mix(1., .6, uLogo);
  float beam = 1. - exp(-air * 1.15);
  vec3 light = mix(vec3(.5, .69, 1.), vec3(1.), smoothstep(.25, 1., beam)) * beam;

  // The pool on the wall
  float d = length((P - uC) / uR);
  float pool = 1. - smoothstep(.95, 1.09, d);
  vec3 wall = mix(vec3(1.), vec3(.875, .92, 1.), smoothstep(.1, 1., d));
  vec3 spot = wall * pool;
  float edge = exp(-pow((d - 1.075) / .035, 2.));
  spot += vec3(1., .62, .52) * edge * .2 * (1. - beam) + vec3(.45, .64, 1.) * exp(-max(d - 1., 0.) * 4.5) * .3 * (1. - pool);
  float spotA = clamp(max(pool, max(spot.r, max(spot.g, spot.b))), 0., 1.);

  vec3 col = light + spot - light * spot;
  float A = beam + spotA - beam * spotA;

  // Dust in the beam
  vec2 g = (P - vec2(uTime * 8., -uTime * 3.)) / 38., cell = floor(g);
  float h = hash(cell), m = length(fract(g) - .2 - .6 * vec2(h, hash(cell + 31.))) * 38.;
  float dust = smoothstep(2.1, .3, m) * step(.45, h) * beam * (1. - pool) * (.5 + .5 * sin(uTime * 1.4 + h * 40.));
  col += dust * .55; A += dust * .55;

  // The lenses: a bright core that keeps the dark rim of each eye visible
  float e = min(length((P - uA) * vec2(1.25, .92)), length((P - uB) * vec2(1.25, .92))) / uSize;
  float core = exp(-e * e * 3.2) * .95 * uPower * (1. - uLogo), flare = exp(-e * 1.3) * .22 * uPower * (1. - uLogo);
  col = col * (1. - core) + vec3(1.) * core + vec3(.55, .72, 1.) * flare * (1. - core);
  A = A * (1. - core) + core + flare * (1. - core);

  col *= mix(vec3(1.), vec3(1., .68, .64), uMad);
  float grain = (hash(gl_FragCoord.xy) - .5) / 200.;
  A = clamp(A, 0., 1.);
  gl_FragColor = vec4(clamp(col + grain * step(.01, A), 0., A), A);
}`;
  if (face && window.Lumi && !gl) Lumi.mount(face, { mood: 'idle' });
  if (gl && face && words) {
    let u = null, w = 0, h = 0;
    const build = () => {
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const prog = gl.createProgram(), f = make(gl.FRAGMENT_SHADER, FRAG);
      gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, f); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error('The light could not start: ' + gl.getShaderInfoLog(f)); return; }
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      u = {}; for (const n of ['uScale', 'uH', 'uTime', 'uSize', 'uUnit', 'uPower', 'uLogo', 'uMad', 'uA', 'uB', 'uC', 'uR']) u[n] = gl.getUniformLocation(prog, n);
      w = 0;
    };
    // Lumi calls this after each of its own frames, so the light never lags behind the eyes
    const draw = lumi => {
      if (!u) return;
      const box = canvas.getBoundingClientRect(), text = words.getBoundingClientRect(), body = lumi.canvas.getBoundingClientRect();
      const cx = text.left + text.width / 2, cy = text.top + text.height / 2;
      const dx = cx - (body.left + body.width / 2), dy = cy - (body.top + body.height / 2), far = Math.hypot(dx, dy) || 1;
      lumi.look(dx / far * 0.5, -dy / far * 0.38, 0.22);
      const eyes = lumi.eyes(); if (!eyes) return;
      const scale = Math.min(Math.min(devicePixelRatio || 1, 1.5) * 0.8, 1500 / box.width);
      const nw = Math.round(box.width * scale), nh = Math.round(box.height * scale); if (!nw || !nh) return;
      if (nw !== w || nh !== h) { canvas.width = w = nw; canvas.height = h = nh; gl.viewport(0, 0, w, h); }
      // The pool always covers the text, even while it sways a little
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches, t = still ? 0 : performance.now() / 1000 % 3600;
      gl.uniform1f(u.uScale, scale); gl.uniform1f(u.uH, h); gl.uniform1f(u.uTime, t);
      gl.uniform2f(u.uA, eyes.left.x - box.left, eyes.left.y - box.top); gl.uniform2f(u.uB, eyes.right.x - box.left, eyes.right.y - box.top);
      gl.uniform2f(u.uC, cx - box.left + Math.sin(t * 0.7) * 5, cy - box.top + Math.sin(t * 0.9) * 3);
      gl.uniform2f(u.uR, text.width * 0.78, text.height * 0.9);
      gl.uniform1f(u.uSize, eyes.size); gl.uniform1f(u.uUnit, eyes.unit); gl.uniform1f(u.uLogo, eyes.logo); gl.uniform1f(u.uMad, eyes.mad);
      gl.uniform1f(u.uPower, 0.55 + 0.45 * Math.max(eyes.open, eyes.logo));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      section.classList.add('spot');
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); u = null; section.classList.remove('spot'); });
    canvas.addEventListener('webglcontextrestored', build);
    build();
    const lumi = Lumi.mount(face, { mood: u ? 'shine' : 'idle', onframe: draw });
    new ResizeObserver(() => lumi.refresh()).observe(section);
  }
}