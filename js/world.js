// Escenario: cielo, terreno, pista, pianos, muros, gradas, boxes y vegetación
GP.THEMES = {
  coast: { top: '#1f6fd0', hor: '#cfe6f2', sun: '#fff3d8', sunDir: [-.45, .72, -.5], sunI: 3.3, hemi: ['#bfdcff', '#8a7a58', 1.15], fog: ['#c9dfe9', 380, 2300], g1: '#6d8f3a', g2: '#7fa046', far: '#a9a065', grav: '#d5c096', asp: '#8b8a88', cloud: .5, exp: 1.0 },
  night: { top: '#050914', hor: '#26324f', sun: '#eef4ff', sunDir: [-.3, .9, -.25], sunI: 2.5, hemi: ['#6f86b8', '#2c2a30', .95], fog: ['#1a2440', 260, 1700], g1: '#4a4d52', g2: '#54575c', far: '#23262d', grav: '#3d4046', asp: '#6d6f76', cloud: 0, exp: 1.1 },
  alps: { top: '#33508c', hor: '#ffc08a', sun: '#ffc88e', sunDir: [-.78, .36, .35], sunI: 3.4, hemi: ['#a9b8e6', '#5e5a3e', 1.05], fog: ['#e2b18f', 420, 2700], g1: '#4d7a31', g2: '#5a8a39', far: '#587a3a', grav: '#bba98a', asp: '#858180', cloud: .75, exp: 1.02 }
};
GP.rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
GP.tex = function (w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep !== 0) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

GP.buildWorld = function (scene, renderer, T) {
  const th = GP.THEMES[T.def.theme], night = T.def.theme === 'night', coast = T.def.theme === 'coast', C = GP.C, N = T.N, R = GP.rng(T.N * 7), W = { lights: [], tick: [] }, hw = T.hw;
  const col = h => new THREE.Color(h), noise = (x, z) => Math.sin(x * .011 + 1.3) * Math.cos(z * .013) + .5 * Math.sin(x * .027 + z * .019) + .25 * Math.sin(z * .05 - x * .043);
  // ----- Cielo y luz -----
  const sunV = new THREE.Vector3(...th.sunDir).normalize();
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: col(th.top) }, b: { value: col(th.hor) }, s: { value: sunV }, c: { value: col(th.sun) }, k: { value: th.cloud }, n: { value: night ? 1 : 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 a,b,s,c;uniform float k,n;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float f(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+1.),q.x),q.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 o=mix(b,a,pow(y,.48));float m=max(dot(v,s),0.);
      if(n<.5){o+=c*(pow(m,900.)*9.+pow(m,28.)*.32+pow(m,5.)*.12);
      if(v.y>.01){vec2 p=v.xz/(v.y+.12)*1.5;float g=f(p)*.5+f(p*2.1+3.)*.27+f(p*4.3)*.15+f(p*8.7)*.08;float w=smoothstep(.48,.78,g)*k*smoothstep(.01,.22,v.y);o=mix(o,mix(b,vec3(1.)*(.75+.4*m),.7)+c*pow(m,6.)*.3,w);}}
      else{vec2 p=floor(v.xz/(v.y+.3)*170.);float r=h(p);o+=step(.9965,r)*smoothstep(.1,.5,v.y)*.7;o+=vec3(.32,.2,.12)*pow(1.-y,9.)*.55;}
      gl_FragColor=vec4(o,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3400, 32, 20), skyM); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky); W.sky = sky;
  { const es = new THREE.Scene(), sm = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), skyM); es.add(sm); const gr = new THREE.Mesh(new THREE.CircleGeometry(390, 24), new THREE.MeshBasicMaterial({ color: night ? '#22252c' : '#6a6a5c' })); gr.rotation.x = -Math.PI / 2; gr.position.y = -8; es.add(gr); if (night) for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(26, 5, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9.4, 10) })); const a = i / 14 * 6.28; b.position.set(Math.cos(a) * 130, 60, Math.sin(a) * 130); b.lookAt(0, 0, 0); es.add(b); } const pm = new THREE.PMREMGenerator(renderer); W.env = pm.fromScene(es, 0, 1, 1000).texture; scene.environment = W.env; pm.dispose(); }
  scene.fog = new THREE.Fog(th.fog[0], th.fog[1], th.fog[2]); W.exp = th.exp;
  const hemi = new THREE.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]); scene.add(hemi);
  const sun = new THREE.DirectionalLight(th.sun, th.sunI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -52; sc.right = sc.top = 52; sc.near = 1; sc.far = 320; sun.shadow.normalBias = .04; sun.shadow.bias = -.0004; scene.add(sun, sun.target); W.sun = sun; W.sunV = sunV;

  // ----- Texturas -----
  const grain = (base, v, n, size) => (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const g = 128 + (R() - .5) * v * 255; x.fillStyle = `rgba(${g},${g},${g},.22)`; const s = 1 + R() * size; x.fillRect(R() * w, R() * h, s, s); } };
  const aspT = GP.tex(512, 512, (x, w, h) => { grain('#d0d0d0', .5, 60000, .8)(x, w, h); for (let i = 0; i < 7; i++) { x.strokeStyle = `rgba(30,30,34,${.03 + R() * .05})`; x.lineWidth = 4 + R() * 14; const a = R() * w; x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + 24, h * .3, a - 24, h * .7, a, h); x.stroke(); } });
  const grT = GP.tex(256, 256, grain('#d2d2d2', 2, 9000, 2.4));
  const mats = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .93, metalness: 0 }, o));

  // ----- Tiras longitudinales -----
  // rows: funciones (i)=>[lat, y]; colorea por (i, fila)
  const strip = (rows, color, mat, o) => {
    o = o || {}; const a = o.a || 0, b = o.b === undefined ? N : o.b, st = o.st || 2, r = rows.length, P = [], K = [], U = [], I = [], c = new THREE.Color(); let n = 0;
    for (let i = a; ; i += st) {
      const e = i >= b, ii = e ? b : i, j = T.at(ii);
      for (let q = 0; q < r; q++) { const [l, y] = rows[q](j, ii); P.push(T.px[j] + T.nx[j] * l, T.py[j] + y, T.pz[j] + T.nz[j] * l); const v = color(j, q, l, ii); c.set(v[0]); const m = v[1] === undefined ? 1 : v[1]; K.push(c.r * m, c.g * m, c.b * m); U.push(o.uv ? o.uv(l, y, ii * T.ds, q) : l * .07, 0); U[U.length - 1] = o.v ? o.v(ii * T.ds, q) : ii * T.ds * .07; }
      if (n) for (let q = 0; q < r - 1; q++) { const A = (n - 1) * r + q, B = A + 1, D = n * r + q, E = D + 1; I.push(A, B, D, B, E, D); } n++; if (e) break;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; if (o.cast) m.castShadow = true; (o.to || scene).add(m); return m;
  };
  // Asfalto con goma en la trazada; de noche, charcos de luz
  const pool = i => night ? .72 + .42 * Math.pow(.5 + .5 * Math.cos(i * T.ds / 42 * Math.PI * 2), 2) : 1;
  const rw = []; for (let q = 0; q <= 14; q++) { const l = -hw - .25 + q / 14 * (2 * hw + .5); rw.push(() => [l, .012]); }
  strip(rw, (i, q, l) => { const d = Math.abs(l - T.rl[i]), br = Math.min(1, Math.abs(T.rk[i]) * 60 + .55); return [th.asp, (1 - .34 * br * Math.exp(-d * d / 2.6)) * pool(i) * (1 + .05 * Math.sin(i * .021))]; }, mats({ map: aspT, roughness: night ? .5 : .86, envMapIntensity: night ? .8 : .5 }), { uv: l => l * .17, v: d => d * .11 });
  // Líneas blancas
  const white = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const s of [-1, 1]) strip([() => [s * hw - .11, .022], () => [s * hw + .11, .022]], i => ['#f2f2ee', pool(i)], white);
  // Escapatorias
  T.gravel = night ? null : (i, lat) => { const s = Math.sign(lat), a = Math.abs(lat); return a > hw + 5 && T.big[s > 0 ? 1 : 0][i] > .55; };
  T.big = [-1, 1].map(s => { const A = new Float32Array(N); for (let i = 0; i < N; i++) { let b = 0; for (let j = -34; j <= 8; j += 2) b = Math.max(b, T.k[T.at(i + j)] * -s); A[i] = Math.min(1, b / .012); } return A; });
  const grM = mats({ map: grT });
  for (const s of [-1, 1]) {
    const w = s > 0 ? T.wrVis : T.wl, f = [0, .18, .36, .55, .75, 1], stripe = i => (Math.floor(i * T.ds / 14) % 2 ? th.g1 : th.g2), rs = f.map(k => i => [s * (hw + .2 + (w[i] - hw - .2) * k), -.015 - (k > 0 && k < 1 ? .03 : 0)]);
    if (s < 0) rs.reverse();
    strip(rs, (i, q, l) => { const a = Math.abs(l); if (T.gravel && T.gravel(i, l)) return [th.grav, .95 + .08 * Math.sin(i * 1.7 + a)]; return night ? [a - hw < 1.4 ? '#8a2430' : th.g1, pool(i) * .95] : [stripe(i), 1]; }, grM, { uv: l => l * .12, v: d => d * .12 });
    // Ladera que se funde con el terreno
    const sl = [i => [s * (w[i] - .05), -.02], i => [s * (w[i] + 5), -.1], i => [s * (w[i] + 13), -2.6]]; if (s < 0) sl.reverse();
    strip(sl, i => [night ? '#3a3d43' : th.far, night ? .8 : 1], grM, { uv: l => l * .1, v: d => d * .1, st: 4 });
  }
  // Pianos rojos y blancos en el interior y la salida de cada curva
  const kb = [-1, 1].map(s => { const A = new Uint8Array(N); for (let i = 0; i < N; i++) { const k = T.k[i] * s; if (k > .0045) for (let j = -7; j < 8; j++) A[T.at(i + j)] = 1; if (-k > .006) for (let j = 6; j < 26; j++) A[T.at(i + j)] = 1; } return A; });
  kb.forEach((A, q) => { const s = q ? 1 : -1; for (let i = 0; i < N; i++) if (A[i] && !A[T.at(i - 1)]) { let e = i; while (A[T.at(e)] && e < i + N) e++; if (e - i < 8) continue; const ks = [(_, ii) => [s * (hw + .1), .02], (_, ii) => [s * (hw + .7), .02 + .05 * Math.min(1, (ii - i) / 4, (e - ii) / 4)], (_, ii) => [s * (hw + 1.45), .02 + .015 * Math.min(1, (ii - i) / 4)]]; if (s < 0) ks.reverse(); strip(ks, (j, _, l, ii) => [ii & 2 ? '#d5202a' : '#f1efe9', pool(j)], white, { a: i, b: e, st: 1 }); } });

  // ----- Terreno -----
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); z0 = Math.min(z0, T.pz[i]); z1 = Math.max(z1, T.pz[i]); }
  const near = (x, z) => { let d = 1e12, b = 0; for (let i = 0; i < N; i += 5) { const e = (x - T.px[i]) ** 2 + (z - T.pz[i]) ** 2; if (e < d) { d = e; b = i; } } return [Math.sqrt(d), b]; };
  const hillH = (x, z) => night ? -1.2 : coast ? 6 + noise(x, z) * 7 - Math.max(0, -z - 55) * .22 : 14 + noise(x, z) * 16 + Math.max(0, z - 300) * .02;
  const ground = (x, z) => { const [d, i] = near(x, z), w = 34, f = GP.sstep(w, w + 110, d); return [T.py[i] - 1.6 + (Math.max(-26, hillH(x, z)) - T.py[i] + 1.6) * f, d, i]; };
  W.ground = ground;
  { const pad = 620, st = 17, nx = Math.ceil((x1 - x0 + 2 * pad) / st), nz = Math.ceil((z1 - z0 + 2 * pad) / st), P = [], K = [], U = [], I = [], a = col(th.far), b = col(th.g1), sand = col('#d9c79a'), c = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 - pad + i * st, z = z0 - pad + j * st, [y] = ground(x, z); P.push(x, y, z); c.copy(a).lerp(b, .5 + .5 * Math.sin(x * .02) * Math.cos(z * .017)); if (coast && y < -4.5) c.copy(sand); const m = .92 + .1 * noise(x * 3, z * 3); K.push(c.r * m, c.g * m, c.b * m); U.push(x * .03, z * .03); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; I.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, grM); scene.add(m); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (coast || night) { // agua
    const wt = GP.tex(256, 256, (x, w, h) => { x.fillStyle = '#8080ff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${100 + R() * 56},${100 + R() * 56},255,.35)`; x.beginPath(); x.ellipse(R() * w, R() * h, 3 + R() * 14, 1 + R() * 3, 0, 0, 7); x.fill(); } }); wt.colorSpace = THREE.NoColorSpace; wt.repeat.set(90, 60);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7000, night ? 2600 : 3200), new THREE.MeshStandardMaterial({ color: night ? '#0b1a30' : '#1787a8', roughness: .16, metalness: night ? .5 : .1, normalMap: wt, normalScale: new THREE.Vector2(.55, .55) })); m.rotation.x = -Math.PI / 2; m.position.set(cx, night ? -1 : -9, night ? -1300 - 52 : -1700); scene.add(m); W.tick.push(t => { wt.offset.set(t * .004, t * .007); });
    if (!night) m.position.z = -1620;
  }
  if (!night) { // cordillera lejana en dos planos
    for (const [rad, hh, c1, sd] of coast ? [[2300, 150, '#8fb0b8', 1]] : [[2100, 400, '#3f4c63', 1], [2700, 800, '#5d5f80', 5]]) {
      const P = [], I = [], K = [], c = col(c1), s = col('#c9c0c8'), n = 150; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, q = Math.abs(Math.sin(a * 7 + sd)) * .5 + Math.abs(Math.sin(a * 17 + sd * 2)) * .3 + Math.abs(Math.sin(a * 41)) * .12 + .15; const sea = coast ? GP.sstep(-.1, .45, Math.sin(a)) : 1, y = hh * q * sea; for (const f of [0, .62, 1]) { P.push(cx + Math.cos(a) * rad * (1 + .12 * f), -30 + y * f, cz + Math.sin(a) * rad * (1 + .12 * f)); const k = !coast && f === 1 && y > hh * .62 ? s : c; K.push(k.r, k.g, k.b); } if (i) for (let f = 0; f < 2; f++) { const A = (i - 1) * 3 + f, B = i * 3 + f; I.push(A, A + 1, B, B, A + 1, B + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); scene.add(new THREE.Mesh(q, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, flatShading: true, fog: false, emissive: col(th.hor), emissiveIntensity: coast ? .42 : .1 })));
    }
  }

  // ----- Muros, publicidad y vallas -----
  const brands = [['VENTISCA', '#0d47c9', '#fff'], ['Órbita', '#fff', '#d6121f'], ['KUMA TYRES', '#ffd21f', '#111'], ['nubea', '#111', '#5fe0c8'], ['RAYO COLA', '#d6121f', '#fff'], ['Faro Bank', '#0f5b45', '#fff'], ['TRAZO', '#fff', '#111'], ['Solaria', '#ff7a14', '#fff']];
  const adT = GP.tex(2048, 128, (x, w, h) => brands.forEach((b, i) => { x.fillStyle = b[1]; x.fillRect(i * 256, 0, 256, h); x.fillStyle = b[2]; x.font = '800 54px "Saira Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(b[0], i * 256 + 128, 68, 230); }));
  const adM = new THREE.MeshStandardMaterial({ map: adT, vertexColors: true, roughness: .55, side: THREE.DoubleSide, emissive: night ? '#fff' : '#000', emissiveMap: night ? adT : null, emissiveIntensity: night ? .35 : 0 }), wallM = mats({ side: THREE.DoubleSide, roughness: .7 });
  const fenT = GP.tex(64, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(190,196,204,.75)'; x.lineWidth = 2; for (let i = 0; i <= 64; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); } }), fenM = new THREE.MeshBasicMaterial({ map: fenT, vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: night ? .4 : .55 });
  const uOf = i => T.u(T.at(i) * T.ds), iu = u => Math.round((u < 0 ? u + T.L : u) / T.ds) % N;
  const ad = (i, s) => (Math.floor(i / 48) * 7 + (s > 0 ? 2 : 0)) % 5 < 3;
  for (const s of [-1, 1]) {
    const w = s > 0 ? T.wrVis : T.wl; let a = 0, segs = [];
    for (let i = 0; i < N; i += 48) { const e = Math.min(N, i + 48), u = uOf((i + e) / 2); if (s > 0 && u > C.pitIn + 100 && u < C.wallB + 10) continue; segs.push([i, e]); }
    segs.forEach(([a, b]) => { const isAd = ad(a, s), H = isAd ? 1.05 : .95; strip([i => [s * w[i], -.1], i => [s * w[i], H]], (i, q) => isAd ? ['#fff', .95] : [night ? '#aeb4bd' : '#c3c6c9', q ? 1 : .62], isAd ? adM : wallM, { a, b, st: 4 });
    });
    // UV de la publicidad: a lo largo de la pista
    segs.forEach(([a, b]) => { const kmax = Math.max(...[...Array(12).keys()].map(j => T.big[s > 0 ? 1 : 0][T.at(a + j * 4)])); const need = night || kmax > .5 || Math.abs(uOf(a)) < 420; if (need) strip([i => [s * (w[i] + .15), .9], i => [s * (w[i] + .15), 3.6], i => [s * (w[i] - .35), 4.1]], () => ['#fff'], fenM, { a, b, st: 4, uv: (l, y) => y * .6, v: d => d * .6 }); });
  }
  // Rótulos legibles desde la pista: a la derecha el texto corre en sentido contrario a la marcha
  scene.traverse(m => { if (m.material !== adM) return; const uv = m.geometry.attributes.uv, p = m.geometry.attributes.position, sg = T.project(p.getX(0), p.getZ(0), -1, {}).lat > 0 ? -1 : 1; let d = 0; for (let i = 0; i < uv.count; i += 2) { if (i) d += Math.hypot(p.getX(i) - p.getX(i - 2), p.getZ(i) - p.getZ(i - 2)); const u = sg * d / 96 + .125 * (m.id % 8); uv.setXY(i, u, 0); uv.setXY(i + 1, u, 1); } });

  // ----- Boxes -----
  const inst = (g, m, list, o) => { const I = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color(); list.forEach((l, i) => { M.compose(new THREE.Vector3(l[0], l[1], l[2]), q.setFromAxisAngle(Y, l[3] || 0), l[4] ? new THREE.Vector3(...l[4]) : new THREE.Vector3(1, 1, 1)); I.setMatrixAt(i, M); if (l[5]) I.setColorAt(i, c.set(l[5])); }); if (o && o.cast) I.castShadow = true; I.receiveShadow = !!(o && o.recv); I.frustumCulled = false; scene.add(I); return I; };
  const pp = {}, P = (u, lat) => { const p = T.pos(u, lat, {}); return p; }, aspP = mats({ map: aspT, roughness: .85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const seg = (a, b, r, c, m, st) => { const i0 = Math.round(a / T.ds), i1 = Math.round(b / T.ds); return strip(r, c, m, { a: i0 + N, b: i1 + N, st: st || 2, uv: l => l * .07 }); };
  const uu = ii => (ii - N) * T.ds, q01 = GP.sstep;
  const lanL = ii => { const u = uu(ii); return hw + .15 + (C.laneLat - 4.3 - hw - .15) * Math.min(q01(C.pitIn + 40, C.pitLane, u), 1 - q01(C.pitOut + 14, C.pitEnd, u)); }, lanR = ii => { const u = uu(ii); return hw + .3 + (C.boxLat + 3 - hw - .3) * Math.min(q01(C.pitIn + 5, C.pitLane + 5, u), 1 - q01(C.pitOut + 10, C.pitEnd, u)); };
  seg(C.pitIn, C.pitEnd, [(_, ii) => [lanL(ii), .004], (_, ii) => [(lanL(ii) + lanR(ii)) / 2, .004], (_, ii) => [lanR(ii), .004]], i => [night ? '#74767e' : '#9b9a98', 1], aspP);
  seg(C.pitLane, C.pitOut, [() => [C.laneLat + 1.9, .016], () => [C.laneLat + 2.05, .016]], () => ['#f2f2ee'], white);
  for (const u of [C.pitLane, C.pitOut]) seg(u, u + 2, [() => [C.laneLat - 3.8, .017], () => [C.laneLat + 6.5, .017]], () => ['#f2f2ee'], white, 1);
  seg(C.wallA, C.wallB, [() => [hw + 2.4, 0], () => [hw + 2.4, 1.05], () => [hw + 2.75, 1.05], () => [hw + 2.75, 0]], (i, q) => [q === 1 || q === 2 ? '#d5202a' : '#e6e7e6', .95], wallM, 4).castShadow = true;
  { // edificio de boxes y garajes por equipo
    const len = 332, mid = -165 + 11 * 14 - 7, m = P(mid, 0), Bx = [], ry = Math.atan2(-T.tz[iu(mid)], T.tx[iu(mid)]), gm = new THREE.Group(); const put = (w, h, d, x, y, z, c) => Bx.push(GP.box(w, h, d, x, y, z, c));
    put(len, 5.2, 14, 0, 2.6, 32, '#d9dbdc'); put(len + 2, .5, 17, 0, 5.4, 31, '#22252a'); put(len, 3.4, 11, 0, 7.4, 33, night ? '#39465e' : '#4a6274'); put(len + 4, .5, 17, 0, 9.3, 30.5, '#f3f3f1'); for (let i = 0; i <= 11; i++) put(.5, 9, .5, -len / 2 + i * len / 11, 4.5, 24.2, '#b9bdc0');
    GP.TEAMS.forEach((t, i) => { const x = -165 + i * 28 + 7 - mid; put(25, 4, .3, x, 2.1, 25, '#1b1d21'); put(26, 1, .5, x, 4.7, 24.8, t.a); for (const o of [-9, 0, 9]) { put(5, 2.3, .2, x + o, 1.4, 24.85, '#3a3e45'); put(4.6, .16, .1, x + o, 3.5, 24.7, '#ffffff'); } });
    const mesh = new THREE.Mesh(GP.merge(Bx), mats({ roughness: .6 })); mesh.position.set(m.x, m.y, m.z); mesh.rotation.y = ry; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.3), new THREE.MeshStandardMaterial({ color: night ? '#ffe2ad' : '#25445c', emissive: night ? '#ffcf87' : '#000', emissiveIntensity: .8, roughness: .1, metalness: .6 })); glass.position.set(0, 7.4, 27.42); glass.rotation.y = Math.PI; mesh.add(glass);
    // marcas de box y mecánicos
    const mk = [], men = []; for (let i = 0; i < 22; i++) { const p = P(-165 + i * 14, C.boxLat), t = GP.TEAMS[Math.floor(i / 2)]; mk.push([p.x, p.y + .02, p.z, p.psi, [2.6, 1, 6], t.a]); for (const [a, b] of [[2.1, -3.2], [-2, 4], [1.6, 4.3]]) { const w = P(-165 + i * 14 + a, C.boxLat + (b < 0 ? 3.2 : b)); men.push([w.x, w.y, w.z, w.psi + b, null, t.a]); } }
    inst(GP.paint(new THREE.BoxGeometry(1, .01, 1), '#fff'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, transparent: true, opacity: .55 }), mk);
    inst(GP.merge([GP.box(.42, .75, .28, 0, 1.12, 0, '#fff'), GP.box(.15, .78, .2, .11, .39, 0, '#888'), GP.box(.15, .78, .2, -.11, .39, 0, '#888'), GP.paint(new THREE.SphereGeometry(.16, 8, 6).translate(0, 1.67, 0), '#eee'), GP.box(.12, .6, .14, .28, 1.12, .1, '#ddd', 0, -.5), GP.box(.12, .6, .14, -.28, 1.12, .1, '#ddd', 0, -.5)]), mats({ roughness: .8 }), men, { cast: true });
  }
  // ----- Meta, parrilla y pórtico -----
  { const chk = GP.tex(256, 32, (x) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#f5f5f2'; x.fillRect(i * 8, j * 8, 8, 8); } }, 0); const o = P(0, 0), m = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 1.8), new THREE.MeshStandardMaterial({ map: chk, roughness: .7, polygonOffset: true, polygonOffsetFactor: -3 })); m.rotation.set(-Math.PI / 2, 0, o.psi, 'YXZ'); m.rotation.set(-Math.PI / 2, 0, 0); const g = new THREE.Group(); g.position.set(o.x, o.y + .02, o.z); g.rotation.y = o.psi; g.add(m); scene.add(g);
    const gb = []; for (let i = 0; i < 22; i++) { const p = P(-(10 + i * 8) + 2.9, i % 2 ? 3 : -3), a = P(-(10 + i * 8) + 2.2, (i % 2 ? 3 : -3) - 1.2), b = P(-(10 + i * 8) + 2.2, (i % 2 ? 3 : -3) + 1.2); gb.push([p.x, p.y + .018, p.z, p.psi, [2.5, 1, .16]], [a.x, a.y + .018, a.z, a.psi, [.14, 1, 1.5]], [b.x, b.y + .018, b.z, b.psi, [.14, 1, 1.5]]); } inst(GP.paint(new THREE.BoxGeometry(1, .006, 1), '#f3f3ef'), white, gb);
    const w = T.wl[iu(8)] + 1, bx = [GP.box(.7, 8.4, .7, w, 4.2, 0, '#2a2d33'), GP.box(.7, 8.4, .7, -(hw + 2.6), 4.2, 0, '#2a2d33'), GP.box(w + hw + 3.3, 1.7, .9, (w - hw - 2.6) / 2, 8, 0, '#17191d')]; const go = P(8, 0), G = new THREE.Group(); G.position.set(go.x, go.y, go.z); G.rotation.y = go.psi; const gm = new THREE.Mesh(GP.merge(bx), mats({ roughness: .5 })); gm.castShadow = true; G.add(gm);
    const tt = GP.tex(1024, 96, (x, W2, h) => { x.fillStyle = '#d5202a'; x.fillRect(0, 0, W2, h); x.fillStyle = '#fff'; x.font = 'italic 900 72px "Saira Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GRAN PREMIO 26   ' + T.def.name.toUpperCase(), W2 / 2, h / 2 + 4); }, 0), sg = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.4), new THREE.MeshBasicMaterial({ map: tt })); sg.position.set((w - hw - 2.6) / 2, 8, -.47); sg.rotation.y = Math.PI; G.add(sg);
    const pod = GP.box(9.4, 1.25, .35, 0, 6.35, -.3, '#0b0c0e'); G.add(new THREE.Mesh(pod, mats({}))); W.lights = []; for (let i = 0; i < 5; i++) for (const y of [6.62, 6.08]) { const l = new THREE.Mesh(new THREE.CircleGeometry(.23, 20), new THREE.MeshBasicMaterial({ color: '#240506', toneMapped: false })); l.rotation.y = Math.PI; l.position.set(3.6 - i * 1.8, y, -.49); l.userData.n = i; G.add(l); W.lights.push(l); } scene.add(G); }
  W.setLights = n => W.lights.forEach(l => l.material.color.setRGB(...(l.userData.n < n ? [2.6, .06, .05] : [.05, .005, .005])));

  // ----- Gradas -----
  const crowd = GP.tex(512, 256, (x, w, h) => { x.fillStyle = '#4a4d55'; x.fillRect(0, 0, w, h); const c = ['#d5202a', '#f4f4f0', '#1b3fc4', '#ff7a14', '#ffd21f', '#12b9ab', '#2b2d33', '#c99d7a', '#8a5b3d', '#f4569b']; for (let r = 0; r < 16; r++) for (let i = 0; i < 74; i++) if (R() < .86) { const X = i * 7 + R() * 2, Y = r * 16 + 4; x.fillStyle = c[Math.floor(R() * c.length)]; x.fillRect(X, Y + 4, 5.4, 9); x.fillStyle = ['#e2b795', '#a9714b', '#6d4630'][Math.floor(R() * 3)]; x.fillRect(X + 1.2, Y, 3, 4); } });
  const stands = [], standAt = (u, side, off) => { const i = iu(u), w = side > 0 ? T.wrVis : T.wl, l = side * (Math.max(w[i], w[T.at(i - 10)], w[T.at(i + 10)]) + off), p = P(u, l); if (near(P(u, l + side * 9).x, P(u, l + side * 9).z)[0] < Math.abs(l) + 6) return; if (stands.some(s => Math.hypot(s[0] - p.x, s[2] - p.z) < 40)) return; stands.push([p.x, p.y, p.z, p.psi + (side > 0 ? Math.PI : 0)]); };
  for (let u = -260; u < 300; u += 41) standAt(u, -1, 4);
  for (let i = 0; i < N; i += 20) for (const s of [0, 1]) if (T.big[s][i] > .95 && T.vt[i] < 48 && Math.abs(uOf(i)) > 330) standAt(i * T.ds, s ? 1 : -1, 5);
  { const st = new THREE.BufferGeometry(), v = [[-19, 1.6, 0], [19, 1.6, 0], [19, 9.6, 13], [-19, 9.6, 13]].map(p => [p[2], p[1], p[0]]); st.setAttribute('position', new THREE.Float32BufferAttribute([v[0], v[1], v[2], v[0], v[2], v[3]].flat(), 3)); st.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1.6, 0, 1.6, 1, 0, 0, 1.6, 1, 0, 1], 2)); st.computeVertexNormals();
    const fr = GP.merge([GP.box(.4, 1.8, 38.6, -.1, .9, 0, '#d9dbdc'), GP.box(.5, 14, 38.6, 13.4, 7, 0, '#8d949b'), GP.box(15, .35, 40, 6.6, 14.2, 0, '#f1f1ee', 0, 0, .06), GP.box(12, .3, .4, 7, 6, 19.3, '#9aa0a6', 0, 0, .55), GP.box(12, .3, .4, 7, 6, -19.3, '#9aa0a6', 0, 0, .55), ...[-19, -6.5, 6.5, 19].map(z => GP.box(.22, 13, .22, 1, 7.4, z, '#7c8389'))]);
    // eje local +x se aleja de la pista
    const L = stands.map(s => [s[0], s[1] - .3, s[2], s[3]]); inst(st, new THREE.MeshStandardMaterial({ map: crowd, side: THREE.DoubleSide, roughness: .95, emissive: '#fff', emissiveMap: crowd, emissiveIntensity: night ? .3 : .12 }), L, { recv: true }); inst(fr, mats({ roughness: .7, side: THREE.DoubleSide }), L, { cast: true }); }
  W.stands = stands.length;

  // ----- Carteles de frenada -----
  { const bd = { 150: [], 100: [], 50: [] }; for (let i = 0; i < N; i++) if (T.vt[i] < T.vt[T.at(i + 1)] && T.vt[i] <= T.vt[T.at(i - 1)]) { const mv = Math.max(...[50, 75].map(j => T.vt[T.at(i - j)])); if (mv - T.vt[i] < 18) continue; let j = i; while (T.vt[T.at(j - 1)] > T.vt[T.at(j)] && i - j < 90) j--; const c = i; for (const d of [150, 100, 50]) { const k = T.at(c - Math.round(d / T.ds) - 8), s = T.k[i] > 0 ? -1 : 1, w = (s > 0 ? T.wr : T.wl)[k], p = P(k * T.ds, s * Math.min(w - .7, hw + 4.5)); if (s > 0 && uOf(k) > C.pitIn && uOf(k) < C.pitEnd) continue; bd[d].push([p.x, p.y, p.z, p.psi + Math.PI]); } }
    for (const d in bd) if (bd[d].length) { const t = GP.tex(128, 128, (x) => { x.fillStyle = '#f5f5f1'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#15171a'; x.font = '900 78px "Saira Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(d, 64, 70); }, 0), g = new THREE.PlaneGeometry(1.5, 1.2); g.translate(0, 1.5, 0); inst(g, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .6, emissive: '#fff', emissiveMap: t, emissiveIntensity: .25 }), bd[d]); inst(GP.box(.08, 1, .08, 0, .5, -.05, '#333'), mats({}), bd[d]); } }

  // ----- Vegetación, ciudad y farolas -----
  const clear = (x, z, m) => { const [d, i] = near(x, z); if (d < m) return 0; const u = uOf(i), l = (x - T.px[i]) * T.nx[i] + (z - T.pz[i]) * T.nz[i]; if (l > 0 && u > -350 && u < 270 && l < 60) return 0; if (d < Math.max(T.wl[i], T.wrVis[i]) + m - 14) return 0; for (const s of stands) if ((s[0] - x) ** 2 + (s[2] - z) ** 2 < 900) return 0; return 1; };
  const vary = (h, a) => { const c = col(h); c.offsetHSL((R() - .5) * .03, (R() - .5) * .1, (R() - .5) * a); return '#' + c.getHexString(); };
  if (!night) {
    const cone = (r, h, y, c) => GP.paint(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0), c), blob = (r, x, y, z, c) => GP.paint(new THREE.IcosahedronGeometry(r, 1).scale(1, .82, 1).translate(x, y, z), c), trunk = (r, h) => GP.paint(new THREE.CylinderGeometry(r * .7, r, h, 5).translate(0, h / 2, 0), '#6b5138');
    const pine = GP.merge([trunk(.3, 3), cone(2.5, 4.4, 4, '#b9c9b0'), cone(2, 3.8, 6.2, '#d2dfc9'), cone(1.35, 3.4, 8.3, '#f2f6ee')]), leaf = GP.merge([trunk(.35, 3.4), blob(2.4, 0, 5, 0, '#cfd8c2'), blob(1.8, 1.4, 4.3, .8, '#b9c4ab'), blob(1.7, -1.2, 4.6, -1, '#e6ecd9')]), umb = GP.merge([trunk(.28, 6), GP.paint(new THREE.IcosahedronGeometry(3, 1).scale(1.15, .42, 1.15).translate(0, 6.8, 0), '#dfe6d2'), GP.paint(new THREE.IcosahedronGeometry(2, 1).scale(1.1, .4, 1.1).translate(.8, 7.7, .4), '#f3f6ea')]);
    const la = [], lb = [], tint = coast ? ['#5f7f3a', '#7a8f45'] : ['#2f5a34', '#5c7a30'];
    for (let k = 0, n = 0; k < 9000 && n < 1000; k++) { const x = x0 - 330 + R() * (x1 - x0 + 660), z = z0 - 330 + R() * (z1 - z0 + 660); if (noise(x * 2, z * 2) < -.1 || !clear(x, z, 30)) continue; const [y] = ground(x, z); if (coast && y < -4) continue; const s = .8 + R() * .75; (R() < (coast ? .55 : .8) ? la : lb).push([x, y - .3, z, R() * 6, [s, s * (.85 + R() * .4), s], vary(tint[R() < .5 ? 0 : 1], .1)]); n++; }
    const tm = mats({ roughness: 1, flatShading: true }); inst(coast ? umb : pine, tm, la); inst(leaf, tm, lb);
    // casas blancas (costa) o cabañas (montaña)
    const hs = []; for (let k = 0; k < 2500 && hs.length < 46; k++) { const x = x0 - 260 + R() * (x1 - x0 + 520), z = z0 - 160 + R() * (z1 - z0 + 420); if (noise(x, z) < .5 || !clear(x, z, 62)) continue; const [y] = ground(x, z); if (y < -2) continue; hs.push([x, y - .5, z, R() * 6, [1 + R() * .5, .9 + R() * .5, 1 + R() * .4]]); }
    if (hs.length) { const rf = new THREE.CylinderGeometry(0, 7.4, 3, 4).rotateY(Math.PI / 4).translate(0, 6.9, 0); inst(GP.merge([GP.box(9, 5.6, 9, 0, 2.7, 0, coast ? '#f3ede0' : '#7a5638'), GP.paint(rf, coast ? '#c4613c' : '#4a3a30'), GP.box(1.4, 1.6, 9.1, -2.4, 3.6, 0, '#38566b'), GP.box(1.4, 1.6, 9.1, 2.4, 3.6, 0, '#38566b'), GP.box(9.1, 1.6, 1.4, 0, 3.6, 2, '#38566b')]), mats({ roughness: .9 }), hs); }
    // globos aerostáticos
    const env = new THREE.SphereGeometry(9, 20, 14); env.scale(1, 1.15, 1); GP.paint(env, (x, y, z) => ['#d5202a', '#f6f2e6'][Math.floor((Math.atan2(z, x) / Math.PI + 1) * 5) % 2]); const bl = inst(GP.merge([env, GP.box(2, 1.6, 2, 0, -14, 0, '#7a4f2a')]), mats({ roughness: .8 }), [[-250, 120, 330, 0], [300, 150, 260, 1], [620, 105, -120, 2]]); W.tick.push(t => { bl.position.y = Math.sin(t * .2) * 4; bl.position.x = Math.sin(t * .05) * 12; });
  } else {
    const wt = seed => { const r = GP.rng(seed); return GP.tex(128, 256, (x, w, h) => { x.fillStyle = '#05070c'; x.fillRect(0, 0, w, h); const warm = ['#ffd99a', '#ffe9c4', '#bcd8ff', '#ff9f5a']; for (let j = 0; j < 32; j++) for (let i = 0; i < 12; i++) if (r() < .42) { x.fillStyle = warm[Math.floor(r() * 4)]; x.globalAlpha = .35 + r() * .65; x.fillRect(4 + i * 10.3, 3 + j * 8, 7, 4.6); } x.globalAlpha = 1; }); };
    for (let v = 0; v < 3; v++) { const t = wt(11 + v * 7), L = []; for (let k = 0; k < 1500 && L.length < 62; k++) { const x = x0 - 420 + R() * (x1 - x0 + 840), z = -18 + R() * (z1 + 420); if (!clear(x, z, 42) || L.some(l => Math.hypot(l[0] - x, l[2] - z) < 26)) continue; const [d] = near(x, z), far = Math.min(1, d / 260); L.push([x, -2, z, Math.floor(R() * 4) * Math.PI / 2 + .1, [13 + R() * 12, 14 + R() * 34 + far * R() * 95, 13 + R() * 12]]); } const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0); inst(g, new THREE.MeshStandardMaterial({ color: '#3b4356', map: null, emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.15, roughness: .45, metalness: .3 }), L); }
    // yates en el puerto
    const y = []; for (let i = 0; i < 26; i++) y.push([-620 + i * 48 + R() * 14, -1, -62 - R() * 70, Math.PI / 2 + (R() - .5) * .5, [1.1 + R() * .8, 1 + R() * .5, 1.1 + R() * .8]]); const hull = new THREE.CylinderGeometry(2.6, 1.7, 2.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 3.4).translate(0, 1, 0); inst(GP.merge([GP.paint(hull, '#f3f5f7'), GP.box(3, 1.5, 7, 0, 2.7, -1, '#e4e8ec'), GP.box(3.05, .6, 6, 0, 2.8, -1, '#ffd9a0'), GP.box(2.2, 1.2, 4, 0, 4, -1.6, '#f3f5f7')]), mats({ roughness: .4, emissive: '#8a7a60', emissiveIntensity: .28 }), y);
  }
  if (night) { const po = [], hd = [], gl = []; for (let i = 0; i < N; i += Math.round(42 / T.ds)) { const s = -1, w = T.wl[i] + 1.6, p = P(i * T.ds, s * w); if (near(p.x, p.z)[0] < w - 1.5) continue; po.push([p.x, p.y, p.z, p.psi]); const h = P(i * T.ds, s * (w - 3)); gl.push(h.x, h.y + 11.6, h.z); }
    inst(GP.merge([GP.box(.25, 12, .25, 0, 6, 0, '#5b626d'), GP.box(3.4, .18, .2, -1.6, 11.9, 0, '#5b626d')]), mats({}), po); inst(GP.box(1.6, .16, .7, -3, 11.8, 0, '#fff'), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.1, 3.3), toneMapped: false }), po);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(gl, 3)); const t = GP.tex(64, 64, (x) => { const q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.18, 'rgba(210,226,255,.5)'); q.addColorStop(1, 'rgba(160,190,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }, 0); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ map: t, size: 9, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .75 }))); }
  // Pasarela sobre la pista
  for (const f of [.3, .68]) { let i = Math.round(f * N); while (Math.abs(T.k[T.at(i)]) > .001) i++; i = T.at(i); const p = T.pos(i * T.ds, 0, {}), a = T.wl[i] + 1.2, b = T.wrVis[i] + 1.2, G = new THREE.Group(); G.position.set(p.x, p.y, p.z); G.rotation.y = p.psi; const m = new THREE.Mesh(GP.merge([GP.box(1.4, 7.5, 3, a, 3.2, 0, '#c9cccf'), GP.box(1.4, 7.5, 3, -b, 3.2, 0, '#c9cccf'), GP.box(a + b + 2, .7, 3.2, (a - b) / 2, 7, 0, '#33373d')]), mats({ roughness: .6 })); m.castShadow = true; G.add(m); const j = Math.floor(f * 10) % 8, pg = new THREE.PlaneGeometry(a + b, 2.2); const uv = pg.attributes.uv; for (let q = 0; q < 4; q++) uv.setX(q, uv.getX(q) * .5 + j / 8); for (const s of [1, -1]) { const h = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: adT, roughness: .6, emissive: '#fff', emissiveMap: adT, emissiveIntensity: night ? .5 : .15 })); h.position.set((a - b) / 2, 8.3, s * 1.62); if (s < 0) h.rotation.y = Math.PI; G.add(h); } scene.add(G); }

  W.follow = (x, y, z) => { const q = 104 / 2048 * 8, fx = Math.round(x / q) * q, fz = Math.round(z / q) * q; sun.target.position.set(fx, y, fz); sun.position.set(fx + sunV.x * 150, y + sunV.y * 150, fz + sunV.z * 150); sky.position.set(x, 0, z); };
  return W;
};

// Humo, polvo, chispas y marcas de goma
GP.FX = class {
  constructor(scene) {
    const n = this.n = 420; this.p = []; for (let i = 0; i < n; i++) this.p.push({ l: 0 }); this.i = 0; const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('z', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 c;attribute float z;uniform float h;varying vec4 v;void main(){v=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(400.,z*h/-p.z);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=v.a>1.?smoothstep(1.,.2,d):v.a*smoothstep(1.,0.,d);if(a<.01)discard;gl_FragColor=vec4(v.rgb,a);\n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
    const k = this.k = 700, s = this.sg = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k * 12), 3)); const I = []; for (let i = 0; i < k; i++) I.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3); s.setIndex(I); const sm = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: '#0b0b0c', transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); sm.frustumCulled = false; sm.renderOrder = 1; scene.add(sm); this.si = 0; this.last = [null, null];
  }
  add(x, y, z, vx, vy, vz, life, size, grow, r, g, b, a) { const p = this.p[this.i = (this.i + 1) % this.n]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.l = p.L = life; p.s = size; p.gr = grow; p.r = r; p.g = g; p.b = b; p.a = a; }
  skid(w, x, y, z, rx, rz) { const L = this.last[w]; if (L && Math.hypot(L[0] - x, L[2] - z) < 4) { if (Math.hypot(L[0] - x, L[2] - z) < .5) return; const a = this.sg.attributes.position.array, o = this.si * 12, h = .17; a.set([L[0] - L[3] * h, L[1], L[2] - L[4] * h, L[0] + L[3] * h, L[1], L[2] + L[4] * h, x - rx * h, y, z - rz * h, x + rx * h, y, z + rz * h], o); this.si = (this.si + 1) % this.k; this.sg.attributes.position.needsUpdate = true; } this.last[w] = [x, y, z, rx, rz]; }
  update(dt) {
    const P = this.g.attributes.position.array, C = this.g.attributes.c.array, Z = this.g.attributes.z.array;
    this.p.forEach((p, i) => { if (p.l <= 0) { Z[i] = 0; C[i * 4 + 3] = 0; P[i * 3 + 1] = -999; return; } p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.a > 1) p.vy -= 9 * dt; else { p.vx *= 1 - dt; p.vz *= 1 - dt; } p.s += p.gr * dt; const f = Math.max(0, p.l / p.L); P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; Z[i] = p.s * (p.a > 1 ? f : 1); C[i * 4] = p.r; C[i * 4 + 1] = p.g; C[i * 4 + 2] = p.b; C[i * 4 + 3] = p.a > 1 ? p.a : p.a * f; });
    for (const k of ['position', 'c', 'z']) this.g.attributes[k].needsUpdate = true;
  }
};
