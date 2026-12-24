// Geometría del circuito: muestreo, curvatura, trazada ideal, velocidades y muros
GP.buildTrack = function (def) {
  const C = GP.C, P = def.pts, n = P.length, raw = [];
  // 1. Redondear vértices
  const fil = P.map((B, i) => {
    const A = P[(i + n - 1) % n], D = P[(i + 1) % n];
    const ux = B[0] - A[0], uz = B[1] - A[1], vx = D[0] - B[0], vz = D[1] - B[1];
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    const u = [ux / lu, uz / lu], v = [vx / lv, vz / lv];
    const cr = u[0] * v[1] - u[1] * v[0], phi = Math.atan2(cr, u[0] * v[0] + u[1] * v[1]);
    const T = Math.min(B[2] * Math.tan(Math.abs(phi) / 2), Math.min(lu, lv) * .49);
    return { B, u, v, phi, T, r: T / Math.tan(Math.abs(phi) / 2) };
  });
  fil.forEach((f, i) => {
    const s = Math.sign(f.phi), p0 = [f.B[0] - f.u[0] * f.T, f.B[1] - f.u[1] * f.T];
    const c = [p0[0] - f.u[1] * s * f.r, p0[1] + f.u[0] * s * f.r];
    const m = Math.max(3, Math.ceil(Math.abs(f.phi) * f.r / 1.5)), a0 = Math.atan2(p0[1] - c[1], p0[0] - c[0]);
    for (let k = 0; k <= m; k++) { const a = a0 + f.phi * k / m; raw.push([c[0] + Math.cos(a) * f.r, c[1] + Math.sin(a) * f.r]); }
    const g = fil[(i + 1) % n], q0 = [f.B[0] + f.v[0] * f.T, f.B[1] + f.v[1] * f.T], q1 = [g.B[0] - g.u[0] * g.T, g.B[1] - g.u[1] * g.T];
    const l = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]), k2 = Math.floor(l / 1.5);
    for (let k = 1; k < k2; k++) raw.push([q0[0] + (q1[0] - q0[0]) * k / k2, q0[1] + (q1[1] - q0[1]) * k / k2]);
  });
  // 2. Remuestrear a paso constante y suavizar
  const resample = (pts, step) => {
    const M = pts.length, cum = [0];
    for (let i = 0; i < M; i++) { const a = pts[i], b = pts[(i + 1) % M]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = cum[M], N = Math.round(L / step), out = []; let j = 0;
    for (let i = 0; i < N; i++) {
      const d = L * i / N; while (cum[j + 1] < d) j++;
      const f = (d - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]), a = pts[j], b = pts[(j + 1) % M];
      out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
    return { out, L };
  };
  let pts = resample(raw, 2).out;
  for (let k = 0; k < 14; k++) pts = pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  let R = resample(pts, 2), st = 0, bd = 1e9;
  R.out.forEach((p, i) => { const d = Math.hypot(p[0] - def.start[0], p[1] - def.start[1]); if (d < bd) { bd = d; st = i; } });
  const N = R.out.length, L = R.L, ds = L / N, F = () => new Float32Array(N), at = i => ((i % N) + N) % N;
  const T = { def, N, L, ds, at, px: F(), py: F(), pz: F(), tx: F(), tz: F(), nx: F(), nz: F(), k: F(), wl: F(), wr: F(), rl: F(), rk: F(), vt: F(), hw: def.hw, slope: F(), aero: new Uint8Array(N) };
  for (let i = 0; i < N; i++) { const p = R.out[(i + st) % N]; T.px[i] = p[0]; T.pz[i] = p[1]; }
  for (let i = 0; i < N; i++) {
    const a = at(i - 1), b = at(i + 1), dx = T.px[b] - T.px[a], dz = T.pz[b] - T.pz[a], l = Math.hypot(dx, dz);
    T.tx[i] = dx / l; T.tz[i] = dz / l; T.nx[i] = -dz / l; T.nz[i] = dx / l;
  }
  const smooth = (A, it) => { for (let k = 0; k < it; k++) { const B = A.slice(); for (let i = 0; i < N; i++) A[i] = (B[at(i - 1)] + 2 * B[i] + B[at(i + 1)]) / 4; } };
  for (let i = 0; i < N; i++) { const a = at(i - 2), b = at(i + 2); T.k[i] = ((T.tx[b] - T.tx[a]) * T.nx[i] + (T.tz[b] - T.tz[a]) * T.nz[i]) / (4 * ds); }
  smooth(T.k, 6);
  // 3. Altura
  const H = def.hgt;
  for (let i = 0; i < N; i++) {
    const f = i / N; let j = H.length - 1; while (H[j][0] > f) j--;
    const a = H[j], b = H[(j + 1) % H.length], e = b[0] > a[0] ? b[0] : b[0] + 1, q = (f - a[0]) / (e - a[0]);
    T.py[i] = a[1] + (b[1] - a[1]) * (1 - Math.cos(q * Math.PI)) / 2;
  }
  smooth(T.py, 60);
  for (let i = 0; i < N; i++) T.slope[i] = (T.py[at(i + 2)] - T.py[at(i - 2)]) / (4 * ds);
  // 4. Muros: escapatoria amplia por fuera de las curvas, sin pisar otros tramos
  const wall = (side, W) => {
    for (let i = 0; i < N; i++) {
      let big = 0; for (let j = -40; j <= 14; j += 3) { const kk = T.k[at(i + j)] * -side; if (kk > big) big = kk; }
      W[i] = def.hw + def.run + Math.min(1, big / .016) * (def.theme === 'night' ? 3.5 : 11);
    }
    smooth(W, 60);
    for (let i = 0; i < N; i++) {
      if (T.k[i] * side > .002) W[i] = Math.min(W[i], Math.max(def.hw + 1.6, 1 / (T.k[i] * side) - 3));
      for (let j = 0; j < N; j += 2) {
        const sep = Math.min(Math.abs(i - j), N - Math.abs(i - j)) * ds; if (sep < 70) continue;
        const dx = T.px[j] - T.px[i], dz = T.pz[j] - T.pz[i], al = dx * T.tx[i] + dz * T.tz[i], pr = (dx * T.nx[i] + dz * T.nz[i]) * side;
        if (Math.abs(al) < 14 && pr > 0) W[i] = Math.min(W[i], Math.max(def.hw + 1.6, pr / 2 - 2));
      }
    }
    const B = W.slice(); for (let i = 0; i < N; i++) for (let j = -6; j <= 6; j++) W[i] = Math.min(W[i], B[at(i + j)]);
    smooth(W, 25);
  };
  wall(-1, T.wl); wall(1, T.wr);
  T.wrVis = T.wr.slice();
  T.u = s => s > L / 2 ? s - L : s; // coordenada relativa a meta
  for (let i = 0; i < N; i++) {
    const u = T.u(i * ds), e = C.pitIn - 20, z = C.pitEnd + 20;
    if (u > e - 30 && u < z + 30) {
      const f = Math.min(1, Math.min(u - e + 30, z + 30 - u) / 30); T.wrVis[i] += (24 - T.wrVis[i]) * f; T.wr[i] = T.wrVis[i];
      if (u > C.wallA && u < C.wallB) T.wr[i] = def.hw + 2.6;
    }
  }
  // 5. Trazada ideal: mínima flexión dentro de los límites, de grueso a fino
  const lim = def.hw - 1.35; let q = null;
  for (const S of [16, 8, 4, 2]) {
    const M = Math.floor(N / S), id = i => Math.min(N - 1, Math.round((((i % M) + M) % M) * N / M)), prev = q; q = new Float32Array(M);
    if (prev) for (let i = 0; i < M; i++) { const f = i / M * prev.length, a = Math.floor(f); q[i] = prev[a % prev.length] * (1 - f + a) + prev[(a + 1) % prev.length] * (f - a); }
    const X = i => T.px[id(i)] + T.nx[id(i)] * q[((i % M) + M) % M], Z = i => T.pz[id(i)] + T.nz[id(i)] * q[((i % M) + M) % M];
    for (let it = 0; it < 500; it++) for (let i = 0; i < M; i++) {
      const x = (4 * (X(i - 1) + X(i + 1)) - X(i - 2) - X(i + 2)) / 6, z = (4 * (Z(i - 1) + Z(i + 1)) - Z(i - 2) - Z(i + 2)) / 6, j = id(i);
      const v = (x - T.px[j]) * T.nx[j] + (z - T.pz[j]) * T.nz[j]; q[i] = Math.max(-lim, Math.min(lim, v));
    }
  }
  for (let i = 0; i < N; i++) { const f = i / N * q.length, a = Math.floor(f); T.rl[i] = q[a % q.length] * (1 - f + a) + q[(a + 1) % q.length] * (f - a); }
  smooth(T.rl, 12);
  // 6. Curvatura y velocidad objetivo sobre la trazada
  const rx = i => T.px[at(i)] + T.nx[at(i)] * T.rl[at(i)], rz = i => T.pz[at(i)] + T.nz[at(i)] * T.rl[at(i)];
  for (let i = 0; i < N; i++) {
    const h = 3, ax = rx(i) - rx(i - h), az = rz(i) - rz(i - h), bx = rx(i + h) - rx(i), bz = rz(i + h) - rz(i);
    T.rk[i] = Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2);
  }
  smooth(T.rk, 5);
  const A = C.mu * C.g, B = C.mu * C.cl;
  for (let i = 0; i < N; i++) { const kk = Math.abs(T.rk[i]) * 1.04; T.vt[i] = kk <= B * 1.02 ? 97 : Math.min(97, Math.sqrt(A / (kk - B))); }
  for (let i = 2 * N; i >= 0; i--) {
    const a = at(i), v = T.vt[at(i + 1)], cap = C.mu * (C.g + C.cl * v * v), lat = v * v * Math.abs(T.rk[a]);
    const br = C.brake * .8 * Math.sqrt(Math.max(.06, 1 - (lat / cap) ** 2)) * cap + C.dragZ * v * v;
    T.vt[a] = Math.min(T.vt[a], Math.sqrt(v * v + 2 * br * ds));
  }
  // 7. Zonas de aerodinámica en recta (alas abiertas)
  let run = 0; const flat = i => T.vt[at(i)] > 78 && Math.abs(T.rk[at(i)]) < .0022;
  for (let i = 0; i < 2 * N; i++) { if (flat(i)) run++; else { if (run * ds > 200) for (let j = i - run + 8; j < i; j++) T.aero[at(j)] = 1; run = 0; } }
  // 8. Consultas
  T.pos = (s, lat, o) => {
    const f = ((s % L) + L) % L / ds, i = Math.floor(f) % N, j = (i + 1) % N, g = f - Math.floor(f);
    const nx = T.nx[i] + (T.nx[j] - T.nx[i]) * g, nz = T.nz[i] + (T.nz[j] - T.nz[i]) * g;
    o.x = T.px[i] + (T.px[j] - T.px[i]) * g + nx * lat; o.z = T.pz[i] + (T.pz[j] - T.pz[i]) * g + nz * lat;
    o.y = T.py[i] + (T.py[j] - T.py[i]) * g; o.psi = Math.atan2(nz, -nx); o.i = i; o.slope = T.slope[i]; return o;
  };
  T.val = (A, s) => { const f = ((s % L) + L) % L / ds, i = Math.floor(f) % N, g = f - Math.floor(f); return A[i] + (A[(i + 1) % N] - A[i]) * g; };
  T.project = (x, z, hint, o) => {
    let b = hint, d = 1e12; const w = hint < 0 ? N : 24; if (hint < 0) hint = 0;
    for (let j = -w; j <= w; j++) { const i = at(hint + j), e = (x - T.px[i]) ** 2 + (z - T.pz[i]) ** 2; if (e < d) { d = e; b = i; } }
    const dx = x - T.px[b], dz = z - T.pz[b], al = dx * T.tx[b] + dz * T.tz[b];
    o.i = b; o.s = (((b * ds + al) % L) + L) % L; o.lat = dx * T.nx[b] + dz * T.nz[b]; return o;
  };
  T.wrap = d => d > L / 2 ? d - L : d < -L / 2 ? d + L : d;
  return T;
};
