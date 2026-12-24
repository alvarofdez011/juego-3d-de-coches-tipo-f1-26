// Datos del juego: equipos, pilotos, circuitos y constantes físicas (todo ficticio)
var GP = globalThis.GP = globalThis.GP || {};

GP.TEAMS = [
  { name: 'Scuderia Vento', a: '#cf1020', b: '#7d0913', c: '#ffffff', ink: '#ffffff', d: [['Marco Quiroga', 'QUI', 7], ['Timo Lindqvist', 'LIN', 71]] },
  { name: 'Halcón GP', a: '#ff6d0a', b: '#15181c', c: '#7fd4ff', ink: '#1a0d02', d: [['Ade Okafor', 'OKA', 9], ['Jules Beaumont', 'BEA', 92]] },
  { name: 'Meridiano', a: '#1b3fc4', b: '#0c1c5e', c: '#ffd21f', ink: '#ffffff', d: [['Sandro Ferrante', 'FRR', 15], ['Kei Nakahara', 'NAK', 51]] },
  { name: 'Norte Racing', a: '#12b9ab', b: '#12282b', c: '#e9f3f2', ink: '#04211f', d: [['Dario Ibarra', 'IBA', 19], ['Pavel Novotny', 'NVT', 90]] },
  { name: 'Albión', a: '#0b5c3c', b: '#063323', c: '#d8f04a', ink: '#ffffff', d: [['Luca Castellani', 'CST', 24], ['Emil Hartmann', 'HRT', 42]] },
  { name: 'Flamenco F', a: '#f4569b', b: '#263b8f', c: '#ffffff', ink: '#2c0518', d: [['Elena Duarte', 'DUA', 28], ['Colin Whitlock', 'WHI', 82]] },
  { name: 'Polar', a: '#eceee9', b: '#c9151e', c: '#c9151e', ink: '#1c1f22', d: [['Nils Vandermeer', 'VDM', 33], ['Bruno Solano', 'SOL', 38]] },
  { name: 'Aurum', a: '#17171b', b: '#0c0c0e', c: '#d9a83a', ink: '#ffffff', d: [['Iiro Rautio', 'RAU', 46], ['Omar Diallo', 'DIA', 64]] },
  { name: 'Voltaje', a: '#b4dd12', b: '#1c2412', c: '#1c2412', ink: '#161d04', d: [['Gino Moretti', 'MRT', 58], ['Fabián Aldana', 'ALD', 85]] },
  { name: 'Kairós', a: '#6a32cc', b: '#2a1259', c: '#ff9d5c', ink: '#ffffff', d: [['Wei Chen', 'CHN', 61], ['Yara Haddad', 'HAD', 16]] },
  { name: 'Titán', a: '#8a949b', b: '#2a2f33', c: '#ff3b2f', ink: '#101315', d: [['Viktor Kowalski', 'KOW', 73], ['Sam Aldridge', 'ADR', 37]] }
];

// Polígono de vértices [x, z, radio]; el trazado se redondea en cada vértice.
GP.TRACKS = [
  {
    id: 'cala', name: 'Cala Roja', place: 'Costa, mediodía', theme: 'coast', hw: 7, run: 11, start: [-60, 0],
    pts: [[-500, 0, 75], [500, 0, 30], [455, 165, 32], [690, 270, 70], [640, 560, 95], [330, 500, 48], [240, 690, 42], [-80, 640, 120], [-165, 330, 34], [-330, 440, 36], [-470, 270, 60], [-700, 330, 62], [-690, 90, 80]],
    hgt: [[0, 0], [.12, 0], [.24, 5], [.36, 13], [.5, 9], [.62, 16], [.75, 8], [.88, 2]]
  },
  {
    id: 'marina', name: 'Marina Nocturna', place: 'Urbano, de noche', theme: 'night', hw: 6.4, run: 2.6, start: [-40, 0],
    pts: [[-470, 0, 26], [430, 0, 24], [430, 150, 24], [640, 175, 40], [680, 400, 34], [500, 470, 26], [440, 300, 30], [160, 285, 60], [90, 480, 26], [-150, 470, 150], [-330, 560, 32], [-420, 380, 28], [-260, 250, 24], [-420, 160, 26], [-560, 190, 34]],
    hgt: [[0, 0], [.2, 0], [.35, 3], [.5, 0], [.65, 4], [.8, 1]]
  },
  {
    id: 'valle', name: 'Valle Alto', place: 'Montaña, atardecer', theme: 'alps', hw: 7, run: 13, start: [-110, 0],
    pts: [[-540, 0, 90], [520, 0, 60], [760, 230, 120], [700, 520, 80], [420, 470, 130], [330, 720, 75], [560, 900, 20], [180, 960, 150], [-60, 720, 70], [60, 420, 60], [-140, 260, 48], [-330, 520, 110], [-640, 480, 90], [-740, 160, 110]],
    hgt: [[0, 0], [.1, 2], [.2, 14], [.32, 30], [.42, 44], [.5, 40], [.6, 24], [.7, 12], [.82, 18], [.92, 5]]
  }
];

GP.TYRES = {
  S: { name: 'Blando', col: '#f0282d', grip: 1.03, wear: 1.75 },
  M: { name: 'Medio', col: '#ffd21f', grip: 1.0, wear: 1.0 },
  H: { name: 'Duro', col: '#f4f4f0', grip: .975, wear: .62 }
};

// Todo por unidad de masa (m/s², W/kg)
GP.C = {
  g: 9.81, mu: 1.74, cl: .0046, clX: .0029, P: 700, Pb: 230, Po: 90,
  dragZ: .00150, dragX: .00105, brake: .9, trac: .62,
  pitV: 22.2, pitIn: -330, pitLane: -230, pitOut: 165, pitEnd: 245, wallA: -215, wallB: 178, laneLat: 14.5, boxLat: 19
};

GP.GEARS = [0, 21, 31, 41, 51, 61.5, 72, 83, 98]; // velocidad máxima de cada marcha, m/s
GP.LEVELS = [
  { name: 'Fácil', c: .79, p: .74 }, { name: 'Medio', c: .86, p: .86 },
  { name: 'Difícil', c: .925, p: .955 }, { name: 'Leyenda', c: .985, p: 1.0 }
];
GP.POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
