// Sonido sintetizado: motor V6 turbo, viento, neumáticos, golpes y avisos
GP.Audio = class {
  constructor() { this.on = true; }
  start() {
    if (this.c) { this.c.resume && this.c.resume(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
      const cmp = c.createDynamicsCompressor(); cmp.connect(c.destination); this.m = g(0, cmp);
      const ws = c.createWaveShaper(), k = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; k[i] = Math.tanh(x * 2.6); } ws.curve = k;
      const eng = (out) => { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .8; const sh = c.createWaveShaper(); sh.curve = k; const mix = g(.5, sh); sh.connect(lp); const o = g(0, out); lp.connect(o); const os = [['sawtooth', .5, .5], ['sawtooth', 1, .42], ['square', .25, .22], ['sawtooth', 1.503, .14]].map(([t, r, v]) => { const q = c.createOscillator(); q.type = t; q.connect(g(v, mix)); q.start(); return [q, r]; }); return { set: (f, vol, cut) => { const n = c.currentTime; os.forEach(([q, r]) => q.frequency.setTargetAtTime(f * r, n, .018)); o.gain.setTargetAtTime(vol, n, .03); lp.frequency.setTargetAtTime(cut, n, .04); } }; };
      this.e = eng(this.m); this.pan = c.createStereoPanner ? c.createStereoPanner() : g(1, this.m); this.pan.connect(this.m); this.e2 = eng(this.pan);
      this.tu = c.createOscillator(); this.tu.type = 'sine'; this.tg = g(0, this.m); this.tu.connect(this.tg); this.tu.start();
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = b;
      const noise = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const bq = c.createBiquadFilter(); bq.type = type; bq.frequency.value = f; bq.Q.value = q; const o = g(0, this.m); s.connect(bq); bq.connect(o); s.start(); return [o, bq]; };
      this.wind = noise('bandpass', 700, .5); this.sq = noise('bandpass', 1150, 5); this.rum = noise('lowpass', 130, 1);
    } catch (e) { this.c = null; }
  }
  set(p, v, t) { p.setTargetAtTime(v, this.c.currentTime, t || .04); }
  frame(me, near, T, active, cam) {
    if (!this.c) return; this.set(this.m.gain, this.on && active ? .5 : 0, .06); if (!me) return;
    const f = me.rpm / 60 * 3 * .5, th = .35 + .65 * Math.max(me.thr, .1); this.e.set(f, .2 * th + (cam > 1 ? .05 : 0), 700 + me.rpm * .28 * th + (me.boost ? 900 : 0)); this.set(this.tu.frequency, 2400 + me.rpm * .42); this.set(this.tg.gain, .006 + .012 * me.thr + (me.boost ? .012 : 0));
    const v = Math.abs(me.v); this.set(this.wind[0].gain, Math.min(.2, v * v * .000022)); this.set(this.wind[1].frequency, 400 + v * 11); this.set(this.sq[0].gain, v > 6 && me.surf < 2 ? Math.max(0, me.slip - .32) * .34 : 0); this.set(this.sq[1].frequency, 900 + v * 7); this.set(this.rum[0].gain, v > 3 && me.surf ? (me.surf === 1 ? .55 : .4) * Math.min(1, v / 30) : 0);
    if (near) { const d = Math.hypot(near.x - me.x, near.z - me.z), dir = -Math.cos(me.psi) * (near.x - me.x) + Math.sin(me.psi) * (near.z - me.z), rel = T.wrap(near.s - me.s) * (near.v - me.v); this.e2.set(near.rpm / 60 * 1.5 * (rel < 0 ? 1.03 : .97), .17 / (1 + d * .11), 2600); if (this.pan.pan) this.set(this.pan.pan, GP.clamp(dir / 6, -.9, .9)); } else this.e2.set(100, 0, 300);
  }
  beep(f, d, v, type) { if (!this.c || !this.on) return; const c = this.c, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type || 'square'; o.frequency.value = f; g.gain.setValueAtTime((v || .08), t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(c.destination); o.start(); o.stop(t + d); }
  thud(v, f) { if (!this.c || !this.on) return; const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.nb; b.type = 'lowpass'; b.frequency.value = f || 420; g.gain.setValueAtTime(Math.min(.8, v), t); g.gain.exponentialRampToValueAtTime(.001, t + .35); s.connect(b); b.connect(g); g.connect(c.destination); s.start(t, Math.random()); s.stop(t + .4); }
};
