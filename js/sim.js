// Simulación de carrera, independiente de los gráficos.
// Convenio: psi = rumbo, avance (sin, cos); lat > 0 y steer > 0 = derecha.
GP.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
GP.sstep = (a, b, x) => { x = GP.clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

GP.Sim = class {
  constructor(track, o) { // o: team, laps, level, grid, tyre, mode ('race'|'trial')
    this.T = track; this.o = o; this.ev = []; this.t = 0; this.state = 'grid'; this.lights = 0; this.lt = 0;
    this.goAt = 5.6 + Math.random() * 1.6; this.hist = []; this.ht = 0; this.rewinds = 3; this.leaderDone = false; this.finishN = 0; this.fastest = null;
    this.stopRule = o.mode === 'race' && o.laps >= 5; this.wearK = 1 / (track.L * Math.max(3, o.laps) * .62);
    const lv = GP.LEVELS[o.level], cars = []; this.lv = lv;
    GP.TEAMS.forEach((tm, ti) => tm.d.forEach((d, di) => {
      const me = ti === o.team && di === 0; if (o.mode === 'trial' && !me) return;
      cars.push({
        id: cars.length, me, team: ti, name: me ? 'Tú' : d[0], code: me ? 'TÚ' : d[1], num: d[2],
        rate: 1 + (Math.sin(ti * 37.7 + di * 11.3 + 2) * .011) - ti * .0009 + (Math.random() - .5) * .008, aggr: .4 + Math.random() * .6,
        x: 0, y: 0, z: 0, psi: 0, v: 0, vy: 0, r: 0, s: 0, lat: 0, i: 0, prog: 0, off: 0, offV: 0, steer: 0, thr: 0, brk: 0, slip: 0, a: 0,
        bat: .8, boost: false, ovt: false, aero: 0, aeroReq: false, tow: 0, tyre: 'M', wear: 0, used: 'M', stops: 0, dmg: 0, surf: 0,
        pit: 0, pitReq: false, pitT: 0, pitDur: 0, next: 'H', pitLap: -1, lap: 0, lapT: 0, last: 0, best: 0, laps: [], inval: false,
        done: 0, total: 0, pen: 0, pos: 1, gap: 0, marks: [], hold: 0, react: 0, gear: 1, rpm: 4000, shiftT: 0, off_t: 0, hit: 0, launch: 1
      });
    }));
    this.cars = cars; this.me = cars.find(c => c.me);
    let order = cars.filter(c => !c.me).sort((a, b) => b.rate - a.rate);
    const gp = o.mode === 'trial' ? 0 : [0, 10, 21][o.grid]; order.splice(gp, 0, this.me);
    order.forEach((c, i) => {
      c.pos = i + 1; c.prog = o.mode === 'trial' ? -220 : -(10 + i * 8); c.s = c.prog + track.L; c.lat = o.mode === 'trial' ? 0 : (i % 2 ? 3 : -3);
      c.tyre = c.me ? o.tyre : (o.laps <= 4 ? 'S' : Math.random() < .55 ? 'M' : 'S'); c.used = c.tyre; c.next = c.tyre === 'H' ? 'M' : o.laps > 7 ? 'H' : c.tyre === 'M' ? 'S' : 'M';
      if (this.stopRule && !c.me) c.pitLap = GP.clamp(Math.round(o.laps * (c.tyre === 'S' ? .36 : .52) + (Math.random() - .5) * 2), 1, o.laps - 2);
      c.off = c.lat - track.val(track.rl, c.s); this.place(c); c.react = .16 + Math.random() * .22;
    });
    this.order = order; this.boxes = -165;
    if (o.mode === 'trial') { this.state = 'race'; this.me.v = 60; this.me.launch = 0; this.me.gear = 6; }
  }
  boxU(c) { return this.boxes + c.id * 14; }
  place(c) { const p = this.T.pos(c.s, c.lat, this._p || (this._p = {})); c.x = p.x; c.z = p.z; c.y = p.y; c.psi = p.psi; c.i = p.i; }
  tyreGrip(c) { const w = c.wear; return GP.TYRES[c.tyre].grip * (1 - .05 * w - .16 * Math.max(0, w - .75) * 2) * (1 - .1 * c.dmg); }
  emit(t, d) { this.ev.push(Object.assign({ t }, d)); }

  step(dt, inp) {
    this.t += dt; const T = this.T;
    if (this.state === 'grid') {
      this.lt += dt; const n = Math.min(5, Math.floor(this.lt)); if (n > this.lights) { this.lights = n; this.emit('light', { n }); }
      this.me.thr = inp.thr;
      if (this.lt >= this.goAt) { this.state = 'race'; this.lights = 0; this.t = 0; this.me.react = 0; this.me.launch = this.me.hold ? .72 : -1; this.emit('go'); }
      return;
    }
    if (this.o.mode === 'race' && this.state === 'race') {
      this.ht += dt; if (this.ht > .25) { this.ht = 0; this.hist.push(this.snap()); if (this.hist.length > 48) this.hist.shift(); }
    }
    for (const c of this.cars) {
      const s0 = c.s;
      if (c.pit) this.stepPit(c, dt); else if (c.me && !c.done) this.stepPlayer(c, dt, inp); else if (c.me) this.stepPlayer(c, dt, this.auto(c, .8)); else this.stepAI(c, dt);
      this.progress(c, s0, dt);
    }
    if (this.cars.length > 1) { this.contacts(); this.rank(); }
  }

  // ---------- Física del jugador ----------
  surface(c) {
    const T = this.T, a = Math.abs(c.lat), hw = T.hw; if (a <= hw + .3) return 0; if (a <= hw + 1.5) return 1;
    const u = T.u(c.s); if (c.lat > 0 && u > GP.C.pitIn && u < GP.C.pitEnd) return 0;
    if (T.def.theme === 'night') return 4;
    return T.gravel && T.gravel(c.i, c.lat) ? 3 : 2;
  }
  stepPlayer(c, dt, inp) {
    const T = this.T, C = GP.C, sf = c.surf = this.surface(c);
    const mu = C.mu * [1, .97, .56, .5, .9][sf] * this.tyreGrip(c), v = Math.max(0, c.v), v2 = v * v;
    // Aerodinámica activa: abierta en zona recta, se cierra al frenar o al salir
    const zone = T.aero[c.i] && !c.done; if (inp.brk > .1 || !zone) c.aeroReq = false; else if (inp.aero) c.aeroReq = !c.aeroReq;
    c.aero += GP.clamp((c.aeroReq ? 1 : 0) - c.aero, -dt * 6, dt * 3.5);
    const cl = C.cl + (C.clX - C.cl) * c.aero, drag = (C.dragZ + (C.dragX - C.dragZ) * c.aero) * (1 - .3 * c.tow);
    const cap = mu * (C.g + cl * v2);
    const steer = inp.steer, thr = inp.thr, brk = inp.brk;
    const kFull = Math.min(.12, cap / Math.max(1, v2) * 1.07 + .0012);
    // Salida: reaccionar tras apagarse los semáforos evita que patine
    if (c.launch < 0) { c.react += dt; if (thr > .4) { c.launch = 1; this.emit('react', { v: c.react }); } if (this.t > 2) c.launch = 1; }
    const lm = this.t < 2.2 && c.launch > 0 ? c.launch : 1;
    // Longitudinal
    let P = C.P; c.boost = false;
    if (inp.boost && thr > .3 && c.bat > .01 && v > 25) { c.boost = true; P += C.Pb + (c.ovt ? C.Po : 0); c.bat = Math.max(0, c.bat - dt * .062); }
    else if (brk > .1 && v > 15) c.bat = Math.min(1, c.bat + dt * .075); else c.bat = Math.min(1, c.bat + dt * (thr < .3 && v > 15 ? .028 : .006));
    let at = 0; const tr = cap * C.trac * lm;
    if (c.shiftT > 0) c.shiftT -= dt;
    // Marcha larga a poca velocidad: el motor no empuja
    const eff = c.gear > 1 ? GP.clamp((v / GP.GEARS[c.gear] / .62) ** 1.7, .1, 1) : 1, cut = (c.shiftT > 0 ? .55 : 1) * eff, lim = c.limiter ? 0 : 1;
    if (c.v < 1 && brk > .1 && thr < .1) at = c.v > -7 ? -5 * brk : 0;
    else { at = thr > 0 ? Math.min(P * thr * cut * lim / Math.max(v, 4), tr * thr * lim * eff) : -1.4 - .012 * v; if (c.v < 0) at = thr * 9 + 2; at -= brk * cap * C.brake; }
    const use = Math.min(1, Math.abs(at) / cap);
    const latCap = cap * Math.sqrt(Math.max(.18, 1 - (use * .82) ** 2));
    // Giro
    let rt = steer * kFull * c.v; const sl = c.vy / Math.max(8, v); rt += sl * 2.2;
    c.r += (rt - c.r) * Math.min(1, dt * 10);
    const ay = GP.clamp(c.r * c.v - c.vy * 9, -latCap, latCap);
    const sat = Math.abs(c.r * c.v) / Math.max(1, latCap);
    c.slip += (GP.clamp(Math.abs(sl) * 5 + Math.max(0, sat - .97) * 2 + (use > .97 && v > 12 && brk > .9 ? .25 : 0) + (lm < 1 && thr > .5 ? .6 : 0), 0, 1) - c.slip) * Math.min(1, dt * 12);
    let ax = at - drag * v2 * Math.sign(c.v) - .035 * Math.abs(ay) - T.slope[c.i] * C.g * .8;
    if (sf === 2) ax -= Math.min(4, v * .25); if (sf === 3) ax -= Math.min(11, v * .6);
    const v0 = c.v; c.v += (ax + c.r * c.vy) * dt; c.vy += (ay - c.r * c.v) * dt;
    if (Math.abs(c.v) < .3 && thr < .05 && (brk < .05)) c.v = 0; if (v0 > 0 && c.v < 0 && thr > 0) c.v = 0;
    if (Math.abs(c.v) < 3) c.vy *= .8;
    c.a = ax; c.lg = ay; c.psi -= c.r * dt; const sn = Math.sin(c.psi), cs = Math.cos(c.psi);
    c.x += (sn * c.v - cs * c.vy) * dt; c.z += (cs * c.v + sn * c.vy) * dt;
    c.steer = steer; c.thr = thr; c.brk = brk;
    c.wear += Math.abs(c.v) * dt * this.wearK * GP.TYRES[c.tyre].wear * (this.o.mode === 'trial' ? 0 : 1) * (1 + c.slip * 1.2);
    // Posición en pista y muros
    const p = T.project(c.x, c.z, c.i, this._q || (this._q = {})); c.i = p.i; c.s = p.s; c.lat = p.lat;
    const L = (c.lat > 0 ? T.wr : T.wl)[c.i] - 1.05, u = T.u(c.s);
    if (c.lat > T.hw + 2 && u > C.pitLane - 45 && u < C.wallA && !c.done && this.o.mode === 'race') { c.pit = 1; c.pitFrom = c.lat; c.pitU = u; this.emit('pitin', { c }); }
    else if (Math.abs(c.lat) > L) {
      const sd = Math.sign(c.lat), d = c.lat - sd * L; c.x -= T.nx[c.i] * d; c.z -= T.nz[c.i] * d; c.lat = sd * L;
      const vx = sn * c.v - cs * c.vy, vz = cs * c.v + sn * c.vy; let vn = (vx * T.nx[c.i] + vz * T.nz[c.i]) * sd, vt = vx * T.tx[c.i] + vz * T.tz[c.i];
      if (vn > 0) {
        if (vn > 2) { this.emit('wall', { f: vn, sd }); if (vn > 9) c.dmg = Math.min(1, c.dmg + (vn - 7) * .03); }
        vt *= 1 - Math.min(.7, vn * .035 + .003); vn *= -.22;
        const nx = T.tx[c.i] * vt + T.nx[c.i] * vn * sd, nz = T.tz[c.i] * vt + T.nz[c.i] * vn * sd;
        const tp = Math.atan2(T.tx[c.i], T.tz[c.i]); let e = tp - c.psi; e = Math.atan2(Math.sin(e), Math.cos(e)); if (Math.abs(e) < 1.6) c.psi += e * Math.min(.5, .1 + vn * -.06);
        const S = Math.sin(c.psi), K = Math.cos(c.psi); c.v = nx * S + nz * K; c.vy = -nx * K + nz * S; c.r *= .4;
      }
    }
    const f = p.s / T.ds; c.y = T.val(T.py, c.s) + (sf === 1 ? .03 + .02 * Math.sin(c.s * 4) : 0);
    this.offTrack(c, dt); this.gears(c, dt, inp);
  }
  offTrack(c, dt) {
    if (Math.abs(c.lat) > this.T.hw + 2.1 && c.surf >= 2) { c.off_t += dt; if (c.off_t > .25 && !c.inval) { c.inval = true; if (this.o.mode === 'trial') this.emit('limits'); } } else c.off_t = 0;
  }
  gears(c, dt, inp) {
    const top = GP.GEARS, v = Math.max(0, c.v);
    const man = c.me && !c.done && !c.pit;
    if (man) { if (inp.up && c.gear < 8) { c.gear++; c.shiftT = .05; this.emit('shift', { up: 1 }); } if (inp.dn && c.gear > 1 && v < top[c.gear - 1] * 1.03) { c.gear--; this.emit('shift', {}); } }
    else if (c.shiftT <= 0) { if (v > top[c.gear] * .965 && c.gear < 8) { c.gear++; c.shiftT = .05; if (c.me) this.emit('shift', { up: 1 }); } else if (c.gear > 1 && v < top[c.gear - 1] * .82) { c.gear--; if (c.me) this.emit('shift', {}); } }
    c.limiter = man && v >= top[c.gear]; const q = v / top[c.gear];
    let rp = 4200 + 8000 * Math.max(q, c.v < 8 ? c.thr * .75 : 0); if (man && q < .55) c.limiter = false;
    c.rpm += (Math.min(12600, rp) - c.rpm) * Math.min(1, dt * 18);
  }
  // Conductor automático: persigue la trazada y respeta la velocidad objetivo
  auto(c, f) {
    const T = this.T, v = Math.max(3, c.v), Ld = 7 + .34 * v, p = T.pos(c.s + Ld, T.val(T.rl, c.s + Ld), this._a || (this._a = {}));
    let al = Math.atan2(p.x - c.x, p.z - c.z) - c.psi; al = Math.atan2(Math.sin(al), Math.cos(al));
    const mu = GP.C.mu * this.tyreGrip(c), cap = mu * (GP.C.g + GP.C.cl * v * v), kF = Math.min(.12, cap / (v * v) * 1.07 + .0012);
    const vt = T.val(T.vt, c.s + v * .06) * f * Math.sqrt(this.tyreGrip(c)) * .985, e = c.v - vt;
    return { steer: GP.clamp(-2 * Math.sin(al) / Ld / kF, -1, 1), thr: e < 0 ? Math.min(1, -e * .7 + .1) : 0, brk: e > .4 ? Math.min(1, (e - .4) * .3) : 0, boost: false, aero: true };
  }

  // ---------- Rivales ----------
  stepAI(c, dt) {
    const T = this.T, C = GP.C, lv = this.lv, L = T.L;
    if (this.t < c.react && !c.done) return;
    const k = T.val(T.rk, c.s), rl = T.val(T.rl, c.s), lim = T.hw - 1.15, tg = this.tyreGrip(c), slow = c.done ? .75 : 1;
    let vt = T.val(T.vt, c.s) * lv.c * c.rate * Math.sqrt(tg) * slow * (1 - Math.min(.05, Math.abs(c.off) * Math.abs(k) * 1.1));
    let cap = 1e9, want = null, side = 0, near = null, nd = 1e9; c.tow = 0;
    for (const o of this.cars) {
      if (o === c || o.pit) continue; const d = T.wrap(o.s - c.s); if (d < -8 || d > 75) continue; const dl = o.lat - c.lat;
      if (d > 5 && d < 45 && Math.abs(dl) < 2) c.tow = Math.max(c.tow, 1 - d / 45);
      if (Math.abs(d) < 6.6 && Math.abs(dl) < 2.5 && Math.abs(dl) < 2.45) { side += (dl > 0 || (dl === 0 && c.id > o.id) ? -1 : 1) * (2.5 - Math.abs(dl)); if (d > 4.6 && Math.abs(dl) < 1.7) cap = Math.min(cap, o.v - 1.5); }
      if (d > 4 && Math.abs(dl) < 2.3 && d < nd) { nd = d; near = o; }
    }
    if (near) {
      const cl = c.v - near.v, look = 9 + c.v * .4;
      if (nd < look) {
        cap = Math.min(cap, Math.max(0, near.v + (nd - 6.6 - c.v * .05) * 1.5));
        if ((cl > -.6 || vt > near.v + 2) && c.v > 14 && Math.abs(k) < .014 * (.5 + c.aggr)) {
          const R = lim - near.lat, Lf = near.lat + lim; let sd = R > Lf ? 1 : -1; if (Math.min(R, Lf) > 2.6 && Math.abs(c.lat - near.lat) > .5) sd = Math.sign(c.lat - near.lat);
          want = GP.clamp(near.lat + sd * 2.75, -lim, lim) - rl;
        }
      }
    }
    // Mantener la línea lateral mientras haya alguien en paralelo; si no, volver a la trazada
    let tgt = want !== null ? want : side ? c.off + side * 1.6 : 0; tgt = GP.clamp(tgt, -lim - rl, lim - rl);
    const mx = (1.2 + Math.min(3.6, c.v * .06)) * (want !== null || side ? 1 : .55);
    c.offV += (GP.clamp((tgt - c.off) * 2.2, -mx, mx) - c.offV) * Math.min(1, dt * 5); c.off += c.offV * dt; c.off = GP.clamp(c.off, -lim - rl, lim - rl);
    // Longitudinal
    c.aero += GP.clamp((T.aero[c.i] && c.v < vt ? 1 : 0) - c.aero, -dt * 6, dt * 3.5);
    c.boost = c.ovt && c.bat > .05 && c.v > 45 && c.v < vt - 1; c.bat = GP.clamp(c.bat + dt * (c.boost ? -.06 : c.brk > 0 ? .07 : .008), 0, 1);
    const v = c.v, P = (C.P * lv.p * c.rate + (c.boost ? C.Pb : C.Pb * .22) * lv.p) * slow, dg = (C.dragZ + (C.dragX - C.dragZ) * c.aero) * (1 - .3 * c.tow);
    const grip = C.mu * tg * (C.g + C.cl * v * v), goal = Math.min(vt, cap); let a;
    if (v < goal) { a = Math.min(P / Math.max(v, 4), grip * C.trac * (this.t < 3 ? .92 : 1) * lv.p) - dg * v * v - T.slope[c.i] * 7.8; c.thr = 1; c.brk = 0; if (v + a * dt > goal) a = (goal - v) / dt; }
    else { a = Math.max(-grip * .95, (goal - v) / dt); c.thr = 0; c.brk = a < -6 ? Math.min(1, -a / grip) : 0; }
    c.a += (a - c.a) * .2; c.v = Math.max(0, v + a * dt); c.hit = Math.max(0, c.hit - dt);
    const kk = T.k[c.i], ds = c.v * dt / Math.max(.6, 1 - kk * c.lat); c.s = (c.s + ds) % L;
    const nl = T.val(T.rl, c.s) + c.off, dl = nl - c.lat; c.lat = nl;
    const p = T.pos(c.s, c.lat, this._p); c.x = p.x; c.y = p.y; c.z = p.z; c.i = p.i;
    const yaw = c.v > 2 ? -Math.atan2(dl, Math.max(.01, ds)) : 0; c.psi = p.psi + GP.clamp(yaw, -.3, .3);
    c.steer += (GP.clamp(k * 12, -1, 1) - c.steer) * .2; c.wear += c.v * dt * this.wearK * GP.TYRES[c.tyre].wear; this.gears(c, dt, {});
    if (this.stopRule && !c.done && c.stops === 0 && c.lap >= c.pitLap && c.lap < this.o.laps - 1) c.pitReq = true;
  }

  // ---------- Boxes ----------
  stepPit(c, dt) {
    const T = this.T, C = GP.C, u = T.u(c.s), b = this.boxU(c); let goal = C.pitV;
    if (c.pit === 1) {
      if (u < C.pitLane) goal = C.pitV + (C.pitLane - u) * .42; const d = b - u; goal = Math.min(goal, Math.sqrt(Math.max(0, 2 * 8 * d)) + .25);
      if (d < .15) { c.pit = 2; c.v = 0; c.pitT = 0; c.pitDur = 2 + Math.random() * .8 + c.dmg * 4; if (c.me) this.emit('box'); }
    } else if (c.pit === 2) {
      c.v = 0; c.a = 0; c.pitT += dt; if (c.pitT >= c.pitDur) { c.pit = 3; c.tyre = c.next; if (!c.used.includes(c.next)) c.used += c.next; c.wear = 0; c.dmg = 0; c.stops++; if (c.me) this.emit('release', { v: c.pitDur }); } return;
    } else if (u > C.pitOut) goal = 60;
    c.v += GP.clamp(goal - c.v, -34 * dt, 9 * dt); c.a = 0; c.s = (c.s + c.v * dt) % T.L; const n = T.u(c.s);
    let l = C.laneLat; if (c.pit === 1 && n < C.pitLane) { const a = c.pitU, q = GP.sstep(a, Math.max(a + 25, C.pitLane), n); l = c.pitFrom + (C.laneLat - c.pitFrom) * q; }
    if (c.pit !== 3) l += (C.boxLat - C.laneLat) * GP.sstep(b - 17, b - 3, n); if (c.pit === 3) l += (C.boxLat - C.laneLat) * (1 - GP.sstep(b + 1, b + 15, n));
    if (n > C.pitOut) l += (4.6 - C.laneLat) * GP.sstep(C.pitOut + 14, C.pitEnd, n);
    const dl = l - c.lat, ds = Math.max(.02, c.v * dt); c.lat = l; const p = T.pos(c.s, l, this._p); c.x = p.x; c.y = p.y; c.z = p.z; c.i = p.i; c.psi = p.psi - GP.clamp(Math.atan2(dl, ds), -.35, .35);
    c.vy = 0; c.r = 0; c.slip = 0; c.steer = 0; c.aero = 0; c.thr = c.pit === 3 ? .5 : 0; c.brk = 0; this.gears(c, dt, {});
    if (c.pit === 3 && n >= C.pitEnd) { c.pit = 0; c.pitReq = false; c.off = c.lat - T.val(T.rl, c.s); c.offV = 0; c.psi = p.psi; if (c.me) this.emit('pitout'); }
  }

  // ---------- Vueltas, clasificación y contactos ----------
  progress(c, s0, dt) {
    const T = this.T, d = T.wrap(c.s - s0), p0 = c.prog; c.prog += d; c.lapT += dt;
    const u = T.u(c.s), u0 = T.u(s0), C = GP.C;
    if (c.pitReq && !c.pit && !c.done && u0 < C.pitIn && u >= C.pitIn && u < 0 && c.lap < this.o.laps - 1 && Math.abs(c.lat) < T.hw + 3) { c.pit = 1; c.pitFrom = c.lat; c.pitU = u; if (c.me) this.emit('pitin', { c }); }
    const m0 = Math.floor(p0 / 50), m1 = Math.floor(c.prog / 50); if (m1 > m0 && m1 >= 0) c.marks[m1] = this.t;
    if (u0 < -400 && u >= -400 && this.cars.length > 1) { // detección del modo adelantamiento
      const a = this.order[this.order.indexOf(c) - 1]; const was = c.ovt; c.ovt = !!a && !c.done && this.lapOf(c) >= 1 && c.gapA > 0 && c.gapA < 1;
      if (c.me && c.ovt) { c.bat = Math.min(1, c.bat + .15); this.emit('ovt'); }
    }
    const l0 = Math.floor(p0 / T.L), l1 = Math.floor(c.prog / T.L);
    if (l1 > l0 && l1 > c.lap - (l1 === 0 ? 1 : 0) && l1 >= 0) {
      if (l1 === 0) { if (this.o.mode === 'trial') c.lapT = 0; c.inval = false; return; }
      if (l1 <= c.lap) return; c.lap = l1; const lt = this.o.mode === 'race' && l1 === 1 ? this.t : c.lapT; c.last = lt; c.lapT = 0; c.laps = c.laps.concat(lt);
      const ok = !(this.o.mode === 'trial' && c.inval), pb = ok && (!c.best || lt < c.best); if (pb) c.best = lt;
      const fl = ok && (!this.fastest || lt < this.fastest.t); if (fl) this.fastest = { t: lt, id: c.id };
      if (c.me) this.emit('lap', { n: l1, lt, pb, fl, ok }); c.inval = false;
      if (this.o.mode === 'race' && !c.done && (l1 >= this.o.laps || this.leaderDone)) {
        this.leaderDone = true; c.done = ++this.finishN; c.pen = this.stopRule && c.used.length < 2 ? 20 : 0; c.total = this.t + c.pen; if (c.me) { this.emit('finish', { c }); }
      }
    }
  }
  lapOf(c) { return Math.max(0, Math.floor(c.prog / this.T.L)); }
  rank() {
    const o = this.order; o.sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog);
    const lead = o[0];
    o.forEach((c, i) => {
      if (c.pos !== i + 1) { if (c.me && this.t > 4 && !c.done) this.emit('pos', { from: c.pos, to: i + 1 }); c.pos = i + 1; }
      const m = Math.floor(c.prog / 50), g = a => a && a.marks[m] !== undefined && c.marks[m] !== undefined ? Math.max(0, c.marks[m] - a.marks[m]) : -1;
      if (i === 0) { c.gap = 0; c.gapA = -1; } else if (!c.done) { const x = g(lead), y = g(o[i - 1]); if (x >= 0) c.gap = x; if (y >= 0) c.gapA = y; else c.gapA = -1; } else c.gap = c.total - c.pen - (lead.total - lead.pen);
    });
  }
  contacts() {
    const T = this.T, cs = this.cars, m = this.me; m.tow = 0;
    for (const o of cs) if (o !== m && !o.pit && !m.pit) {
      const d = T.wrap(o.s - m.s), dl = o.lat - m.lat;
      if (d > 5 && d < 45 && Math.abs(dl) < 2) m.tow = Math.max(m.tow, 1 - d / 45);
      if (Math.abs(d) > 6 || Math.abs(dl) > 4) continue;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const ax = m.x + Math.sin(m.psi) * a * 1.75, az = m.z + Math.cos(m.psi) * a * 1.75, bx = o.x + Math.sin(o.psi) * b * 1.75, bz = o.z + Math.cos(o.psi) * b * 1.75;
        let nx = ax - bx, nz = az - bz; const q = Math.hypot(nx, nz); if (q > 1.82 || q < .01) continue; nx /= q; nz /= q; const pen = 1.82 - q, i = m.i;
        m.x += nx * pen * .6; m.z += nz * pen * .6;
        const S = Math.sin(m.psi), K = Math.cos(m.psi); const mvx = S * m.v - K * m.vy, mvz = K * m.v + S * m.vy, ovx = Math.sin(o.psi) * o.v, ovz = Math.cos(o.psi) * o.v;
        const rel = (mvx - ovx) * nx + (mvz - ovz) * nz, ln = -(nx * T.nx[i] + nz * T.nz[i]), lt = -(nx * T.tx[i] + nz * T.tz[i]);
        o.off += ln * pen * .5; if (rel < 0) {
          const J = -rel * .6; m.v += (nx * S + nz * K) * J; m.vy += (-nx * K + nz * S) * J * .6; o.offV += ln * J * .7; o.v = Math.max(0, o.v + lt * J);
          if (-rel > 1.2 && this.t - (m.lastHit || -1) > .25) { m.lastHit = this.t; this.emit('hit', { f: -rel }); if (-rel > 10) m.dmg = Math.min(1, m.dmg + (-rel - 8) * .015); }
        }
      }
    }
    // Entre rivales: separación mínima
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j]; if (a.me || b.me || a.pit || b.pit) continue; const d = T.wrap(b.s - a.s); if (Math.abs(d) > 5.4) continue; const dl = b.lat - a.lat; if (Math.abs(dl) > 1.95) continue;
      const p = (1.95 - Math.abs(dl)) * .12 * (dl >= 0 ? 1 : -1); a.off -= p; b.off += p; const r = d > 0 ? a : b, f = d > 0 ? b : a; if (Math.abs(d) > 3.6 && r.v > f.v) r.v = f.v * .985;
    }
  }

  // ---------- Rebobinado ----------
  snap() { return { t: this.t, f: this.fastest, n: this.finishN, l: this.leaderDone, c: this.cars.map(c => { const o = Object.assign({}, c); delete o.marks; return o; }) }; }
  rewind() {
    if (!this.rewinds || this.hist.length < 6 || this.me.done || this.me.pit) return false; const k = Math.max(0, this.hist.length - 21), h = this.hist[k]; this.hist.length = k;
    this.rewinds--; this.t = h.t; this.fastest = h.f; this.finishN = h.n; this.leaderDone = h.l; this.cars.forEach((c, i) => Object.assign(c, h.c[i])); this.rank(); this.ev.length = 0; return true;
  }
  reset() { const m = this.me; if (m.pit) return; m.lat = this.T.val(this.T.rl, m.s); this.place(m); m.v = 12; m.gear = 1; m.vy = m.r = 0; m.inval = true; }
  results() { // clasificación final; los que siguen en pista se estiman por distancia
    const lead = this.order[0], base = lead.total || this.t; const rows = this.order.map(c => ({ c, t: c.done ? c.total : this.t + Math.max(0, this.o.laps * this.T.L - c.prog) / 62 + (this.stopRule && c.used.length < 2 ? 20 : 0) }));
    rows.sort((a, b) => a.t - b.t); rows.forEach((r, i) => { r.pos = i + 1; r.pts = GP.POINTS[i] || 0; r.gap = r.t - rows[0].t; }); return rows;
  }
};
