// Bucle principal: garaje, carrera, cámaras, controles y marcador
{
  const $ = i => document.getElementById(i), clamp = GP.clamp, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('touch', touch);
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem('gp26-' + k)) || d; } catch (e) { return d; } }, save = (k, v) => { try { localStorage.setItem('gp26-' + k, JSON.stringify(v)); } catch (e) { } };
  const cfg = Object.assign({ team: 0, track: 0, mode: 'race', laps: 5, level: 1, grid: 1, tyre: 'M', cam: 0 }, load('cfg', {})); for (const k of ['brake', 'steer', 'gears', 'aero', 'line']) delete cfg[k]; const rec = load('rec', {});
  cfg.team = clamp(cfg.team | 0, 0, 10); cfg.track = clamp(cfg.track | 0, 0, 2);
  const fmt = t => { if (!t) return '–'; const m = Math.floor(t / 60), s = (t % 60).toFixed(3); return m + ':' + s.padStart(6, '0'); };

  // ---------- Garaje ----------
  const KEYS = [['↑ o W', 'acelerar'], ['↓ o S', 'frenar'], ['← → o A D', 'girar'], ['Q', 'subir marcha'], ['Z', 'bajar marcha'], ['E', 'abrir alas'], ['Espacio', 'energía extra'], ['X', 'pedir box'], ['1 2 3', 'neumático'], ['R', 'rebobinar'], ['C', 'cámara'], ['V', 'mirar atrás'], ['Esc', 'pausa'], ['M', 'sonido']];
  $('keys').innerHTML = $('pkeys').innerHTML = KEYS.map(k => `<span><kbd>${k[0]}</kbd> ${k[1]}</span>`).join('') + '<span>También funciona con mando.</span>';
  $('sw').innerHTML = GP.TEAMS.map((t, i) => `<button data-t="${i}" aria-label="${t.name}" style="background:linear-gradient(${t.a} 62%,${t.c} 62% 78%,${t.b} 78%)"></button>`).join('');
  const outline = d => { const T = GP.buildTrack(d), p = []; let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (let i = 0; i < T.N; i += 8) { p.push(T.px[i].toFixed(0) + ' ' + T.pz[i].toFixed(0)); a = Math.min(a, T.px[i]); b = Math.max(b, T.px[i]); c = Math.min(c, T.pz[i]); e = Math.max(e, T.pz[i]); } d.km = (T.L / 1000).toFixed(1).replace('.', ','); return `<svg viewBox="${a - 40} ${c - 40} ${b - a + 80} ${e - c + 80}" aria-hidden="true"><path d="M${p.join('L')}Z"/></svg>`; };
  const drawTracks = () => $('tracks').innerHTML = GP.TRACKS.map((t, i) => `<button data-k="${i}">${t.svg || (t.svg = outline(t))}<span><b>${t.name}</b><small>${t.place}, ${t.km} km${rec[t.id] ? '<br>Tu récord: ' + fmt(rec[t.id].t) : ''}</small></span></button>`).join('');
  const OPT = [['mode', 'Modo', [['race', 'Carrera'], ['trial', 'Contrarreloj']]], ['laps', 'Vueltas', [[3, '3'], [5, '5'], [8, '8'], [12, '12']]], ['level', 'Rivales', GP.LEVELS.map((l, i) => [i, l.name])], ['grid', 'Salida', [[0, 'Primero'], [1, 'Mitad'], [2, 'Último']]], ['tyre', 'Neumático', Object.keys(GP.TYRES).map(k => [k, `<i style="color:${GP.TYRES[k].col}"></i>` + GP.TYRES[k].name])]];
  $('opts').innerHTML = OPT.map(o => `<div class="row" data-r="${o[0]}"><span>${o[1]}</span><div class="seg" role="group" aria-label="${o[1]}">${o[2].map((v, i) => `<button data-o="${o[0]}" data-i="${i}">${v[1]}</button>`).join('')}</div></div>`).join('');
  const press = (e, v) => e.setAttribute('aria-pressed', !!v);
  function paint() {
    const t = GP.TEAMS[cfg.team]; document.documentElement.style.setProperty('--team', t.a); document.documentElement.style.setProperty('--ink', t.ink); $('tname').textContent = t.name; $('tmate').textContent = 'Tu compañero: ' + t.d[1][0];
    document.querySelectorAll('[data-t]').forEach(b => press(b, +b.dataset.t === cfg.team)); document.querySelectorAll('[data-k]').forEach(b => press(b, +b.dataset.k === cfg.track));
    document.querySelectorAll('[data-o]').forEach(b => press(b, OPT.find(o => o[0] === b.dataset.o)[2][b.dataset.i][0] === cfg[b.dataset.o]));
    document.querySelectorAll('[data-r]').forEach(r => r.style.opacity = cfg.mode === 'trial' && r.dataset.r !== 'mode' ? .35 : 1); save('cfg', cfg);
  }
  drawTracks(); paint();
  $('menu').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.t) cfg.team = +d.t; else if (b.id === 'tprev') cfg.team = (cfg.team + 10) % 11; else if (b.id === 'tnext') cfg.team = (cfg.team + 1) % 11; else if (d.k) cfg.track = +d.k; else if (d.o) cfg[d.o] = OPT.find(o => o[0] === d.o)[2][d.i][0]; else if (b.id === 'start') return begin(); else return;
    paint(); if (d.t || b.id[0] === 't') showCar();
  });

  // ---------- Render ----------
  if (!window.THREE) { $('load').textContent = 'No se ha podido cargar el motor 3D. Recarga la página.'; throw new Error('three'); }
  let rd; try { rd = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('load').textContent = 'Este navegador no tiene WebGL activo, y el juego lo necesita.'; throw e; }
  rd.toneMapping = THREE.ACESFilmicToneMapping; rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap; const maxPr = Math.min(devicePixelRatio || 1, touch ? 1.5 : 2); let pr = maxPr; rd.setPixelRatio(pr);
  const cam = new THREE.PerspectiveCamera(60, 1, .12, 6000); let VW = 1, VH = 1;
  const resize = () => { VW = innerWidth; VH = innerHeight; rd.setSize(VW, VH, false); cam.aspect = VW / VH; cam.updateProjectionMatrix(); }; addEventListener('resize', () => { resize(); if (S) buildTower(); }); resize();
  // Garaje 3D: fondo plano del color del equipo y sombra suave
  const shop = new THREE.Scene(); let shopSet = null, shopCar = null;
  { const es = new THREE.Scene(); es.background = new THREE.Color('#55585e'); const bx = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); }; bx(16, 3, 0, 9, 0, 9); bx(12, 2, -9, 4, 5, 5); bx(12, 2, 9, 4, -5, 4); bx(5, 5, 0, 3, 12, 2.4); const pm = new THREE.PMREMGenerator(rd); shop.environment = pm.fromScene(es, .02).texture; pm.dispose();
    const k = new THREE.DirectionalLight('#fff', 2.6); k.position.set(3, 7, 4); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); const c = k.shadow.camera; c.left = c.bottom = -4; c.right = c.top = 4; k.shadow.radius = 5; k.shadow.normalBias = .02; shop.add(k, new THREE.HemisphereLight('#fff', '#999', .7)); const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .42 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; shop.add(g); }
  const wipe = (o, keep) => o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) for (const q of [].concat(m.material)) { if (q.map && q.map !== keep) q.map.dispose(); if (q.emissiveMap) q.emissiveMap.dispose(); if (q.normalMap) q.normalMap.dispose(); q.dispose(); } });
  function showCar() {
    if (shopSet) { for (const o of [...shopSet.g.map(g => g.o), shopSet.wheels, shopSet.rings, shopSet.lamps]) { shop.remove(o); wipe(o); } }
    shopCar = { me: true, team: cfg.team, num: GP.TEAMS[cfg.team].d[0][2], x: 0, y: 0, z: 0, psi: 0, v: 0, a: 0, aero: 0, steer: -.35, tyre: cfg.tyre, brk: 0, pit: 0, surf: 0 }; shopSet = new GP.CarSet(shop, [shopCar], 1.1); shop.background = new THREE.Color(GP.TEAMS[cfg.team].a);
  }

  // ---------- Estado de carrera ----------
  const au = new GP.Audio(); au.on = load('snd', true); let S = null, T = null, W = null, sc = null, set = null, fx = null, ghost = null, mode = 'menu', time = 0, intro = 0, after = 0, last = 0, msgs = [], msgT = 0, trace = [], traceT = 0, best = null, shake = 0, near = null, hudT = 0;
  const camS = { psi: 0, x: 0, y: 0, z: 0, fov: 62 };
  function dispose() { if (!sc) return; wipe(sc); if (W.env) W.env.dispose(); if (W.sun.shadow.map) W.sun.shadow.map.dispose(); sc = null; }
  function begin() {
    au.start(); document.activeElement && document.activeElement.blur(); $('start').textContent = 'Preparando la pista…'; $('start').disabled = true;
    setTimeout(() => { build(); $('start').textContent = 'Salir a pista'; $('start').disabled = false; }, 40);
  }
  function build() {
    const def = GP.TRACKS[cfg.track]; if (!sc || T.def !== def) { dispose(); sc = new THREE.Scene(); T = GP.buildTrack(def); W = GP.buildWorld(sc, rd, T); } else for (const o of extra) { sc.remove(o); wipe(o); }
    const before = new Set(sc.children); S = new GP.Sim(T, { team: cfg.team, laps: cfg.laps, level: cfg.level, grid: cfg.grid, tyre: cfg.mode === 'trial' ? 'S' : cfg.tyre, mode: cfg.mode });
    set = new GP.CarSet(sc, S.cars, def.theme === 'night' ? 1.3 : 1); fx = new GP.FX(sc); ghost = null; best = null; trace = []; traceT = 0;
    if (cfg.mode === 'trial' && rec[def.id] && rec[def.id].g) { best = rec[def.id]; addGhost(); }
    extra = sc.children.filter(o => !before.has(o)); W.setLights(0); rd.toneMappingExposure = W.exp; mapBase = null;
    mode = 'race'; document.body.className = document.body.className.replace('menu', '').trim(); $('menu').hidden = $('pause').hidden = $('res').hidden = true; $('hud').hidden = false; $('touch').hidden = !touch; msgs = []; $('msg').textContent = ''; intro = calm ? 9 : 0; after = 0; camS.psi = S.me.psi; pulse = {}; tb = tg = 0; tboost = false; near = null; resize(); buildTower(); K.clear();
    say(cfg.mode === 'trial' ? 'Contrarreloj con cambio manual. El crono empieza al pasar por meta.' : S.stopRule ? 'Parada obligatoria: usa dos compuestos distintos. ' + (touch ? 'Toca Box' : 'Pulsa X') + ' para parar.' : 'Suelta el gas y acelera cuando se apaguen las luces.', 5);
  }
  let extra = [];
  function addGhost() { if (ghost) return; const c = { me: false, team: cfg.team, num: '', x: 0, y: -50, z: 0, psi: 0, v: 0, a: 0, aero: 0, steer: 0, tyre: 'S', brk: 0, pit: 0, surf: 0 }, g = new GP.CarSet(sc, [c], 1); for (const m of [g.mat, g.rub]) { m.transparent = true; m.opacity = .3; m.depthWrite = false; } g.wheels.castShadow = false; g.g[0].o.traverse(o => { o.castShadow = false; }); g.lamps.visible = g.rings.visible = false; ghost = { c, g }; extra.push(g.g[0].o, g.wheels, g.rings, g.lamps); }
  function garage() { mode = 'menu'; document.body.classList.add('menu'); $('menu').hidden = false; $('hud').hidden = $('pause').hidden = $('res').hidden = true; drawTracks(); paint(); showCar(); }
  const pause = v => { if (mode !== 'race' && mode !== 'pause') return; mode = v ? 'pause' : 'race'; $('pause').hidden = !v; K.clear(); if (v) $('resume').focus(); else document.activeElement && document.activeElement.blur(); };
  const sound = () => { au.on = !au.on; save('snd', au.on); $('snd').textContent = 'Sonido: ' + (au.on ? 'sí' : 'no'); }; $('snd').textContent = 'Sonido: ' + (au.on ? 'sí' : 'no');
  $('resume').onclick = () => pause(false); $('again').onclick = build; $('quit').onclick = $('rquit').onclick = garage; $('ragain').onclick = build; $('snd').onclick = sound; $('pbtn').onclick = () => pause(true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'race' && !S.me.done) pause(true); });

  // ---------- Controles ----------
  const K = new Set(); let pulse = {}, st = 0, tx = 0, tb = 0, tg = 0, tboost = false, padWas = []; const code = e => e.code || '';
  const act = a => { // acciones de un toque
    if (mode !== 'race' && a !== 'pause') return; const m = S.me;
    if (a === 'pause') pause(mode === 'race'); else if (a === 'cam') { cfg.cam = (cfg.cam + 1) % 5; save('cfg', cfg); } else if (a === 'aero') pulse.aero = 1; else if (a === 'up') pulse.up = 1; else if (a === 'dn') pulse.dn = 1;
    else if (a === 'box') { if (cfg.mode !== 'race' || m.pit) return; if (m.lap >= S.o.laps - 1) return say('Última vuelta: no paramos.', 2); m.pitReq = !m.pitReq; say(m.pitReq ? 'Box esta vuelta. Montamos ' + GP.TYRES[m.next].name.toLowerCase() + '.' : 'Parada cancelada. Sigue en pista.', 2.5); }
    else if ('SMH'.includes(a)) { if (cfg.mode !== 'race') return; m.next = a; say('Siguiente juego: ' + GP.TYRES[a].name.toLowerCase() + '.', 2); }
    else if (a === 'rew') { if (S.rewind()) { flash(); const n = S.rewinds; say(n ? `Rebobinado. Te ${n === 1 ? 'queda 1' : 'quedan ' + n}.` : 'Era tu último rebobinado.', 2); camS.psi = m.psi; st = 0; } else if (!m.done && S.state === 'race') { S.reset(); camS.psi = m.psi; say('De vuelta a la pista.', 1.5); } }
  };
  const flash = () => { if (!calm) $('flash').animate([{ opacity: .8 }, { opacity: 0 }], 450); };
  const BIND = { KeyC: 'cam', KeyE: 'aero', KeyX: 'box', KeyR: 'rew', Digit1: 'S', Digit2: 'M', Digit3: 'H', KeyQ: 'up', KeyZ: 'dn', Escape: 'pause', KeyP: 'pause' };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const c = code(e); if (c === 'KeyM' && mode !== 'menu') return sound(); if (mode === 'race' && /^(Arrow|Space)/.test(c)) e.preventDefault(); if (e.repeat) return; if (mode === 'race') K.add(c); if (BIND[c] && (mode === 'race' || (mode === 'pause' && BIND[c] === 'pause'))) act(BIND[c]); });
  addEventListener('keyup', e => K.delete(code(e))); addEventListener('blur', () => K.clear());
  { const s = $('stick'), n = s.firstElementChild; let id = null, x0 = 0; const mv = e => { if (e.pointerId !== id) return; tx = clamp((e.clientX - x0) / 62, -1, 1); n.style.transform = `translateX(${tx * 46}px)`; }; s.onpointerdown = e => { id = e.pointerId; x0 = e.clientX; s.setPointerCapture(id); mv(e); }; s.onpointermove = mv; s.onpointerup = s.onpointercancel = e => { if (e.pointerId === id) { id = null; tx = 0; n.style.transform = ''; } };
    const hold = (i, f) => { const b = $(i); b.onpointerdown = e => { b.setPointerCapture(e.pointerId); f(1); }; b.onpointerup = b.onpointercancel = () => f(0); b.oncontextmenu = e => e.preventDefault(); }; hold('pbrake', v => { tb = v; if (v) tboost = false; }); hold('pgas', v => tg = v); for (const [i, a] of [['pup', 'up'], ['pdn', 'dn'], ['paero', 'aero']]) $(i).onpointerdown = () => act(a); $('pboost').onpointerdown = () => { tboost = !tboost; }; $('pbox').onclick = () => act('box'); $('pcam').onclick = () => act('cam'); $('prew').onclick = () => act('rew'); }
  function input(dt) {
    const h = (...a) => a.some(k => K.has(k)), l = h('ArrowLeft', 'KeyA'), r = h('ArrowRight', 'KeyD'); let thr = h('ArrowUp', 'KeyW') ? 1 : 0, brk = h('ArrowDown', 'KeyS') ? 1 : 0, boost = h('Space', 'ShiftLeft', 'ShiftRight') || tboost, want = (r ? 1 : 0) - (l ? 1 : 0), rate = want ? (want * st < 0 ? 9 : 3.6 - Math.min(1.4, S.me.v * .018)) : 6, analog = false;
    if (touch) { if (Math.abs(tx) > .05) { want = Math.sign(tx) * tx * tx * .5 + tx * .5; analog = true; } brk = Math.max(brk, tb); thr = Math.max(thr, tg); if (S.me.bat < .02) tboost = false; }
    let p = null; try { p = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); } catch (e) { }
    if (p) { const v = i => p.buttons[i] ? p.buttons[i].value : 0, a = p.axes[0] || 0; if (Math.abs(a) > .08) { want = Math.sign(a) * Math.pow((Math.abs(a) - .08) / .92, 1.5); analog = true; } thr = Math.max(thr, v(7)); brk = Math.max(brk, v(6)); boost = boost || v(0) > .5; [[2, 'aero'], [3, 'cam'], [1, 'box'], [5, 'up'], [4, 'dn'], [8, 'rew'], [9, 'pause']].forEach(([i, n]) => { const d = v(i) > .5; if (d && !padWas[i]) act(n); padWas[i] = d; }); }
    if (analog) rate = 11; st += clamp(want - st, -rate * dt, rate * dt); const o = { steer: st, thr, brk, boost, aero: pulse.aero, up: pulse.up, dn: pulse.dn }; pulse = {}; return o;
  }

  // ---------- Mensajes de radio ----------
  const say = (t, d) => { msgs = msgs.filter(m => m.d > 3.5).slice(-1); msgs.push({ t, d: d || 3 }); if (msgs.length === 1 || (d || 3) <= 3) { msgs = [{ t, d: d || 3 }]; msgT = 0; $('msg').textContent = t; } };
  const sec = v => v.toFixed(3).replace('.', ',');
  function events() {
    const m = S.me; for (const e of S.ev) switch (e.t) {
      case 'light': W.setLights(e.n); au.beep(440, .18, .06); $('lights').hidden = false; [...$('lights').children].forEach((l, i) => l.className = i < e.n ? 'on' : ''); break;
      case 'go': W.setLights(0); au.beep(880, .5, .08); setTimeout(() => { $('lights').hidden = true; }, 700); [...$('lights').children].forEach(l => l.className = ''); if (m.launch > 0 && m.launch < 1) say('Con el gas pisado patinas. Espera a que se apaguen.', 3); break;
      case 'react': say('Reacción: ' + sec(e.v) + ' s' + (e.v < .3 ? '. ¡Gran salida!' : ''), 2.4); break;
      case 'shift': if (m.v > 5) au.thud(.05, 1400); break;
      case 'wall': au.thud(e.f * .07 + .05); shake = Math.min(1, e.f * .08); sparks(m, e.sd, e.f); if (e.f > 11) say('Alerón tocado: pierdes agarre. En boxes lo cambiamos.', 3); break;
      case 'hit': au.thud(e.f * .06 + .06, 700); shake = Math.min(.7, e.f * .07); sparks(m, 0, 4); break;
      case 'pos': if (!m.pit) { if (e.to < e.from) say(e.to === 1 ? '¡Vas primero!' : 'Buen adelantamiento. Vas P' + e.to + '.', 2); } break;
      case 'ovt': say('Modo adelantamiento: más potencia con ' + (touch ? 'Energía' : 'Espacio') + '.', 2.8); au.beep(1200, .12, .04, 'sine'); break;
      case 'lap': onLap(e); break; case 'limits': say('Límites de pista: vuelta anulada.', 2.5); au.beep(300, .25, .05); break;
      case 'pitin': say('Limitador puesto. Yo me encargo hasta la salida.', 3); break; case 'box': au.thud(.3, 2400); break; case 'release': say('Parada de ' + e.v.toFixed(1).replace('.', ',') + ' s. ¡Fuera!', 2.5); au.beep(900, .15, .05); break; case 'pitout': say('Gomas nuevas. A por ellos.', 2.5); break;
      case 'finish': say(m.pos === 1 ? '¡Victoria! ¡Qué carrera!' : 'Bandera a cuadros. P' + m.pos + '.', 5); after = 5; break;
    } S.ev.length = 0;
  }
  function onLap(e) {
    const id = T.def.id, r = rec[id];
    if (cfg.mode === 'trial') { if (e.ok && (!r || e.lt < r.t)) { rec[id] = { t: e.lt, g: trace.slice(0, 1200) }; save('rec', rec); best = rec[id]; addGhost(); say('¡Récord! ' + fmt(e.lt), 4); } else say(e.ok ? 'Vuelta: ' + fmt(e.lt) : 'Vuelta anulada', 3); trace = []; traceT = 0; return; }
    const left = cfg.laps - e.n; if (S.me.done) return; say((e.fl ? 'Vuelta rápida de carrera: ' : e.pb ? 'Tu mejor vuelta: ' : 'Vuelta: ') + fmt(e.lt) + (left === 1 ? '. ¡Última vuelta!' : ''), 3);
  }
  function sparks(m, sd, f) { const r = Math.random; for (let i = 0; i < Math.min(26, 5 + f * 2); i++) fx.add(m.x - Math.cos(m.psi) * sd * .9 + (r() - .5), m.y + .2 + r() * .4, m.z + Math.sin(m.psi) * sd * .9 + (r() - .5), Math.sin(m.psi) * m.v * .7 + (r() - .5) * 8, 1 + r() * 4, Math.cos(m.psi) * m.v * .7 + (r() - .5) * 8, .3 + r() * .5, .1, 0, 1, .75 + r() * .2, .3, 1.5); }
  function effects() {
    const r = Math.random; for (const c of S.cars) {
      const me = c === S.me, d = me ? 0 : Math.hypot(c.x - S.me.x, c.z - S.me.z); if (d > 90 || Math.abs(c.v) < 4) continue; const S0 = Math.sin(c.psi), C0 = Math.cos(c.psi);
      const rear = s => [c.x - S0 * 1.65 - C0 * s * .78, c.z - C0 * 1.65 + S0 * s * .78];
      if (me && c.surf >= 2 && c.surf < 4 && r() < .8) { const [x, z] = rear(r() < .5 ? 1 : -1), g = c.surf === 3 ? [.78, .68, .5] : [.42, .4, .24]; fx.add(x, c.y + .25, z, S0 * c.v * .4 + (r() - .5) * 3, 1.2 + r() * 2, C0 * c.v * .4 + (r() - .5) * 3, .7 + r() * .5, .7, 2.6, ...g, .5); }
      if (me && c.slip > .5 && c.surf < 2) { for (const s of [1, -1]) { const [x, z] = rear(s); if (r() < c.slip * .6) fx.add(x, c.y + .15, z, S0 * c.v * .3 + (r() - .5), .6 + r(), C0 * c.v * .3 + (r() - .5), .6 + r() * .4, .5, 2.2, .85, .85, .87, .24 * c.slip); fx.skid(s > 0 ? 1 : 0, x, c.y + .026, z, -C0, S0); } } else if (me) fx.last = [null, null];
      if (c.v > 74 && !c.pit && r() < .045) for (let i = 0; i < 5; i++) fx.add(c.x - S0 * 2, c.y + .06, c.z - C0 * 2, S0 * c.v * .55 + (r() - .5) * 5, r() * 2.6, C0 * c.v * .55 + (r() - .5) * 5, .3 + r() * .35, .07, 0, 1, .72, .25, 1.5);
    }
  }

  // ---------- Cámaras ----------
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z), tmpP = {};
  function camera(dt) {
    const m = S.me, back = K.has('KeyV') || K.has('KeyB'), v = Math.max(0, m.v), sp = clamp(v / 92, 0, 1); let c = cfg.cam, d = Math.atan2(Math.sin(m.psi - camS.psi), Math.cos(m.psi - camS.psi)); camS.psi += d * Math.min(1, dt * (4.5 + v * .09)); shake = Math.max(0, shake - dt * 2.2);
    const jt = calm ? 0 : (sp * sp * .008 + shake * .12 + (m.surf ? .012 * Math.min(1, v / 25) : 0)), j = () => (Math.random() - .5) * 2 * jt; let fov = 60, hide = false; const up = m.y, F = (p, f, h, r) => v3(m.x + Math.sin(p) * f - Math.cos(p) * r, up + h, m.z + Math.cos(p) * f + Math.sin(p) * r), slope = T.slope[m.i];
    if (intro < 3.4 && S.state === 'grid') { intro += dt; const q = GP.sstep(0, 3.4, intro), a = m.psi + Math.PI * (1.0 - q) * .92 + Math.PI, R = 6.4 + (1 - q) * 2.5; cam.position.copy(v3(m.x + Math.sin(a) * R, up + .75 + q * 1.35, m.z + Math.cos(a) * R)); cam.lookAt(m.x + Math.sin(m.psi) * q * 8, up + .6 + q * .4, m.z + Math.cos(m.psi) * q * 8); setF(48 + q * 14, dt, 1); return; }
    if (m.done || m.pit) { if (m.done) { const s = Math.floor((m.s + 30) / 150) * 150 + 70, p = T.pos(s, -(T.val(T.wl, s) - 1), tmpP); cam.position.set(p.x, p.y + 2.6, p.z); cam.lookAt(m.x, m.y + .5, m.z); const ds = Math.hypot(p.x - m.x, p.z - m.z); setF(clamp(1500 / Math.max(20, ds), 14, 60), dt, .3); return; } c = Math.min(c, 1); }
    const s = back ? -1 : 1;
    if (c === 0 || c === 1) { const D = c ? 8.6 : 6.3, H = c ? 3 : 2.02, p = back ? m.psi + Math.PI : camS.psi, D2 = D - sp * .5; cam.position.copy(F(p, -D2, H - slope * D2 * s * .8, 0)).add(v3(j(), j(), j())); cam.lookAt(F(p, 9, .85 + slope * 9 * s, 0)); fov = 60 + sp * 17; }
    else if (c === 2) { cam.position.copy(F(m.psi, back ? -2.7 : -.42, back ? 1.15 : 1.2, 0)).add(v3(j(), j(), j())); cam.lookAt(F(m.psi, 20 * s, .35 + slope * 20 * s, 0)); fov = 66 + sp * 12; }
    else if (c === 3) { hide = true; cam.position.copy(F(m.psi, back ? -2.7 : -.02, back ? 1.1 : .84, 0)).add(v3(j() * .5, j() * .5, j() * .5)); cam.lookAt(F(m.psi, 20 * s, .6 + slope * 20 * s, back ? 0 : m.steer * 1.4)); fov = 72 + sp * 8; }
    else { cam.position.copy(F(m.psi, back ? -2.7 : 1.5, back ? 1.1 : .74, 0)).add(v3(j(), j(), j())); cam.lookAt(F(m.psi, 22 * s, .4 + slope * 22 * s, 0)); fov = 68 + sp * 14; }
    if (!calm) cam.rotateZ(clamp((m.lg || 0) * -.00035, -.02, .02)); setF(fov + (m.boost ? 3 : 0), dt); return hide;
  }
  function setF(f, dt, snap) { if (cam.aspect < 1) f = Math.min(98, f * (1.32 - cam.aspect * .2)); camS.fov += (f - camS.fov) * (snap || Math.min(1, dt * 5)); cam.fov = camS.fov; if (touch) cam.setViewOffset(VW, VH, 0, VH * (VW > VH ? .1 : .13), VW, VH); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }

  // ---------- Marcador ----------
  $('leds').innerHTML = '<i></i>'.repeat(15); const leds = [...$('leds').children], txt = (i, v) => { const e = $(i); if (e._t !== v) { e._t = v; e.textContent = v; } }; let rows = [], mapBase = null; const mx = $('map').getContext('2d');
  function buildTower() { const t = $('tower'); t.hidden = cfg.mode === 'trial'; const h = innerHeight, n = VW < 560 ? 6 : Math.min(22, Math.max(6, Math.floor((h - (touch ? 170 : 130)) / 21))); t.innerHTML = '<li><span></span><i></i><b></b><s></s></li>'.repeat(n); rows = [...t.children].map(l => ({ l, p: l.children[0], i: l.children[1], b: l.children[2], s: l.children[3] })); }
  function drawMap() {
    const w = 300, h = 240; if (!mapBase) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < T.N; i++) { a = Math.min(a, T.px[i]); b = Math.max(b, T.px[i]); c = Math.min(c, T.pz[i]); d = Math.max(d, T.pz[i]); } const k = Math.min((w - 34) / (b - a), (h - 34) / (d - c)), ox = (w - (b - a) * k) / 2 - a * k, oy = (h - (d - c) * k) / 2 - c * k, q = document.createElement('canvas'); q.width = w; q.height = h; const x = q.getContext('2d'); x.lineJoin = 'round'; const path = () => { x.beginPath(); for (let i = 0; i < T.N; i += 5) x.lineTo(T.px[i] * k + ox, T.pz[i] * k + oy); x.closePath(); }; path(); x.strokeStyle = '#0b0c0ed0'; x.lineWidth = 13; x.stroke(); path(); x.strokeStyle = '#f5f5f2'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#e3202c'; x.save(); x.translate(T.px[0] * k + ox, T.pz[0] * k + oy); x.rotate(Math.atan2(T.tz[0], T.tx[0])); x.fillRect(-2.5, -11, 5, 22); x.restore(); mapBase = { q, k, ox, oy }; }
    mx.clearRect(0, 0, w, h); mx.drawImage(mapBase.q, 0, 0); const dot = (c, r, f) => { mx.beginPath(); mx.arc(c.x * mapBase.k + mapBase.ox, c.z * mapBase.k + mapBase.oy, r, 0, 7); mx.fillStyle = f; mx.fill(); mx.lineWidth = 2; mx.strokeStyle = '#0b0c0e'; mx.stroke(); };
    for (const c of S.cars) if (!c.me) dot(c, 6, GP.TEAMS[c.team].a); if (ghost) dot(ghost.c, 6, '#9aa0a6'); dot(S.me, 10, '#ffffff'); dot(S.me, 6, GP.TEAMS[S.me.team].a);
  }
  function hud(dt) {
    const m = S.me; txt('spd', String(Math.round(Math.abs(m.v) * 3.6))); txt('gear', m.v < -.5 ? 'R' : S.state === 'grid' ? 'N' : String(m.gear)); $('bat').style.transform = `scaleX(${m.bat.toFixed(3)})`;
    const lit = Math.round(clamp((m.rpm - 8600) / 3500, 0, 1) * 15); leds.forEach((l, i) => { const c = i < lit ? (i < 5 ? '#4fe08a' : i < 10 ? '#ff2f2a' : '#7f8dff') : ''; if (l._c !== c) { l._c = c; l.style.background = c; } });
    $('bgas').style.transform = `scaleX(${m.thr})`; $('bbrk').style.transform = `scaleX(${m.brk})`; $('saero').className = m.aero > .5 ? 'on' : T.aero[m.i] ? 'rdy' : ''; $('sboost').className = m.boost ? 'on' : ''; $('sovt').className = m.ovt ? 'on' : '';
    msgT += dt; if (msgs.length && msgT > msgs[0].d) { msgs.shift(); msgT = 0; $('msg').textContent = msgs.length ? msgs[0].t : ''; }
    hudT += dt; if (hudT < .1) return; hudT = 0; drawMap();
    const race = cfg.mode === 'race'; txt('lap', race ? `Vuelta ${Math.min(cfg.laps, m.lap + 1)}/${cfg.laps}  ·  P${m.pos}` : 'Contrarreloj'); const run = race || m.prog > 0; txt('tcur', run ? fmt(Math.max(.001, m.lapT)) : 'Lanzada'); txt('tlast', fmt(m.last)); txt('tbest', fmt(race ? m.best : best ? best.t : m.best));
    // Diferencia: con el de delante en carrera, con el récord en contrarreloj
    let dl = null; if (race) dl = m.gapA >= 0 && m.pos > 1 ? m.gapA : null; else if (best && run) { const s = m.s; let i = lastG(s); if (i >= 0) dl = m.lapT - i; } const e = $('tdel'); txt('tdel', dl === null ? '–' : (dl > 0 ? '+' : '') + dl.toFixed(2)); e.className = dl === null ? '' : race ? (dl < 1 ? 'up' : '') : dl < 0 ? 'up' : 'dn';
    const y = GP.TYRES[m.tyre], q = $('tcomp'); txt('tcomp', y.name[0]); q.style.borderColor = y.col; txt('twear', Math.max(0, Math.round(100 - m.wear * 72)) + ' %'); txt('tpit', !race ? 'Sin desgaste' : m.pitReq ? 'Box: ' + GP.TYRES[m.next].name.toLowerCase() : S.stopRule && m.used.length < 2 ? 'Falta cambiar de compuesto' : m.wear > .8 ? 'Gomas gastadas' : 'En rango');
    if (race) { const o = S.order, n = rows.length, me = m.pos - 1; let ix = [...Array(n).keys()]; if (n < 22) { const h = 3, k = n - h; let a = clamp(me - (k >> 1), h, 22 - k); ix = [0, 1, 2, ...Array(k).keys()].map((v, i) => i < h ? v : a + i - h); } rows.forEach((r, i) => { const c = o[ix[i]], t = GP.TEAMS[c.team], v = c.done ? 'Meta' : c.pit ? 'Box' : ix[i] === 0 ? 'Líder' : c.gap ? '+' + c.gap.toFixed(1) : '–', key = ix[i] + c.code + v; if (r.k === key) return; r.k = key; r.p.textContent = ix[i] + 1; r.i.style.background = t.a === '#17171b' ? t.c : t.a; r.b.textContent = c.code; r.s.textContent = v; r.l.className = (c.me ? 'me' : '') + (i === 3 && ix[3] !== 3 ? ' sep' : ''); }); }
    const w = $('warn'); let a = ''; if (!m.done && !m.pit && S.state === 'race') { const u = T.u(m.s); let e = Math.cos(m.psi) * T.tz[m.i] + Math.sin(m.psi) * T.tx[m.i]; if (e < -.3 && Math.abs(m.v) > 3) a = 'Vas en sentido contrario'; else if (m.off_t > 2.5 && m.v < 14) a = (touch ? 'Pulsa Rebob.' : 'Pulsa R') + ' para volver a la pista'; else if (m.pitReq && u < GP.C.pitIn && u > GP.C.pitIn - 260) a = 'Entrada a boxes'; } w.hidden = !a; w.textContent = a;
  }
  const lastG = s => { const g = best.g; let a = 0, b = g.length - 1; if (!g.length || s < g[0][1]) return -1; while (a < b) { const c = (a + b + 1) >> 1; if (g[c][1] <= s) a = c; else b = c - 1; } const p = g[a], n = g[a + 1]; return n && n[1] > p[1] ? p[0] + (n[0] - p[0]) * (s - p[1]) / (n[1] - p[1]) : p[0]; };
  function trial(dt) {
    const m = S.me; if (m.prog > 0) { traceT -= dt; if (traceT <= 0) { traceT = .1; const p = T.pos(m.s, 0, tmpP); let e = m.psi - p.psi; e = Math.atan2(Math.sin(e), Math.cos(e)); trace.push([+m.lapT.toFixed(2), +m.s.toFixed(1), +m.lat.toFixed(2), +e.toFixed(3)]); } }
    if (!ghost || !best) return; const g = best.g, t = m.lapT; let i = Math.min(g.length - 2, Math.max(0, Math.floor(t * 10) - 2)); while (i < g.length - 2 && g[i + 1][0] < t) i++; const a = g[i], b = g[i + 1]; if (!b || m.prog <= 0) { ghost.c.y = -80; ghost.g.update(dt, time); return; } const f = clamp((t - a[0]) / Math.max(.01, b[0] - a[0]), 0, 1), s = a[1] + T.wrap(b[1] - a[1]) * f, p = T.pos(s, a[2] + (b[2] - a[2]) * f, {}); Object.assign(ghost.c, { x: p.x, y: p.y, z: p.z, psi: p.psi + a[3] + (b[3] - a[3]) * f, v: T.wrap(b[1] - a[1]) / Math.max(.05, b[0] - a[0]) }); ghost.g.update(dt, time);
  }
  function results() {
    mode = 'results'; const R = S.results(), me = R.find(r => r.c.me); $('hud').hidden = true; $('res').hidden = false; $('rtitle').textContent = me.pos === 1 ? '¡Has ganado!' : me.pos <= 3 ? 'Podio: ' + me.pos + '.º' : 'Has acabado ' + me.pos + '.º'; const f = S.cars.find(c => c.id === (S.fastest || {}).id);
    $('rsub').textContent = `${T.def.name}, ${cfg.laps} vueltas, rivales de nivel ${GP.LEVELS[cfg.level].name.toLowerCase()}.` + (f ? ` Vuelta rápida: ${f.me ? 'tuya' : f.name}, ${fmt(S.fastest.t)}.` : '') + (me.c.pen ? ' Llevas 20 s de sanción por no usar dos compuestos.' : '');
    $('rows').innerHTML = R.map((r, i) => `<tr class="${r.c.me ? 'me' : ''}"><td>${r.pos}</td><td><i style="background:${GP.TEAMS[r.c.team].a === '#17171b' ? '#d9a83a' : GP.TEAMS[r.c.team].a}"></i>${esc(r.c.name)}</td><td>${i ? '+' + r.gap.toFixed(3) : fmt(r.t)}</td><td class="w">${fmt(r.c.best)}</td><td class="w">${r.c.used.split('').map(k => GP.TYRES[k].name[0]).join('-')}</td><td>${r.pts || ''}</td></tr>`).join(''); $('ragain').focus(); $('rows').querySelector('.me').scrollIntoView({ block: 'nearest' });
  }

  // ---------- Bucle ----------
  let slow = 0, fast = 0, spin = -.9;
  function frame(now) {
    requestAnimationFrame(frame); const real = Math.min(.25, (now - last) / 1000 || .016), dt = Math.min(.05, real); last = now; time += dt;
    if (mode === 'menu') {
      if (!shopSet) return; if (!calm) spin += dt * .16; const sheet = $('team').getBoundingClientRect().top + parseFloat(getComputedStyle($('team')).paddingTop) * 1.12, top = VW > 760 ? 14 : $('menu').firstElementChild.getBoundingClientRect().bottom, mid = (top + sheet) / 2, hh = Math.max(120, sheet - top); shopCar.aero = calm ? 0 : GP.sstep(.2, .8, Math.sin(time * .7)); shopSet.update(dt, 0); cam.aspect = VW / VH;
      const want = Math.min(hh * 2.05, VW * .94), D = 5.9 / (2 * Math.tan(14 * Math.PI / 180)) * VH / want; cam.fov = 28; cam.position.set(Math.sin(spin) * D * .96, .55 + D * .24, Math.cos(spin) * D * .96); cam.lookAt(0, .45, 0); cam.setViewOffset(VW, VH, 0, VH / 2 - mid, VW, VH); rd.toneMappingExposure = 1; rd.render(shop, cam); au.frame(null, null, null, false); return;
    }
    if (!sc) return;
    if (mode === 'race') {
      const inp = input(dt), n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) { S.step(dt / n, inp); inp.up = inp.dn = inp.aero = 0; } events(); effects(); if (cfg.mode === 'trial') trial(dt);
      if (S.me.done) { after -= dt; if (after <= 0) { results(); } }
    } else if (mode === 'results' && S.finishN < S.cars.length) { S.step(dt, { steer: 0, thr: 0, brk: 0 }); S.ev.length = 0; }
    for (const c of S.cars) { c.slope = T.slope[c.i]; c.rkv = T.rk[c.i]; } const hide = mode === 'race' || mode === 'results' ? camera(dt) : cfg.cam === 3; set.update(mode === 'pause' ? 0 : dt, time, hide); fx.update(mode === 'pause' ? 0 : dt); for (const f of W.tick) f(time); W.follow(S.me.x, S.me.y, S.me.z); fx.m.material.uniforms.h.value = VH * pr / (2 * Math.tan(cam.fov * Math.PI / 360));
    if (mode !== 'results') hud(dt); near = null; let nd = 45; for (const c of S.cars) if (!c.me) { const d = Math.hypot(c.x - S.me.x, c.z - S.me.z); if (d < nd) { nd = d; near = c; } } au.frame(S.me, near, T, mode === 'race', cfg.cam); rd.render(sc, cam);
    // Calidad adaptativa: baja la resolución si no llega a unos 45 fps
    if (mode === 'race') { if (real > .024) { slow++; fast = 0; } else { fast++; slow = Math.max(0, slow - .5); } if (slow > 45) { slow = 0; if (pr > maxPr * .5) { pr = Math.max(maxPr * .5, pr * .84); rd.setPixelRatio(pr); } else if (rd.shadowMap.enabled && real > .034) { rd.shadowMap.enabled = false; W.sun.castShadow = false; sc.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } } }
  }
  const ready = () => { showCar(); $('load').textContent = 'Elige equipo y circuito.'; $('start').disabled = false; };
  (document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('italic 900 40px "Saira Condensed"'), document.fonts.load('800 40px "Saira Condensed"')]), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(ready, ready); requestAnimationFrame(frame);
  GP.debug = () => ({ S, T, W, rd, cam, cfg, step: (n, f) => { for (let i = 0; i < n; i++) { S.step(1 / 120, f ? f() : S.auto(S.me, .95)); } S.ev.length = 0; }, mode, pr });
}
