// Monoplaza 2026 construido por código: secciones, alas activas, halo y ruedas instanciadas
GP.merge = function (list) { // une geometrías con position, normal, color (y uv opcional)
  const gs = list.map(g => g.index ? g.toNonIndexed() : g); let n = 0; gs.forEach(g => n += g.attributes.position.count);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3); let o = 0;
  gs.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); K.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; });
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('color', new THREE.BufferAttribute(K, 3)); return r;
};
GP.paint = function (g, col) { // color fijo o función (x,y,z) => color
  const p = g.attributes.position, K = new Float32Array(p.count * 3), c = new THREE.Color(), fn = typeof col === 'function';
  if (!fn) c.set(col); for (let i = 0; i < p.count; i++) { if (fn) c.set(col(p.getX(i), p.getY(i), p.getZ(i))); K[i * 3] = c.r; K[i * 3 + 1] = c.g; K[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(K, 3)); return g;
};
GP.box = (w, h, d, x, y, z, col, ry, rx, rz) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return GP.paint(g, col); };

GP.carGeo = function (tm, hi) {
  const A = tm.a, B = tm.b, D = tm.c, K = '#121316', K2 = '#1d1f24', out = [], seg = hi ? 72 : 26, M = hi ? 36 : 16;
  // Superficie por secciones: [z, semiancho, yInf, ySup, cuadratura, xCentro]
  const loft = (st, col, sx) => {
    const pos = [], idx = [], z0 = st[0][0], z1 = st[st.length - 1][0], m = sx || 1, t = [], sm = (k, z) => {
      let i = 0; while (i < st.length - 2 && z < st[i + 1][0]) i++; const a = st[i], b = st[i + 1], p = st[Math.max(0, i - 1)], q = st[Math.min(st.length - 1, i + 2)], f = (z - a[0]) / (b[0] - a[0]);
      const da = i ? (b[k] - p[k]) / (b[0] - p[0]) * (b[0] - a[0]) : b[k] - a[k], db = i < st.length - 2 ? (q[k] - a[k]) / (q[0] - a[0]) * (b[0] - a[0]) : b[k] - a[k];
      const f2 = f * f, f3 = f2 * f; return (2 * f3 - 3 * f2 + 1) * a[k] + (f3 - 2 * f2 + f) * da * .8 + (3 * f2 - 2 * f3) * b[k] + (f3 - f2) * db * .8;
    };
    for (let i = 0; i <= seg; i++) {
      const z = z0 + (z1 - z0) * i / seg, w = sm(1, z), y0 = sm(2, z), y1 = sm(3, z), e = 2 / sm(4, z), cx = sm(5, z) * m;
      for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(cx + Math.sign(c) * Math.pow(Math.abs(c), e) * w, (y0 + y1) / 2 + Math.sign(s) * Math.pow(Math.abs(s), e) * (y1 - y0) / 2, z); }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // Coser normales en la junta
    const n = g.attributes.normal; for (let i = 0; i <= seg; i++) { const a = i * (M + 1), b = a + M; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), zz = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, zz) || 1; n.setXYZ(a, x / l, y / l, zz / l); n.setXYZ(b, x / l, y / l, zz / l); }
    // Tapas
    [[0, 1], [seg, -1]].forEach(([r, d]) => { const q = [], s = r * (M + 1) * 3; let cy = 0, cx = 0; for (let j = 0; j < M; j++) { cx += pos[s + j * 3] / M; cy += pos[s + j * 3 + 1] / M; } for (let j = 0; j < M; j++) { const a = s + j * 3, b = a + 3, z = pos[s + 2]; d > 0 ? q.push(cx, cy, z, pos[a], pos[a + 1], z, pos[b], pos[b + 1], z) : q.push(cx, cy, z, pos[b], pos[b + 1], z, pos[a], pos[a + 1], z); } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); h.computeVertexNormals(); out.push(GP.paint(h, col(0, 0, r ? -99 : 99))); });
    // Color por triángulo para que los cortes de pintura queden nítidos
    const f = g.toNonIndexed(), p = f.attributes.position, cl = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i += 6) { let x = 0, y = 0, z = 0; for (let k = 0; k < 6; k++) { x += p.getX(i + k) / 6; y += p.getY(i + k) / 6; z += p.getZ(i + k) / 6; } c.set(col(x, y, z)); for (let k = 0; k < 6; k++) { cl[(i + k) * 3] = c.r; cl[(i + k) * 3 + 1] = c.g; cl[(i + k) * 3 + 2] = c.b; } } f.setAttribute('color', new THREE.BufferAttribute(cl, 3)); out.push(f);
  };
  // Placa extruida con perfil alar: contorno en planta por estaciones [x, zBorde, cuerda, y]
  const wing = (st, th, ang, col) => {
    const pos = [], q = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const R = st.map(([x, z, c, y]) => [[x, y + th * .6, z], [x, y + th + Math.sin(ang) * c * .45, z - c * .45], [x, y + Math.sin(ang) * c + th * .3, z - c], [x, y + Math.sin(ang) * c, z - c], [x, y - th * .5 + Math.sin(ang) * c * .3, z - c * .45]]);
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 5; k++) q(R[i][k], R[i + 1][k], R[i + 1][(k + 1) % 5], R[i][(k + 1) % 5]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return GP.paint(g, col);
  };
  const plate = (pts, x, t, col) => { // placa vertical en el plano z-y
    const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(-p[0], p[1]) : s.moveTo(-p[0], p[1])); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(x - t / 2, 0, 0); return GP.paint(g, col);
  };
  // Chasis y morro
  loft([[2.62, .085, .2, .29, 2.4, 0], [2.3, .125, .2, .39, 2.5, 0], [1.75, .185, .2, .53, 2.8, 0], [1.1, .25, .15, .63, 3, 0], [.6, .33, .11, .675, 3.2, 0], [.1, .37, .09, .63, 3.4, 0], [-.4, .37, .09, .66, 3, 0], [-1, .3, .09, .6, 2.6, 0], [-1.7, .17, .12, .46, 2.4, 0], [-2.2, .08, .2, .36, 2.2, 0]],
    (x, y, z) => y < .2 && z < 1.6 ? K : z > 2.28 ? D : (z < 1.5 && z > .55 && y > .5 && Math.abs(x) < .06) ? D : z > 90 ? K : A);
  // Capó motor con toma de aire
  loft([[-.36, .135, .66, .985, 2.3, 0], [-.6, .155, .55, .975, 2.3, 0], [-1, .15, .45, .86, 2.2, 0], [-1.5, .1, .36, .69, 2.1, 0], [-2.1, .035, .3, .47, 2, 0]], (x, y, z) => z > 90 ? '#050506' : z > -.42 ? D : z < -1.25 + (y - .5) * .8 ? B : A);
  // Pontones
  for (const s of [1, -1]) {
    loft([[.42, .19, .3, .6, 4, .55], [.2, .235, .2, .62, 3.6, .565], [-.3, .25, .12, .58, 3, .55], [-.9, .2, .09, .45, 2.6, .47], [-1.4, .12, .08, .31, 2.3, .34], [-1.75, .05, .08, .2, 2, .26]], (x, y, z) => z > 90 ? '#050506' : y < .22 ? K : z < -.35 - (y - .3) * 1.4 ? B : (y < .33 && z < .3) ? D : A, s);
    out.push(GP.box(.2, .012, .05, s * .42, .7, .6, K, 0, 0, s * .12), GP.box(.17, .075, .06, s * .56, .725, .6, A, s * -.1));          // retrovisores
    out.push(plate([[.95, .06], [.95, .3], [.5, .34], [.35, .08]], s * .7, .015, K2), plate([[1.15, .1], [1.05, .42], [.8, .42], [.75, .1]], s * .43, .015, K2)); // deflectores
    // Suspensión
    const arm = (a, b, r) => { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r, r, v.length(), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); out.push(GP.paint(g, K2)); };
    arm([s * .18, .47, 1.95], [s * .72, .47, 1.75], .016); arm([s * .2, .47, 1.45], [s * .72, .47, 1.75], .016); arm([s * .18, .25, 2], [s * .72, .22, 1.75], .016); arm([s * .22, .25, 1.4], [s * .72, .22, 1.75], .016); arm([s * .2, .5, 1.6], [s * .7, .24, 1.75], .02);
    arm([s * .14, .46, -1.35], [s * .66, .48, -1.65], .017); arm([s * .1, .42, -1.95], [s * .66, .48, -1.65], .017); arm([s * .16, .2, -1.3], [s * .66, .2, -1.65], .017); arm([s * .08, .22, -2], [s * .66, .2, -1.65], .017);
  }
  // Suelo y difusor
  { const s = new THREE.Shape(); [[1.05, .3], [.72, .74], [-1.05, .77], [-1.25, .52], [-1.9, .48], [-1.9, -.48], [-1.25, -.52], [-1.05, -.77], [.72, -.74], [1.05, -.3]].forEach((p, i) => i ? s.lineTo(p[1], p[0]) : s.moveTo(p[1], p[0])); const g = new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, .085, 0); out.push(GP.paint(g, K)); }
  out.push(GP.box(.94, .02, .5, 0, .15, -2.1, K, 0, .32)); for (const x of [-.45, -.22, 0, .22, .45]) out.push(GP.box(.015, .13, .46, x, .16, -2.08, K2));
  // Ala delantera: plano principal y placas laterales
  out.push(wing([[-.9, 2.42, .26, .1], [-.5, 2.62, .3, .085], [-.12, 2.7, .3, .12], [.12, 2.7, .3, .12], [.5, 2.62, .3, .085], [.9, 2.42, .26, .1]], .018, .06, K));
  for (const s of [1, -1]) { out.push(plate([[2.5, .06], [2.46, .2], [2.0, .3], [1.94, .06]], s * .915, .02, A), GP.box(.03, .14, .16, s * .11, .2, 2.5, K), GP.box(.16, .015, .4, s * .96, .065, 2.2, K)); }
  // Ala trasera
  for (const s of [1, -1]) out.push(plate([[-1.98, .42], [-1.95, .93], [-2.05, .97], [-2.42, .97], [-2.42, .62], [-2.2, .4]], s * .53, .018, (x, y) => y > .78 ? D : B)); out.push(plate([[-1.9, .3], [-2.05, .8], [-2.2, .8], [-2.12, .3]], 0, .03, K));
  out.push(wing([[-.53, -1.98, .25, .8], [0, -1.96, .27, .78], [.53, -1.98, .25, .8]], .022, .12, K));
  // Halo
  { const V = (x, y, z) => new THREE.Vector3(x, y, z), c = new THREE.CatmullRomCurve3([V(-.31, .72, -.42), V(-.33, .85, -.2), V(-.29, .885, .15), V(-.13, .885, .43), V(0, .88, .5), V(.13, .885, .43), V(.29, .885, .15), V(.33, .85, -.2), V(.31, .72, -.42)]); out.push(GP.paint(new THREE.TubeGeometry(c, hi ? 36 : 18, .028, hi ? 8 : 5), K2)); out.push(GP.paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, .88, .5), V(0, .76, .64), V(0, .64, .74)]), 6, .022, 6), K2)); }
  // Habitáculo, cámara y escape
  { const g = new THREE.CylinderGeometry(1, 1, .02, 20); g.scale(.25, 1, .42); g.translate(0, .655, .08); out.push(GP.paint(g, '#060607')); out.push(GP.box(.5, .1, .16, 0, .71, -.36, K2), GP.box(.26, .035, .07, 0, 1.03, -.52, D), GP.box(.03, .06, .06, 0, 1, -.52, K)); const e = new THREE.CylinderGeometry(.05, .06, .2, 10); e.rotateX(Math.PI / 2); e.translate(0, .42, -2.15); out.push(GP.paint(e, '#3a3632')); }
  const body = GP.merge(out);
  // Piloto
  const h = new THREE.SphereGeometry(.135, hi ? 20 : 10, hi ? 14 : 8); h.scale(.95, 1.02, 1.12); h.translate(0, .79, -.02);
  const helm = GP.merge([GP.paint(h, (x, y, z) => z > .035 && y > .765 && y < .835 ? '#0a0b10' : y > .87 ? B : Math.abs(x) < .035 ? D : (tm.a === '#17171b' ? D : A)), GP.box(.4, .14, .2, 0, .66, -.08, B)]);
  // Alerones móviles
  const ff = GP.merge([wing([[-.89, .02, .2, 0], [-.5, .08, .24, 0], [-.17, .1, .22, .02]], .014, .32, A), wing([[.17, .1, .22, .02], [.5, .08, .24, 0], [.89, .02, .2, 0]], .014, .32, A), wing([[-.89, -.13, .13, .08], [-.5, -.1, .15, .09], [-.2, -.08, .13, .1]], .012, .6, D), wing([[.2, -.08, .13, .1], [.5, -.1, .15, .09], [.89, -.13, .13, .08]], .012, .6, D)]);
  const rf = wing([[-.52, 0, .2, 0], [0, 0, .21, 0], [.52, 0, .2, 0]], .016, .62, A);
  return { body, helm, ff, rf };
};

GP.wheelGeos = function () {
  const pr = [[0, -.5], [.2, -.5], [.225, -.47], [.33, -.47], [.352, -.4], [.36, -.25], [.36, .25], [.352, .4], [.33, .47], [.225, .47], [.2, .5], [0, .5]].map(p => new THREE.Vector2(Math.max(.001, p[0]), p[1]));
  const g = new THREE.LatheGeometry(pr, 28); g.rotateZ(Math.PI / 2); const t = g.toNonIndexed(); t.computeVertexNormals(); GP.paint(t, (x, y, z) => { const r = Math.hypot(y, z); return r > .24 ? '#17181a' : r > .19 ? '#2c2e33' : '#0c0d0f'; });
  const bits = [t]; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const b = new THREE.BoxGeometry(.02, .15, .035); b.translate(s * .5, .11, 0); b.rotateX(i / 5 * Math.PI * 2); bits.push(GP.paint(b, '#6f757c')); }
  const ring = []; for (const s of [-1, 1]) { const r = new THREE.RingGeometry(.268, .3, 36, 1, 0, Math.PI * .8), r2 = new THREE.RingGeometry(.268, .3, 36, 1, Math.PI, Math.PI * .8); for (const q of [r, r2]) { q.rotateY(s * Math.PI / 2); q.translate(s * .478, 0, 0); ring.push(GP.paint(q, '#fff')); } }
  return { wheel: GP.merge(bits), ring: GP.merge(ring) };
};

GP.numTex = function (n, col) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = 'italic 900 92px "Saira Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(n, 62, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};

// Conjunto de coches en escena
GP.CarSet = class {
  constructor(scene, cars, env) {
    const K0 = '#16171b';
    this.g = []; this.cars = cars; const mat = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .25, roughness: .3, envMapIntensity: env || 1, side: THREE.DoubleSide }); const cache = {}, rub = this.rub = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .1 });
    cars.forEach(c => {
      const hi = !!c.me, k = c.team + (hi ? 'h' : ''), G = cache[k] || (cache[k] = GP.carGeo(GP.TEAMS[c.team], hi)), o = new THREE.Group(), tm = GP.TEAMS[c.team], add = (g, p) => { const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = hi; (p || o).add(m); return m; };
      const body = add(G.body), helm = add(G.helm), ff = add(G.ff), rf = add(G.rf); ff.position.set(0, .125, 2.37); rf.position.set(0, .855, -2.2);
      const nm = new THREE.MeshStandardMaterial({ map: GP.numTex(c.num, tm.ink === '#ffffff' ? '#ffffff' : '#101114'), transparent: true, roughness: .4, polygonOffset: true, polygonOffsetFactor: -2 }), pl = new THREE.PlaneGeometry(.26, .26), n1 = new THREE.Mesh(pl, nm); n1.rotation.set(-1.375, 0, 0); n1.position.set(0, .492, 1.98); o.add(n1);
      for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3), nm); m.position.set(s * .163, .74, -.78); m.rotation.y = s * Math.PI / 2; m.rotation.x = 0; o.add(m); }
      let wh = null; if (hi) { wh = new THREE.Group(); wh.position.set(0, .7, .36); wh.rotation.x = -.35; const wg = add(GP.merge([GP.box(.24, .1, .025, 0, 0, 0, K0), GP.box(.05, .15, .04, .135, -.01, 0, '#2b2d33'), GP.box(.05, .15, .04, -.135, -.01, 0, '#2b2d33'), GP.box(.11, .05, .005, 0, .018, -.015, '#8fe3ff'), ...[-.085, .085].map((x, i) => GP.box(.018, .018, .01, x, .025, -.015, i ? '#ffd21f' : '#e3202c')), ...[-.05, 0, .05].map(x => GP.box(.014, .014, .01, x, -.032, -.015, '#4fe08a'))]), wh); wg.receiveShadow = false; o.add(wh); wh = wg; }
      scene.add(o); this.g.push({ wh, o, body, helm, ff, rf, roll: 0, pitch: 0, spin: 0, h: 0, nums: nm });
    });
    const W = GP.wheelGeos(), n = cars.length * 4; this.wheels = new THREE.InstancedMesh(W.wheel, rub, n); this.wheels.castShadow = true; this.rings = new THREE.InstancedMesh(W.ring, new THREE.MeshBasicMaterial({ vertexColors: true }), n);
    this.lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, .1, .03), new THREE.MeshBasicMaterial({ toneMapped: false }), cars.length);
    for (const m of [this.wheels, this.rings, this.lamps]) { m.frustumCulled = false; scene.add(m); } const c = new THREE.Color('#f00'); for (let i = 0; i < n; i++) this.rings.setColorAt(i, c); for (let i = 0; i < cars.length; i++) this.lamps.setColorAt(i, c);
    this.M = new THREE.Matrix4(); this.A = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
  }
  update(dt, time, hideHelm) {
    this.cars.forEach((c, i) => {
      const g = this.g[i], sl = c.slope || 0, sh = c.surf > 1 ? .014 : c.surf === 1 ? .008 : .0025, sp = Math.min(1, Math.abs(c.v) / 60);
      const lg = c.me ? (c.lg || 0) : c.v * c.v * (c.rkv || 0);
      g.roll += (GP.clamp(lg * .0008, -.035, .035) - g.roll) * Math.min(1, dt * 8); g.pitch += (GP.clamp(-c.a * .0007, -.02, .035) - g.pitch) * Math.min(1, dt * 8); g.spin = (g.spin + c.v * dt / .36) % (Math.PI * 200);
      const jig = Math.sin(time * 61 + i) * sh * sp; g.o.position.set(c.x, c.y + jig * .6, c.z); g.o.rotation.set(-Math.atan(sl) + g.pitch, c.psi, g.roll + jig * .3, 'YXZ');
      g.ff.rotation.x = c.aero * .3; g.rf.rotation.x = c.aero * .6; g.o.updateMatrix(); this.M.compose(this.v.set(c.x, c.y, c.z), this.q.setFromEuler(this.e.set(-Math.atan(sl), c.psi, 0, 'YXZ')), this.s.set(1, 1, 1));
      const st = -c.steer * GP.clamp(.42 - Math.abs(c.v) * .005, .05, .42);
      for (let w = 0; w < 4; w++) {
        const fr = w < 2, sx = w % 2 ? 1 : -1; this.q.setFromEuler(this.e.set(g.spin, fr ? st : 0, 0, 'YXZ')); this.A.compose(this.v.set(sx * (fr ? .8 : .77), .36, fr ? 1.75 : -1.65), this.q, this.s.set(fr ? .3 : .39, 1, 1)); this.A.premultiply(this.M); this.wheels.setMatrixAt(i * 4 + w, this.A); this.rings.setMatrixAt(i * 4 + w, this.A);
        if (g.ty !== c.tyre) this.rings.setColorAt(i * 4 + w, this.c.set(GP.TYRES[c.tyre].col));
      }
      if (g.ty !== c.tyre) { g.ty = c.tyre; this.rings.instanceColor.needsUpdate = true; }
      this.A.makeTranslation(0, .3, -2.36).premultiply(this.M); this.lamps.setMatrixAt(i, this.A); const on = (c.pit || c.brk > .1) ? (Math.sin(time * 25) > 0 ? 1 : .1) : .22; this.lamps.setColorAt(i, this.c.setRGB(3 * on, .05 * on, .05 * on));
      if (g.wh) g.wh.rotation.z = c.steer * 1.5; if (c.me) { g.helm.visible = !hideHelm; }
    });
    this.wheels.instanceMatrix.needsUpdate = this.rings.instanceMatrix.needsUpdate = this.lamps.instanceMatrix.needsUpdate = this.lamps.instanceColor.needsUpdate = true;
  }
};
