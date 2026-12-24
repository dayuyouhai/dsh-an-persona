(function () {
'use strict';


const W = 800, H = 450;            
const HORIZON = 150;                

const OX = 388, OY = -199, TW = 47.5, TH = 25, ZU = 12;   
const GW = 40, GH = 40;
const CX = 20, CY = 20;           
const ISLE = { au: 17.2, bv: 12.8 };   

const BEACH_LOBE = { u: 10.6, v: 4.8, ru: 5.6, rv: 3.6, base: 0.56, amp: 0.34, pow: 0.6, dip: 1.0, umax: 14.2, ufade: 1.4 };

const state = {
  hour: 16.5,
  weather: 'cloudy',
  kind: 'cloudy',
  cond: '',
  temp: '',
  season: 'winter',
  climate: 'subtropical',
  auto: false,
  here: 'home',
  skewMs: 0,
};
const WORLD_DRAW = { clear: 'sunny', cloudy: 'cloudy', rain: 'rain', snow: 'snow', wind: 'wind', fog: 'fog' };


const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const rgb = (c, a) => a === undefined
  ? `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`
  : `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const scaleC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mul = (c, k) => [c[0] * k[0] / 255, c[1] * k[1] / 255, c[2] * k[2] / 255];

function hash2(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >> 13)) * 1274126177 | 0;
  
  
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}


function iso(gx, gy, z) {
  return [OX + (gx - gy) * TW / 2, OY + (gx + gy) * TH / 2 - (z || 0) * ZU];
}



const bumps = [
  
  [-3.2, -3.4, 5.4, 2.2, 4.4],   
  [2.6, -3.2, 3.8, 1.9, 2.6],    
  [-8.8, -2.2, 3.0, 1.9, 1.7],   
  [-6.6, 0.8, 3.4, 1.7, 1.2],    
  [8.4, -1.0, 3.2, 2.0, 1.7],    
  [12.4, 0.2, 2.6, 1.6, 0.9],    
  [-4.2, 3.8, 3.6, 1.6, 1.5],    
  [0.8, 4.4, 4.8, 1.6, 0.9],     
  [7.4, 4.2, 2.5, 1.4, 0.7],     
  [-12.2, 1.2, 2.4, 1.4, 0.9],   
  [0.5, -5.4, 4.0, 1.6, 1.0],    
  [-8.0, 4.2, 3.0, 1.4, 0.8],    
];
const dips = [
  
  [10.0, 5.6, 2.2, 1.3, 1.8],    
];

function rawHeight(gx, gy) {
  const u = (gx + 0.5 - CX) - (gy + 0.5 - CY);
  const v = (gx + 0.5 - CX) + (gy + 0.5 - CY);
  const d = Math.sqrt((u / ISLE.au) ** 2 + (v / ISLE.bv) ** 2);
  const mask = clamp(1.3 - d * 1.3, 0, 1);
  let h = 0;
  for (const [cu, cv, ru, rv, amp] of bumps) {
    const qu = (u - cu) / ru, qv = (v - cv) / rv;
    h += amp * Math.exp(-(qu * qu + qv * qv) * 1.9);
  }
  let dipSum = 0;
  for (const [cu, cv, ru, rv, amp] of dips) {
    const qu = (u - cu) / ru, qv = (v - cv) / rv;
    dipSum += amp * Math.exp(-(qu * qu + qv * qv) * 1.9);
  }
  h -= dipSum;
  const rMain = mask > 0 ? Math.max(0, (h * Math.pow(mask, 0.7) + mask * 1.6 - 0.44) * 2.05) : 0;
  
  const L = BEACH_LOBE;
  const lu = (u - L.u) / L.ru, lv = (v - L.v) / L.rv;
  const f = clamp(1 - (lu * lu + lv * lv), 0, 1);
  let rBeach = 0;
  if (f > 0) {
    const edgeU = clamp((L.umax - u) / L.ufade, 0, 1);
    rBeach = (L.base + L.amp * Math.pow(f, L.pow)) * edgeU * clamp(1 - dipSum * L.dip, 0, 1);
  }
  return Math.max(rMain, rBeach);
}


let field = [];
for (let gy = 0; gy < GH; gy++) {
  const row = [];
  for (let gx = 0; gx < GW; gx++) row.push(rawHeight(gx, gy));
  field.push(row);
}
for (let pass = 0; pass < 2; pass++) {
  const next = field.map((r) => r.slice());
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const n = field[gy][gx] * 2
        + (field[gy - 1] ? field[gy - 1][gx] : 0)
        + (field[gy + 1] ? field[gy + 1][gx] : 0)
        + (field[gy][gx - 1] || 0) + (field[gy][gx + 1] || 0);
      next[gy][gx] = n / 6;
    }
  }
  field = next;
}

function levelOf(h) {
  if (h < 0.45) return 0;
  if (h < 0.92) return 1;   
  if (h < 1.90) return 2;   
  if (h < 3.40) return 3;   
  if (h < 4.60) return 4;   
  if (h < 6.05) return 5;   
  return 6;                  
}

let level = [];        
for (let gy = 0; gy < GH; gy++) {
  const row = [];
  for (let gx = 0; gx < GW; gx++) row.push(levelOf(field[gy][gx]));
  level.push(row);
}

for (let pass = 0; pass < 2; pass++) {
  const next = level.map((r) => r.slice());
  for (let gy = 1; gy < GH - 1; gy++) {
    for (let gx = 1; gx < GW - 1; gx++) {
      const c = level[gy][gx];
      const nb = [level[gy - 1][gx], level[gy + 1][gx], level[gy][gx - 1], level[gy][gx + 1]];
      const cnt = nb.filter((v) => v > 0).length;
      if (c > 0 && cnt <= 1) next[gy][gx] = 0;
      if (c === 0 && cnt >= 3) next[gy][gx] = 1;
    }
  }
  level = next;
}

function lvAt(gx, gy) {
  gx = Math.floor(gx); gy = Math.floor(gy);
  if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return 0;
  return level[gy][gx];
}


const SEASON_PAL = {
  spring: {
    grass: [156, 200, 132], grassSide: [122, 170, 106],
    sand: [238, 223, 186], sandSide: [212, 193, 152],
    rock: [158, 164, 170], rockSide: [130, 137, 145],
    snow: [246, 249, 251],
    leaf: [130, 190, 112], leafAlt: [246, 186, 198], trunk: [124, 96, 72],
    snowLine: 6,
  },
  summer: {
    grass: [134, 184, 120], grassSide: [104, 152, 92],
    sand: [240, 225, 182], sandSide: [214, 194, 148],
    rock: [160, 165, 168], rockSide: [130, 137, 142],
    snow: [247, 250, 252],
    leaf: [86, 150, 96], leafAlt: [104, 164, 104], trunk: [122, 92, 66],
    snowLine: 6,
  },
  
  autumn: {
    grass: [146, 186, 118], grassSide: [116, 156, 94],
    sand: [238, 222, 180], sandSide: [210, 190, 144],
    rock: [160, 163, 164], rockSide: [131, 135, 138],
    snow: [246, 249, 251],
    leaf: [92, 152, 98], leafAlt: [116, 168, 104], trunk: [122, 92, 66],
    snowLine: 6,
  },
  autumnCold: {
    grass: [200, 173, 116], grassSide: [166, 136, 84],
    sand: [234, 214, 168], sandSide: [206, 182, 134],
    rock: [162, 158, 150], rockSide: [134, 129, 122],
    snow: [245, 248, 250],
    leaf: [224, 150, 72], leafAlt: [198, 100, 60], trunk: [118, 88, 62],
    snowLine: 6,
  },
  
  winter: {
    grass: [150, 188, 134], grassSide: [122, 160, 110],
    sand: [234, 224, 198], sandSide: [208, 194, 162],
    rock: [152, 158, 162], rockSide: [124, 131, 138],
    snow: [246, 249, 251],
    leaf: [98, 152, 112], leafAlt: [140, 172, 122], trunk: [112, 90, 70],
    snowLine: 7,      
  },
  winterCold: {
    grass: [204, 214, 212], grassSide: [168, 180, 182],
    sand: [226, 222, 212], sandSide: [196, 192, 182],
    rock: [168, 176, 182], rockSide: [138, 147, 156],
    snow: [249, 251, 253],
    leaf: [164, 180, 178], leafAlt: [202, 212, 212], trunk: [112, 96, 82],
    snowLine: 3,
  },
};


const CLIMATES = {
  tropical:    { name: '热带',       lat: 10, grassShift: [0, 8, 0],    sat: 1.06 },
  subtropical: { name: '亚热带季风', lat: 24, grassShift: [0, 6, 0],    sat: 1.04 },
  temperate:   { name: '温带',       lat: 42, grassShift: [0, 0, 0],    sat: 1.0 },
  boreal:      { name: '寒温带',     lat: 58, grassShift: [-8, -6, -4], sat: 0.94 },
  arid:        { name: '干旱区',     lat: 30, grassShift: [22, 6, -24], sat: 0.92 },
};

function winterSeverity() {
  const lat = Math.abs(CLIMATES[state.climate].lat);
  return clamp((lat - 15) / 45, 0, 1);
}


function autumnSeverity() {
  const lat = Math.abs(CLIMATES[state.climate].lat);
  return clamp((lat - 26) / 24, 0, 1);
}

function blendPal(a, b, t) {
  if (t <= 0.001) return a;
  const o = {};
  for (const k of ['grass', 'grassSide', 'sand', 'sandSide', 'rock', 'rockSide', 'snow', 'leaf', 'leafAlt', 'trunk']) {
    o[k] = mix(a[k], b[k], t);
  }
  o.snowLine = Math.round(lerp(a.snowLine, b.snowLine, t));
  return o;
}

function currentPalette() {
  const ct = CLIMATES[state.climate];
  const src = state.season === 'winter'
    ? blendPal(SEASON_PAL.winter, SEASON_PAL.winterCold, winterSeverity())
    : state.season === 'autumn'
      ? blendPal(SEASON_PAL.autumn, SEASON_PAL.autumnCold, autumnSeverity())
      : SEASON_PAL[state.season];
  const adj = (c) => {
    let out = [c[0] + ct.grassShift[0], c[1] + ct.grassShift[1], c[2] + ct.grassShift[2]];
    
    const g = (out[0] + out[1] + out[2]) / 3;
    out = out.map((v) => clamp(g + (v - g) * ct.sat, 0, 255));
    return out;
  };
  const pal = {
    grass: adj(src.grass), grassSide: adj(src.grassSide),
    sand: src.sand, sandSide: src.sandSide,
    rock: src.rock, rockSide: src.rockSide, snow: src.snow,
    leaf: adj(src.leaf), leafAlt: adj(src.leafAlt),
    trunk: src.trunk, snowLine: src.snowLine,
  };
  if (state.climate === 'arid') {
    
    pal.grass = [206, 182, 122];
    pal.grassSide = [176, 150, 94];
    pal.sand = [238, 218, 170];
    pal.sandSide = [210, 186, 134];
    pal.rock = [178, 156, 128];
    pal.rockSide = [148, 126, 100];
  }
  return pal;
}


const SKY_KEYS = [
  { h: 0.0,  top: [16, 20, 46],   mid: [38, 36, 70],  bot: [86, 62, 88],   cloud: [72, 64, 96],  cloudHi: [116, 92, 118], sun: [236, 234, 246], seaTop: [36, 42, 70],  seaBot: [22, 28, 50] },
  { h: 4.6,  top: [18, 24, 54],  mid: [48, 46, 80],  bot: [122, 84, 98],  cloud: [84, 74, 104], cloudHi: [126, 98, 124], sun: [250, 236, 220], seaTop: [42, 46, 76],  seaBot: [24, 30, 52] },
  { h: 5.9,  top: [36, 54, 102], mid: [110, 96, 140], bot: [224, 148, 118], cloud: [150, 128, 142], cloudHi: [236, 180, 150], sun: [255, 196, 136], seaTop: [126, 98, 118], seaBot: [46, 44, 80] },
  { h: 7.2,  top: [70, 124, 190], mid: [166, 196, 226], bot: [248, 222, 196], cloud: [244, 222, 210], cloudHi: [255, 244, 232], sun: [255, 236, 194], seaTop: [142, 178, 198], seaBot: [58, 104, 132] },
  { h: 10.0, top: [82, 148, 214], mid: [168, 208, 238], bot: [224, 240, 242], cloud: [252, 252, 252], cloudHi: [255, 255, 255], sun: [255, 246, 220], seaTop: [140, 190, 212], seaBot: [46, 106, 138] },
  { h: 13.0, top: [82, 150, 218], mid: [166, 210, 240], bot: [228, 242, 242], cloud: [255, 255, 255], cloudHi: [255, 255, 255], sun: [255, 248, 226], seaTop: [136, 192, 216], seaBot: [42, 106, 140] },
  { h: 16.4, top: [92, 148, 206], mid: [186, 208, 228], bot: [248, 236, 214], cloud: [255, 242, 226], cloudHi: [255, 250, 240], sun: [255, 236, 196], seaTop: [146, 182, 200], seaBot: [52, 102, 132] },
  { h: 18.2, top: [62, 72, 134], mid: [206, 118, 106], bot: [250, 176, 108], cloud: [190, 112, 104], cloudHi: [250, 176, 120], sun: [255, 170, 96], seaTop: [186, 124, 110], seaBot: [62, 62, 100] },
  { h: 19.4, top: [32, 36, 74],  mid: [74, 60, 102],  bot: [134, 92, 114], cloud: [74, 64, 98],  cloudHi: [112, 90, 116], sun: [255, 186, 130], seaTop: [94, 72, 110],  seaBot: [34, 36, 66] },
  { h: 21.0, top: [16, 20, 46],  mid: [38, 36, 70],  bot: [86, 62, 88],   cloud: [72, 64, 96],  cloudHi: [116, 92, 118], sun: [236, 234, 246], seaTop: [36, 42, 70],  seaBot: [22, 28, 50] },
  { h: 24.0, top: [16, 20, 46],   mid: [38, 36, 70],  bot: [86, 62, 88],  cloud: [72, 64, 96],  cloudHi: [116, 92, 118], sun: [236, 234, 246], seaTop: [36, 42, 70], seaBot: [22, 28, 50] },
];

function skyAt(hour) {
  
  
  const E = EPHEM, REF_RISE = 5.8, REF_SET = 18.4;
  const h0 = ((hour % 24) + 24) % 24;
  let h;
  if (h0 >= E.sunrise && h0 <= E.sunset) {
    h = REF_RISE + (h0 - E.sunrise) / (E.sunset - E.sunrise) * (REF_SET - REF_RISE);
  } else {
    const sinceSet = ((h0 - E.sunset) % 24 + 24) % 24;
    const nightDur = 24 - (E.sunset - E.sunrise);
    h = REF_SET + sinceSet / nightDur * (24 - (REF_SET - REF_RISE));
    if (h >= 24) h -= 24;
  }
  let a = SKY_KEYS[0], b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (h >= SKY_KEYS[i].h && h <= SKY_KEYS[i + 1].h) { a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break; }
  }
  const t = clamp((h - a.h) / (b.h - a.h || 1), 0, 1);
  const out = {};
  for (const k of ['top', 'mid', 'bot', 'cloud', 'cloudHi', 'sun', 'seaTop', 'seaBot']) out[k] = mix(a[k], b[k], t);
  return out;
}


const EPHEM = {
  city: '泉州', district: '', cond: '阴', temp: '11~18℃',
  sunrise: 6 + 46 / 60, sunset: 17 + 21 / 60,     
  moonrise: 13 + 6 / 60, moonset: 1 + 31 / 60,    
  moonPhase: 0.3225,                              
  moonIllum: 0.72,                                
};
const SUN_AMP = HORIZON - 40, MOON_AMP = HORIZON - 52;
const sunX = (p) => W * (0.94 - 0.88 * p);
const sunY = (p) => HORIZON - Math.sin(p * Math.PI) * SUN_AMP;

const moonX = (mp) => W * (0.94 - 0.88 * mp);
const moonY = (mp) => HORIZON - Math.sin(mp * Math.PI) * MOON_AMP;

function sunPhase(hour) {
  
  return (hour - EPHEM.sunrise) / (EPHEM.sunset - EPHEM.sunrise);
}
function sunAltitude(hour) {
  
  const h = ((hour % 24) + 24) % 24;
  const p = sunPhase(h);
  if (p >= 0 && p <= 1) return Math.sin(p * Math.PI);
  const nightDur = 24 - (EPHEM.sunset - EPHEM.sunrise);
  const sinceSet = ((h - EPHEM.sunset) % 24 + 24) % 24;
  return -Math.sin(sinceSet / nightDur * Math.PI) * 0.9;
}
function sunElevation(hour) { return Math.max(0, sunAltitude(hour)); }
function isNight(hour) { return sunAltitude(hour) <= 0; }
function darkness(hour) {
  
  const k = clamp((0.10 - sunAltitude(hour)) / 0.30, 0, 1);
  return k * k * (3 - 2 * k);
}
function litLevel(hour) {
  
  return clamp((darkness(hour) - 0.32) / 0.42, 0, 1);
}

function moonWindow() {
  const E = EPHEM;
  const setH = E.moonset <= E.moonrise ? E.moonset + 24 : E.moonset;
  return { rise: E.moonrise, set: setH, dur: setH - E.moonrise };
}
function moonState(hour) {
  
  const win = moonWindow();
  let h = ((hour % 24) + 24) % 24;
  if (h < win.rise) h += 24;
  const mp = (h - win.rise) / win.dur;
  if (mp <= 0 || mp >= 1) return { up: false, mp: 0, alt: 0, x: 0, y: 0, alpha: 0 };
  const alt = Math.sin(mp * Math.PI);
  const x = moonX(mp), y = moonY(mp);
  const sunAlt = Math.max(0, sunAltitude(hour));
  const vis = lerp(1, 0.18, clamp(sunAlt / 0.42, 0, 1)); 
  const alpha = vis * clamp(alt / 0.10, 0, 1);            
  return { up: true, mp, alt, x, y, alpha };
}
function moonPhaseInfo() {
  const f = clamp(EPHEM.moonIllum, 0, 1);
  const p = ((EPHEM.moonPhase % 1) + 1) % 1;
  let name;
  if (f < 0.035) name = '新月';
  else if (Math.abs(p - 0.25) < 0.035) name = '上弦月';
  else if (Math.abs(p - 0.5) <= 0.035 || f > 0.965) name = '满月';
  else if (Math.abs(p - 0.75) < 0.035) name = '下弦月';
  else if (p < 0.25) name = '蛾眉月';
  else if (p < 0.5) name = '盈凸月';
  else if (p < 0.75) name = '亏凸月';
  else name = '残月';
  return { f, p, waxing: p < 0.5, name, pct: Math.round(f * 100) };
}
function fmtHM(h) {
  const t = ((h % 24) + 24) % 24;
  let hh = Math.floor(t), mm = Math.round((t - hh) * 60);
  if (mm === 60) { mm = 0; hh = (hh + 1) % 24; }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}


let canvas = null;
let ctx = null;
let fitW = 0, fitH = 0, fitDpr = 0;
let resizeObs = null;
let dprQuery = null;


function fitCanvas() {
  if (!canvas || !ctx) return;
  const box = (canvas.parentElement || canvas).getBoundingClientRect ? (canvas.parentElement || canvas).getBoundingClientRect() : null;
  const cw = box ? box.width : 0;
  const ch = box ? box.height : 0;
  if (cw < 2 || ch < 2) return;
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const bw = Math.max(1, Math.round(cw * dpr));
  const bh = Math.max(1, Math.round(ch * dpr));
  if (bw === fitW && bh === fitH && dpr === fitDpr) return;
  fitW = bw; fitH = bh; fitDpr = dpr;
  canvas.width = bw;
  canvas.height = bh;
  ctx.setTransform(bw / W, 0, 0, bh / H, 0, 0);
}

function watchDpr() {
  if (typeof window.matchMedia !== 'function') return;
  if (dprQuery) dprQuery.removeEventListener('change', onDprChange);
  dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  dprQuery.addEventListener('change', onDprChange);
}
function onDprChange() {
  watchDpr();
  fitCanvas();
}


const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: hash2(i, 1) * W,
  y: hash2(i, 2) * (HORIZON - 8),
  r: 0.5 + hash2(i, 3) * 0.9,
  ph: hash2(i, 4) * 6.28,
  sp: 0.6 + hash2(i, 5) * 1.4,
}));

const CLOUDS = [
  { x: 80,  y: 46,  s: 1.05, sp: 2.2 },
  { x: 250, y: 82,  s: 0.75, sp: 1.5 },
  { x: 380, y: 34,  s: 1.25, sp: 1.8 },
  { x: 520, y: 70,  s: 0.9,  sp: 1.2 },
  { x: 660, y: 52,  s: 1.1,  sp: 2.0 },
  { x: 140, y: 108, s: 0.62, sp: 1.0 },
  { x: 470, y: 112, s: 0.72, sp: 0.8 },
  { x: 730, y: 104, s: 0.8,  sp: 1.4 },
];

const RAIN = Array.from({ length: 160 }, (_, i) => ({
  x: hash2(i, 11) * (W + 80),
  y: hash2(i, 12) * H,
  sp: 380 + hash2(i, 13) * 260,
  len: 9 + hash2(i, 14) * 8,
}));

const SNOW = Array.from({ length: 110 }, (_, i) => ({
  x: hash2(i, 21) * W,
  y: hash2(i, 22) * H,
  sp: 26 + hash2(i, 23) * 36,
  r: 1 + hash2(i, 24) * 1.5,
  ph: hash2(i, 25) * 6.28,
  amp: 6 + hash2(i, 26) * 14,
}));



const MOON_MARIA = [
  [-0.30, -0.24, 0.25, 0.17, 0.30],
  [0.10, -0.36, 0.18, 0.13, -0.20],
  [0.34, 0.02, 0.22, 0.16, 0.50],
  [-0.10, 0.22, 0.20, 0.14, -0.40],
  [0.42, 0.36, 0.11, 0.09, 0.10],
  [-0.44, 0.28, 0.10, 0.12, 0.20],
];
function drawMoonBody(m, hour) {
  const info = moonPhaseInfo();
  const f = info.f;
  
  const lowK = clamp(1 - m.alt / 0.30, 0, 1);
  const tone = mix([240, 242, 252], [255, 206, 146], lowK * 0.85);
  const R = 12.5 * (1 + 0.16 * lowK);
  const x = m.x, y = m.y;
  const sunAlt = Math.max(0, sunAltitude(hour));
  ctx.save();
  ctx.globalAlpha = clamp(m.alpha, 0, 1);
  
  const haloA = (0.16 + 0.26 * f) * (1 - 0.72 * clamp(sunAlt / 0.4, 0, 1));
  const halo = ctx.createRadialGradient(x, y, R * 0.6, x, y, R * 5.2);
  halo.addColorStop(0, rgb(mix(tone, [214, 228, 255], 0.4), haloA));
  halo.addColorStop(0.5, rgb(mix(tone, [214, 228, 255], 0.5), haloA * 0.32));
  halo.addColorStop(1, rgb(tone, 0));
  ctx.fillStyle = halo; ctx.fillRect(x - R * 5.4, y - R * 5.4, R * 10.8, R * 10.8);
  ctx.translate(x, y);
  
  ctx.fillStyle = 'rgba(176,196,232,.15)';
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(118,138,176,.11)';
  for (const [mx, my, mrx, mry, mrot] of MOON_MARIA) {
    ctx.beginPath(); ctx.ellipse(mx * R, my * R, mrx * R, mry * R, mrot, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  
  const flip = info.p < 0.5 ? 1 : -1; 
  ctx.save();
  ctx.scale(flip, 1);
  const b = R * Math.abs(2 * f - 1); 
  ctx.beginPath();
  ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false); 
  if (f >= 0.5) {
    ctx.ellipse(0, 0, b, R, 0, Math.PI / 2, Math.PI * 1.5, false); 
  } else {
    ctx.ellipse(0, 0, b, R, 0, Math.PI / 2, -Math.PI / 2, true);   
  }
  ctx.closePath();
  ctx.save();
  ctx.clip();
  
  const litC = mix(tone, [255, 255, 255], 0.35 - lowK * 0.2);
  const dimC = mix(tone, [92, 104, 140], 0.42);
  const lg = ctx.createLinearGradient(R * 0.92, -R * 0.3, -R, R * 0.25);
  lg.addColorStop(0, rgb(litC));
  lg.addColorStop(0.42, rgb(mix(litC, dimC, 0.28)));
  lg.addColorStop(0.78, rgb(mix(litC, dimC, 0.72)));
  lg.addColorStop(1, rgb(dimC));
  ctx.fillStyle = lg; ctx.fillRect(-R - 1, -R - 1, R * 2 + 2, R * 2 + 2);
  
  ctx.fillStyle = 'rgba(74,92,128,.30)';
  for (const [mx, my, mrx, mry, mrot] of MOON_MARIA) {
    ctx.beginPath(); ctx.ellipse(mx * R, my * R, mrx * R, mry * R, mrot, 0, Math.PI * 2); ctx.fill();
  }
  
  const tg = ctx.createLinearGradient(-R, 0, R, 0);
  tg.addColorStop(0, 'rgba(14,20,44,.36)');
  tg.addColorStop(0.45, 'rgba(14,20,44,.09)');
  tg.addColorStop(0.8, 'rgba(14,20,44,0)');
  ctx.fillStyle = tg; ctx.fillRect(-R - 1, -R - 1, R * 2 + 2, R * 2 + 2);
  ctx.restore();
  
  const rimA = 0.55 * clamp(f * 10, 0, 1);
  if (rimA > 0.01) {
    ctx.strokeStyle = rgb(mix(litC, [255, 255, 255], 0.4), rimA);
    ctx.lineWidth = Math.max(0.7, R * 0.06 * clamp(f * 4, 0.4, 1));
    ctx.beginPath(); ctx.arc(0, 0, R - 0.4, -Math.PI * 0.42, Math.PI * 0.42, false); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawSky(sky, hour, t) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, rgb(sky.top));
  g.addColorStop(0.58, rgb(sky.mid));
  g.addColorStop(1, rgb(sky.bot));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 1);

  
  const dk = darkness(hour);
  if (dk > 0.01) {
    for (const s of STARS) {
      const tw = 0.55 + 0.45 * Math.sin(t * 0.0012 * s.sp + s.ph);
      ctx.fillStyle = `rgba(238,240,255,${0.72 * dk * tw})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  
  const ms = moonState(hour);
  if (ms.up && ms.alpha > 0.01) drawMoonBody(ms, hour);

  
  const p = sunPhase(hour);
  if (p > 0 && p < 1) {
    const x = sunX(p), y = sunY(p);
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 84);
    halo.addColorStop(0, rgb(sky.sun, 0.5));
    halo.addColorStop(0.4, rgb(sky.sun, 0.16));
    halo.addColorStop(1, rgb(sky.sun, 0));
    ctx.fillStyle = halo; ctx.fillRect(x - 90, y - 90, 180, 180);
    ctx.fillStyle = rgb(mix(sky.sun, [255, 255, 255], 0.55));
    ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCloud(cx, cy, s, body, hi, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  
  ctx.fillStyle = body;
  const lobes = [
    [-34, 6, 22, 11], [-12, 0, 26, 17], [14, -4, 24, 19],
    [36, 4, 22, 13], [4, 8, 34, 12], [-22, 9, 24, 10],
  ];
  ctx.beginPath();
  ctx.ellipse(cx, cy + 8 * s, 52 * s, 12 * s, 0, 0, Math.PI * 2);
  for (const [ox, oy, rx, ry] of lobes) {
    ctx.moveTo(cx + ox * s + rx * s, cy + oy * s);
    ctx.ellipse(cx + ox * s, cy + oy * s, rx * s, ry * s, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  
  ctx.fillStyle = hi;
  ctx.beginPath();
  for (const [ox, oy, rx, ry] of lobes.slice(1, 4)) {
    ctx.moveTo(cx + ox * s + rx * s * 0.86, cy + oy * s - 2 * s);
    ctx.ellipse(cx + ox * s, cy + oy * s - 3 * s, rx * s * 0.86, ry * s * 0.82, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

function drawClouds(sky, hour, t) {
  const cfg = (WEATHER_CFG[state.weather] || WEATHER_CFG.cloudy);
  const n = cfg.clouds;
  const alphaBase = cfg.cloudAlpha;
  const dk = darkness(hour);
  for (let i = 0; i < Math.min(n, CLOUDS.length); i++) {
    const c = CLOUDS[i];
    const x = ((c.x + t * 0.001 * c.sp * 8) % (W + 220)) - 110;
    const y = c.y;
    const body = rgb(mix(sky.cloud, mix(sky.cloud, sky.mid, 0.4), dk));
    const hi = rgb(sky.cloudHi);
    drawCloud(x, y, c.s, body, hi, alphaBase);
  }
  
  if (cfg.clouds >= 7) {
    for (let i = 0; i < 4; i++) {
      const x = ((i * 230 + t * 0.0008 * 12) % (W + 300)) - 150;
      drawCloud(x, 64 + i * 18, 1.45, rgb(mix(sky.cloud, sky.mid, 0.25)), rgb(sky.cloudHi), alphaBase * 0.7);
    }
  }
}

function drawFarHills(sky) {
  const col = mix(sky.bot, [70, 90, 110], 0.3);
  const col2 = mix(sky.bot, [56, 74, 96], 0.42);
  for (const [base, amp, a, b, c2] of [[HORIZON, 20, 0.011, 0.027, col], [HORIZON, 13, 0.017, 0.041, col2]]) {
    ctx.beginPath();
    ctx.moveTo(0, HORIZON + 2);
    for (let x = 0; x <= W; x += 8) {
      const y = base - 5 - amp * (0.55 + 0.3 * Math.sin(x * a + a * 90) + 0.18 * Math.sin(x * b + 3.1));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HORIZON + 2);
    ctx.closePath();
    ctx.fillStyle = rgb(c2);
    ctx.fill();
  }
}

function drawSea(sky, hour, t) {
  const dk = darkness(hour);
  const top = sky.seaTop;
  const bottom = sky.seaBot;
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, rgb(mix(top, sky.bot, 0.12)));
  g.addColorStop(0.38, rgb(mix(top, bottom, 0.5)));
  g.addColorStop(1, rgb(bottom));
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  
  const p = sunPhase(hour);
  if (p > 0 && p < 1) {
    const x = sunX(p);
    const e = sunElevation(hour);
    const g2 = ctx.createLinearGradient(x - 110, 0, x + 110, 0);
    g2.addColorStop(0, rgb(sky.sun, 0));
    g2.addColorStop(0.5, rgb(sky.sun, 0.10 + 0.18 * e));
    g2.addColorStop(1, rgb(sky.sun, 0));
    ctx.fillStyle = g2;
    ctx.fillRect(x - 110, HORIZON, 220, H - HORIZON);
  }
  
  const ms = moonState(hour);
  if (ms.up && ms.alpha > 0.01) {
    const ph = moonPhaseInfo();
    const strength = ms.alpha * (0.18 + 0.82 * ph.f) * ms.alt;
    if (strength > 0.015) {
      const halfW = 46 + 52 * ph.f;
      const g2 = ctx.createLinearGradient(ms.x - halfW, 0, ms.x + halfW, 0);
      g2.addColorStop(0, 'rgba(214,228,255,0)');
      g2.addColorStop(0.5, `rgba(214,228,255,${(0.03 + 0.13 * strength).toFixed(3)})`);
      g2.addColorStop(1, 'rgba(214,228,255,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(ms.x - halfW, HORIZON, halfW * 2, H - HORIZON);
    }
  }
  
  ctx.save();
  ctx.globalAlpha = lerp(0.2, 0.14, dk);
  ctx.fillStyle = rgb(mix([255, 255, 255], [159, 182, 224], dk));
  for (let i = 0; i < 26; i++) {
    const yy = HORIZON + 14 + (i * 13.7) % (H - HORIZON - 16);
    const xx = ((i * 97.3 + t * 0.004 * (i % 3 + 1)) % (W + 90)) - 40;
    const ww = 14 + (i % 5) * 7;
    ctx.fillRect(xx, yy, ww, 1);
  }
  ctx.restore();
}


const WEATHER_CFG = {
  sunny:   { clouds: 3, cloudAlpha: 0.9,  dim: 0,    rain: 0, fog: 0, snowf: 0 },
  cloudy:  { clouds: 6, cloudAlpha: 0.95, dim: 0.12, rain: 0, fog: 0, snowf: 0 },
  rain:    { clouds: 8, cloudAlpha: 1,    dim: 0.4,  rain: 1, fog: 0.12, snowf: 0 },
  fog:     { clouds: 4, cloudAlpha: 0.6,  dim: 0.12, rain: 0, fog: 1, snowf: 0 },
  snow:    { clouds: 7, cloudAlpha: 0.95, dim: 0.18, rain: 0, fog: 0.18, snowf: 1 },
};


function tintFor(hour) {
  
  const alt = sunAltitude(hour);
  if (alt > 0.34) return { c: null, a: 0 };
  if (alt > 0) {
    const k = 1 - alt / 0.34; 
    return { c: [255, 152, 92], a: 0.36 * k };
  }
  const k = clamp(-alt / 0.42, 0, 1); 
  const c = k < 0.32
    ? mix([255, 152, 92], [136, 108, 126], k / 0.32)
    : mix([136, 108, 126], [58, 48, 92], (k - 0.32) / 0.68);
  return { c, a: lerp(0.36, 0.46, k) };
}

function groundColor(c, tint) {
  if (!tint.c || tint.a <= 0) return c;
  return mix(c, tint.c, tint.a);
}

function cellStyle(lv, gx, gy) {
  
  const pal = currentPalette();
  if (lv <= 1) return { top: pal.sand, right: pal.sand, left: pal.sandSide, kind: 'sand' };
  if (lv >= pal.snowLine) {
    return { top: pal.snow, right: mix(pal.snow, [196, 208, 220], 0.25), left: mix(pal.snow, [150, 168, 190], 0.42), kind: 'snow' };
  }
  if (lv >= 4) {
    if (lv === 5) {
      const r = mix(pal.rock, pal.snow, 0.42);
      return { top: r, right: mix(r, scaleC(pal.rock, 0.94), 0.4), left: mix(pal.rockSide, pal.snow, 0.18), kind: 'rock' };
    }
    return { top: pal.rock, right: scaleC(pal.rock, 0.94), left: pal.rockSide, kind: 'rock' };
  }
  
  const g = lv === 2 ? mix(pal.grass, [255, 255, 255], 0.05) : pal.grass;
  return { top: g, right: scaleC(g, 0.92), left: pal.grassSide, kind: 'grass' };
}

function isLand(lv) { return lv > 0; }

function drawIsland(hour, t) {
  const pal = currentPalette();
  const tint = tintFor(hour);

  
  const shallow = mix([124, 196, 200], [30, 56, 96], 0.08 + 0.47 * darkness(hour));
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      if (lvAt(gx, gy) !== 0) continue;
      const near = isLand(lvAt(gx + 1, gy)) || isLand(lvAt(gx - 1, gy)) || isLand(lvAt(gx, gy + 1)) || isLand(lvAt(gx, gy - 1))
        || isLand(lvAt(gx + 2, gy)) || isLand(lvAt(gx - 2, gy)) || isLand(lvAt(gx, gy + 2)) || isLand(lvAt(gx, gy - 2));
      if (!near) continue;
      const A = iso(gx, gy, 0), B = iso(gx + 1, gy, 0), C = iso(gx + 1, gy + 1, 0), D = iso(gx, gy + 1, 0);
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath();
      ctx.fillStyle = rgb(groundColor(shallow, tint), 0.46);
      ctx.fill();
      if (isLand(lvAt(gx + 1, gy)) || isLand(lvAt(gx - 1, gy)) || isLand(lvAt(gx, gy + 1)) || isLand(lvAt(gx, gy - 1))) {
        ctx.strokeStyle = 'rgba(255,255,255,0.26)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
  }

  
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const lv = level[gy][gx];
      if (lv <= 0) continue;
      const st = cellStyle(lv, gx, gy);
      const jitter = 0.97 + hash2(gx, gy) * 0.06;

      const A = iso(gx, gy, lv), B = iso(gx + 1, gy, lv), C = iso(gx + 1, gy + 1, lv), D = iso(gx, gy + 1, lv);

      
      const lvR = lvAt(gx + 1, gy);
      if (lvR < lv) {
        const B2 = iso(gx + 1, gy, lvR), C2 = iso(gx + 1, gy + 1, lvR);
        ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(C2[0], C2[1]); ctx.lineTo(B2[0], B2[1]); ctx.closePath();
        ctx.fillStyle = rgb(groundColor(scaleC(st.right, jitter), tint));
        ctx.fill();
      }
      
      const lvL = lvAt(gx, gy + 1);
      if (lvL < lv) {
        const D2 = iso(gx, gy + 1, lvL), C2 = iso(gx + 1, gy + 1, lvL);
        ctx.beginPath(); ctx.moveTo(D[0], D[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(C2[0], C2[1]); ctx.lineTo(D2[0], D2[1]); ctx.closePath();
        ctx.fillStyle = rgb(groundColor(scaleC(st.left, jitter), tint));
        ctx.fill();
      }
      
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath();
      ctx.fillStyle = rgb(groundColor(scaleC(st.top, jitter), tint));
      ctx.fill();

      
      const hh = hash2(gx * 7 + 3, gy * 5 + 1);
      if (st.kind === 'grass' && hh > 0.62) {
        const cx = (A[0] + B[0] + C[0] + D[0]) / 4;
        const cy = (A[1] + B[1] + C[1] + D[1]) / 4;
        ctx.strokeStyle = rgb(scaleC(groundColor(st.top, tint), 0.82));
        ctx.lineWidth = 1.1; ctx.lineCap = 'round';
        for (let k = 0; k < 2; k++) {
          const ox = (hash2(gx * 11 + k, gy * 7 + 2) - 0.5) * 20;
          const oy = (hash2(gx * 5 + k, gy * 13 + 4) - 0.5) * 9;
          ctx.beginPath();
          ctx.moveTo(cx + ox, cy + oy + 2.4);
          ctx.lineTo(cx + ox - 1.7, cy + oy - 1.4);
          ctx.moveTo(cx + ox, cy + oy + 2.4);
          ctx.lineTo(cx + ox + 1.7, cy + oy - 1.4);
          ctx.stroke();
        }
        if (state.season === 'spring' && hh > 0.86) {
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.beginPath(); ctx.arc(cx + (hh - 0.5) * 18, cy + 1.5, 1.4, 0, Math.PI * 2); ctx.fill();
        } else if (state.season === 'summer' && hh > 0.9) {
          ctx.fillStyle = 'rgba(255,238,150,0.9)';
          ctx.beginPath(); ctx.arc(cx - 5, cy - 0.5, 1.3, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
}

function currentSeaTint(hour) { return [0, 0, 0]; }


const ZONES = [
  { key: 'mountain', name: '山', sub: '北坡 · 雪线', gx: 19.4, gy: 17.6, dz: 1.6 },
  { key: 'study',    name: '学习区', sub: '书屋', gx: 18.7, gy: 23.5, dz: 4.6 },
  { key: 'home',     name: '生活区', sub: '小屋', gx: 21.6, gy: 19.3, dz: 3.8 },
  { key: 'work',     name: '工作区', sub: '工坊 · 风电', gx: 23.4, gy: 14.9, dz: 4.8 },
  { key: 'play',     name: '游玩区', sub: '草坡', gx: 20.9, gy: 25.0, dz: 1.8 },
  { key: 'beach',    name: '海边', sub: '灯塔 · 栈桥', gx: 25.9, gy: 22.2, dz: 3.0 },
];


function isoBox(gx, gy, gz, w, d, h, colors) {
  
  const z0 = gz, z1 = gz + h;
  const A = iso(gx, gy, z1), B = iso(gx + w, gy, z1), C = iso(gx + w, gy + d, z1), D = iso(gx, gy + d, z1);
  const B0 = iso(gx + w, gy, z0), C0 = iso(gx + w, gy + d, z0), D0 = iso(gx, gy + d, z0);
  
  ctx.beginPath(); ctx.moveTo(D[0], D[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(C0[0], C0[1]); ctx.lineTo(D0[0], D0[1]); ctx.closePath();
  ctx.fillStyle = rgb(colors.left); ctx.fill();
  
  ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(C0[0], C0[1]); ctx.lineTo(B0[0], B0[1]); ctx.closePath();
  ctx.fillStyle = rgb(colors.right); ctx.fill();
  
  ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath();
  ctx.fillStyle = rgb(colors.top); ctx.fill();
  return { A, B, C, D, top: colors.top };
}


function drawHouse(gx, gy, s, hour, t, pal, tint, idx) {
  const gz = lvAt(gx, gy);
  const wallTop = [244, 232, 212], wallR = [236, 220, 196], wallL = [196, 176, 152];
  const roofTop = mix([203, 106, 78], tint.c || [0, 0, 0], tint.a);
  const roofR = scaleC(roofTop, 0.9), roofL = scaleC(roofTop, 0.72);
  const w = 1.05 * s, d = 1.05 * s, h = 0.78 * s;
  const g = (c) => groundColor(c, tint);
  const box = isoBox(gx, gy, gz, w, d, h, {
    top: g(wallTop), right: g(wallR), left: g(wallL),
  });
  
  const peakZ = gz + h + 0.62 * s;
  const cx = gx + w / 2, cy = gy + d / 2;
  const P = iso(cx, cy, peakZ);
  const over = 0.14 * s;
  const A = iso(gx - over, gy - over, gz + h), B = iso(gx + w + over, gy - over, gz + h);
  const C = iso(gx + w + over, gy + d + over, gz + h), D = iso(gx - over, gy + d + over, gz + h);
  
  ctx.beginPath(); ctx.moveTo(D[0], D[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(P[0], P[1]); ctx.closePath();
  ctx.fillStyle = rgb(g(roofL)); ctx.fill();
  
  ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(P[0], P[1]); ctx.closePath();
  ctx.fillStyle = rgb(g(roofR)); ctx.fill();
  
  ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(D[0], D[1]); ctx.lineTo(P[0], P[1]); ctx.closePath();
  ctx.fillStyle = rgb(g(roofTop)); ctx.fill();

  
  const lit = litLevel(hour);
  const Bz = iso(gx + w, gy, gz + h * 0.68), Cz = iso(gx + w, gy + d, gz + h * 0.68);
  const Bz0 = iso(gx + w, gy, gz + h * 0.30), Cz0 = iso(gx + w, gy + d, gz + h * 0.30);
  const at = (p, q, u) => [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
  const p1 = at(Bz, Cz, 0.30), p2 = at(Bz, Cz, 0.50), p3 = at(Bz0, Cz0, 0.50), p4 = at(Bz0, Cz0, 0.30);
  ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]); ctx.closePath();
  ctx.fillStyle = rgb(mix(g(mix([120, 160, 180], [255, 255, 255], 0.25)), [255, 210, 122], lit));
  ctx.fill();

  
  const q1 = at(iso(gx, gy + d, gz + h * 0.68), iso(gx + w, gy + d, gz + h * 0.68), 0.28);
  const q2 = at(iso(gx, gy + d, gz + h * 0.68), iso(gx + w, gy + d, gz + h * 0.68), 0.46);
  const q3 = at(iso(gx, gy + d, gz + h * 0.30), iso(gx + w, gy + d, gz + h * 0.30), 0.46);
  const q4 = at(iso(gx, gy + d, gz + h * 0.30), iso(gx + w, gy + d, gz + h * 0.30), 0.28);
  ctx.beginPath(); ctx.moveTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); ctx.lineTo(q3[0], q3[1]); ctx.lineTo(q4[0], q4[1]); ctx.closePath();
  ctx.fillStyle = rgb(mix(g(mix([120, 160, 180], [255, 255, 255], 0.05)), [255, 210, 122], lit));
  ctx.fill();

  if (lit > 0.01) {
    
    const mid = at(iso(gx + w, gy, gz + h * 0.5), iso(gx + w, gy + d, gz + h * 0.5), 0.4);
    const gr = ctx.createRadialGradient(mid[0], mid[1], 0, mid[0], mid[1], 38);
    gr.addColorStop(0, `rgba(255,206,126,${(0.46 * lit).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,206,126,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(mid[0], mid[1], 38, 0, Math.PI * 2); ctx.fill();
  }

  
  const chx = gx + w * 0.34, chy = gy + d * 0.36;
  isoBox(chx, chy, gz + h + 0.1, 0.16, 0.16, 0.42, { top: g([150, 126, 108]), right: g([134, 112, 96]), left: g([108, 90, 78]) });
  const sp = iso(chx + 0.08, chy + 0.08, gz + h + 0.56);
  for (let i = 0; i < 3; i++) {
    const ph = ((t * 0.00012 + i * 0.33 + idx * 0.21) % 1);
    ctx.fillStyle = `rgba(255,255,255,${0.32 * (1 - ph)})`;
    ctx.beginPath();
    ctx.arc(sp[0] + Math.sin(ph * 5 + i) * 3, sp[1] - ph * 26, 2.2 + ph * 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
}


function drawTree(gx, gy, s, hour, t, kind) {
  const pal = currentPalette();
  const tint = tintFor(hour);
  const gz = lvAt(gx, gy);
  const p = iso(gx, gy, gz);
  const g = (c) => groundColor(c, tint);
  const trunk = g(pal.trunk);

  if (kind === 'pine') {
    
    const col = g(pal.leaf);
    ctx.fillStyle = rgb(trunk);
    ctx.fillRect(p[0] - 1.2 * s, p[1] - 4 * s, 2.4 * s, 5 * s);
    for (let i = 0; i < 3; i++) {
      const yy = p[1] - 3 * s - i * 6 * s;
      const ww = (9 - i * 2.2) * s;
      ctx.beginPath(); ctx.moveTo(p[0] - ww, yy); ctx.lineTo(p[0] + ww, yy); ctx.lineTo(p[0], yy - 10 * s); ctx.closePath();
      ctx.fillStyle = rgb(i === 0 ? scaleC(col, 0.86) : i === 1 ? col : mix(col, [255, 255, 255], 0.12));
      ctx.fill();
    }
    if (pal.snowLine <= 3) {
      
      ctx.fillStyle = 'rgba(250,252,255,.92)';
      ctx.beginPath(); ctx.moveTo(p[0] - 4.4 * s, p[1] - 15 * s); ctx.lineTo(p[0] + 4.4 * s, p[1] - 15 * s); ctx.lineTo(p[0], p[1] - 21 * s); ctx.closePath(); ctx.fill();
    }
    return;
  }

  
  const col = g(kind === 'blossom' ? pal.leafAlt : pal.leaf);
  const colHi = mix(col, [255, 255, 255], 0.16);
  const colLo = scaleC(col, 0.82);
  ctx.fillStyle = rgb(trunk);
  ctx.beginPath();
  ctx.moveTo(p[0] - 1.3 * s, p[1]);
  ctx.lineTo(p[0] + 1.3 * s, p[1]);
  ctx.lineTo(p[0] + 0.8 * s, p[1] - 9 * s);
  ctx.lineTo(p[0] - 0.8 * s, p[1] - 9 * s);
  ctx.closePath(); ctx.fill();
  const cy = p[1] - 14 * s;
  ctx.fillStyle = rgb(colLo);
  ctx.beginPath(); ctx.arc(p[0] - 6.5 * s, cy + 2 * s, 6.8 * s, 0, Math.PI * 2); ctx.arc(p[0] + 6.5 * s, cy + 2 * s, 6.8 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgb(col);
  ctx.beginPath(); ctx.arc(p[0], cy - 2.5 * s, 8.6 * s, 0, Math.PI * 2); ctx.arc(p[0] - 5.5 * s, cy + 2 * s, 6.2 * s, 0, Math.PI * 2); ctx.arc(p[0] + 5.5 * s, cy + 2.5 * s, 6.0 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgb(colHi);
  ctx.beginPath(); ctx.arc(p[0] - 2.4 * s, cy - 5 * s, 4.4 * s, 0, Math.PI * 2); ctx.fill();
  if (pal.snowLine <= 3) {
    ctx.fillStyle = 'rgba(250,252,255,.92)';
    ctx.beginPath(); ctx.arc(p[0] - 1.5 * s, cy - 6.5 * s, 5.6 * s, Math.PI, Math.PI * 2); ctx.fill();
  }
}


function drawLighthouse(gx, gy, s, hour, t) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const p = iso(gx, gy, gz);
  const lit = litLevel(hour);
  const hgt = 30 * s;
  
  const bw = 7 * s, tw = 4.6 * s, cx = p[0], by = p[1];
  ctx.beginPath();
  ctx.moveTo(cx - bw, by); ctx.lineTo(cx + bw, by); ctx.lineTo(cx + tw, by - hgt); ctx.lineTo(cx - tw, by - hgt); ctx.closePath();
  ctx.fillStyle = rgb(g([240, 238, 230])); ctx.fill();
  
  ctx.save(); ctx.beginPath();
  ctx.moveTo(cx - bw, by); ctx.lineTo(cx + bw, by); ctx.lineTo(cx + tw, by - hgt); ctx.lineTo(cx - tw, by - hgt); ctx.closePath(); ctx.clip();
  ctx.fillStyle = rgb(g([214, 96, 82]));
  ctx.fillRect(cx - bw, by - hgt * 0.42, bw * 2, hgt * 0.2);
  ctx.fillRect(cx - bw, by - hgt * 0.76, bw * 2, hgt * 0.14);
  ctx.restore();
  
  ctx.fillStyle = rgb(g([90, 102, 118]));
  ctx.fillRect(cx - tw - 1.6 * s, by - hgt - 8 * s, (tw + 1.6 * s) * 2, 8 * s);
  ctx.fillStyle = rgb(mix(g([170, 200, 214]), [255, 224, 154], lit));
  ctx.fillRect(cx - tw + 0.6 * s, by - hgt - 7 * s, (tw - 0.6 * s) * 2, 5.4 * s);
  
  ctx.beginPath();
  ctx.moveTo(cx - tw - 2.6 * s, by - hgt - 8 * s); ctx.lineTo(cx + tw + 2.6 * s, by - hgt - 8 * s); ctx.lineTo(cx, by - hgt - 16 * s); ctx.closePath();
  ctx.fillStyle = rgb(g([88, 96, 112])); ctx.fill();

  if (lit > 0.01) {
    const ly = by - hgt - 4.5 * s;
    const gr = ctx.createRadialGradient(cx, ly, 0, cx, ly, 66 * s);
    gr.addColorStop(0, `rgba(255,216,148,${(0.66 * lit).toFixed(3)})`);
    gr.addColorStop(0.5, `rgba(255,190,116,${(0.26 * lit).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,190,116,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, ly, 66 * s, 0, Math.PI * 2); ctx.fill();
    
    const swing = Math.sin(t * 0.0009) * 0.55;
    ctx.save(); ctx.translate(cx, ly); ctx.rotate(swing);
    const beam = ctx.createLinearGradient(0, 0, 130 * s, 0);
    beam.addColorStop(0, `rgba(255,226,166,${(0.42 * lit).toFixed(3)})`);
    beam.addColorStop(1, 'rgba(255,226,166,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(0, -2 * s); ctx.lineTo(130 * s, -17 * s); ctx.lineTo(130 * s, 15 * s); ctx.lineTo(0, 2 * s); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}


function drawWorkshop(gx, gy, s, hour, t, pal, tint) {
  const gz = lvAt(gx, gy);
  const g = (c) => groundColor(c, tint);
  const lit = litLevel(hour);
  const w = 1.4 * s, d = 1.1 * s, h = 0.68 * s;
  
  isoBox(gx - 0.06 * s, gy - 0.06 * s, gz, w + 0.12 * s, d + 0.12 * s, 0.08 * s, {
    top: g([198, 192, 180]), right: g([168, 162, 150]), left: g([146, 140, 130]),
  });
  const z0 = gz + 0.08 * s;
  
  isoBox(gx, gy, z0, w, d, h, {
    top: g([234, 224, 206]), right: g([226, 212, 190]), left: g([186, 170, 148]),
  });
  const z1 = z0 + h;
  
  const o = 0.11 * s, gyc = gy + d / 2, zR = z1 + 0.5 * s;
  const q = (a, b, c2, d2) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c2[0], c2[1]); ctx.lineTo(d2[0], d2[1]); ctx.closePath(); };
  
  const gA = iso(gx + w, gy, z1), gB = iso(gx + w, gy + d, z1), gR = iso(gx + w, gyc, zR);
  ctx.beginPath(); ctx.moveTo(gA[0], gA[1]); ctx.lineTo(gB[0], gB[1]); ctx.lineTo(gR[0], gR[1]); ctx.closePath();
  ctx.fillStyle = rgb(g([232, 220, 200])); ctx.fill();
  
  const gw = iso(gx + w, gyc, z1 + 0.28 * s);
  ctx.beginPath(); ctx.arc(gw[0], gw[1], 2.2 * s, 0, Math.PI * 2);
  ctx.fillStyle = rgb(mix(g([126, 166, 186]), [255, 217, 138], lit)); ctx.fill();
  ctx.strokeStyle = rgb(mix([92, 74, 58], [120, 84, 30], lit), 0.55 + 0.05 * lit); ctx.lineWidth = 1.0 * s; ctx.stroke();
  
  const roofPt = (u, f) => iso(gx - o + (w + 2 * o) * u, gyc + f * (d / 2 + o), zR - f * (zR - z1));
  const eL = roofPt(0, 1), eR = roofPt(1, 1), rL = roofPt(0, 0), rR = roofPt(1, 0);
  q(eL, eR, rR, rL);
  ctx.fillStyle = rgb(g([200, 120, 92])); ctx.fill();
  
  ctx.strokeStyle = rgb(g([226, 150, 118])); ctx.lineWidth = 1.5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rL[0], rL[1]); ctx.lineTo(rR[0], rR[1]); ctx.stroke();
  
  const sk1 = [roofPt(0.14, 0.34), roofPt(0.86, 0.34), roofPt(0.86, 0.6), roofPt(0.14, 0.6)];
  q(sk1[0], sk1[1], sk1[2], sk1[3]);
  ctx.fillStyle = rgb(mix(g([140, 178, 194]), [255, 217, 138], lit)); ctx.fill();
  ctx.strokeStyle = rgb(mix([72, 92, 104], [120, 84, 30], lit), 0.5 + 0.05 * lit); ctx.lineWidth = 0.9 * s;
  ctx.beginPath();
  for (let k = 1; k < 4; k++) { const pA = roofPt(0.14 + 0.72 * k / 4, 0.34), pB = roofPt(0.14 + 0.72 * k / 4, 0.6); ctx.moveTo(pA[0], pA[1]); ctx.lineTo(pB[0], pB[1]); }
  ctx.stroke();
  if (lit > 0.01) {
    const gp = roofPt(0.5, 0.47);
    const gr = ctx.createRadialGradient(gp[0], gp[1], 0, gp[0], gp[1], 38);
    gr.addColorStop(0, `rgba(255,218,148,${(0.46 * lit).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,218,148,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(gp[0], gp[1], 38, 0, Math.PI * 2); ctx.fill();
  }
  
  const at = (p, q2, u) => [lerp(p[0], q2[0], u), lerp(p[1], q2[1], u)];
  const LW = (u, z) => iso(gx + w * u, gy + d, z);
  const winA = [LW(0.16, z0 + h * 0.34), LW(0.58, z0 + h * 0.34), LW(0.58, z0 + h * 0.8), LW(0.16, z0 + h * 0.8)];
  q(winA[0], winA[1], winA[2], winA[3]);
  ctx.fillStyle = rgb(mix(g([128, 168, 184]), [255, 217, 138], lit)); ctx.fill();
  ctx.strokeStyle = rgb(mix([72, 92, 104], [120, 84, 30], lit), 0.5 + 0.05 * lit); ctx.lineWidth = 0.9 * s;
  ctx.beginPath();
  for (let k = 1; k < 3; k++) { const p1 = at(winA[0], winA[1], k / 3), p2 = at(winA[3], winA[2], k / 3); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); }
  const pm1 = at(winA[0], winA[3], 0.5), pm2 = at(winA[1], winA[2], 0.5);
  ctx.moveTo(pm1[0], pm1[1]); ctx.lineTo(pm2[0], pm2[1]);
  ctx.stroke();
  if (lit > 0.01) {
    const gp = at(winA[0], winA[2], 0.5);
    const gr = ctx.createRadialGradient(gp[0], gp[1], 0, gp[0], gp[1], 26);
    gr.addColorStop(0, `rgba(255,224,160,${(0.40 * lit).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,224,160,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(gp[0], gp[1], 26, 0, Math.PI * 2); ctx.fill();
  }
  
  const RW = (v, z) => iso(gx + w, gy + d * v, z);
  q(RW(0.2, z0), RW(0.56, z0), RW(0.56, z0 + h * 0.58), RW(0.2, z0 + h * 0.58));
  ctx.fillStyle = rgb(g([96, 112, 114])); ctx.fill();
  q(RW(0.24, z0), RW(0.52, z0), RW(0.52, z0 + h * 0.52), RW(0.24, z0 + h * 0.52));
  ctx.fillStyle = rgb(g([72, 92, 96])); ctx.fill();
  const em = RW(0.74, z0 + h * 0.66);
  ctx.fillStyle = rgb(g([242, 197, 107])); ctx.beginPath(); ctx.arc(em[0], em[1], 3.3 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgb(g([92, 78, 58])); ctx.beginPath(); ctx.arc(em[0], em[1], 1.3 * s, 0, Math.PI * 2); ctx.fill();
  
  const chx = gx + 0.14 * s, chy = gy + 0.24 * s, chz = z1 + 0.12 * s;
  isoBox(chx, chy, chz, 0.17 * s, 0.17 * s, 0.66 * s, {
    top: g([214, 158, 134]), right: g([196, 138, 114]), left: g([168, 114, 94]),
  });
  isoBox(chx - 0.02 * s, chy - 0.02 * s, chz + 0.66 * s, 0.21 * s, 0.21 * s, 0.07 * s, {
    top: g([226, 176, 152]), right: g([206, 152, 128]), left: g([176, 124, 102]),
  });
  
  const sp = iso(chx + 0.085 * s, chy + 0.085 * s, chz + 0.78 * s);
  for (let k = 0; k < 3; k++) {
    const ph = ((t * 0.00016 + k / 3) % 1);
    const sx = sp[0] + ph * 9 * s + Math.sin(ph * 6 + k * 2) * 1.6 * s;
    const sy = sp[1] - ph * 17 * s;
    const rr = (1.6 + ph * 3.6) * s;
    ctx.fillStyle = `rgba(246,246,242,${(1 - ph) * 0.42})`;
    ctx.beginPath(); ctx.arc(sx, sy, rr, 0, Math.PI * 2); ctx.fill();
  }
}


function drawTurbine(gx, gy, s, hour, t, phase, dir) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const p = iso(gx, gy, gz);
  const cx = p[0], by = p[1];
  const H = 44 * s, R = 14 * s;
  
  ctx.fillStyle = 'rgba(24,34,44,.18)';
  ctx.beginPath(); ctx.ellipse(cx + 1.5 * s, by + 0.6 * s, 5.4 * s, 2.3 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgb(g([204, 206, 204]));
  ctx.beginPath(); ctx.ellipse(cx, by, 3.6 * s, 1.6 * s, 0, 0, Math.PI * 2); ctx.fill();
  
  const bw = 2.3 * s, tw = 1.05 * s;
  ctx.beginPath(); ctx.moveTo(cx - bw, by); ctx.lineTo(cx + bw, by); ctx.lineTo(cx + tw, by - H); ctx.lineTo(cx - tw, by - H); ctx.closePath();
  ctx.fillStyle = rgb(g([246, 248, 250])); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx, by); ctx.lineTo(cx + bw, by); ctx.lineTo(cx + tw, by - H); ctx.lineTo(cx, by - H); ctx.closePath();
  ctx.fillStyle = rgb(g([214, 222, 230])); ctx.fill();
  
  const nx = cx, ny = by - H;
  ctx.fillStyle = rgb(g([236, 240, 244]));
  ctx.beginPath(); ctx.ellipse(nx + 0.4 * s, ny - 0.4 * s, 3.0 * s, 1.9 * s, 0, 0, Math.PI * 2); ctx.fill();
  
  const hub = [nx + 0.9 * s, ny - 0.5 * s];
  const ang = phase + t * 0.00075 * dir;
  ctx.save(); ctx.translate(hub[0], hub[1]); ctx.rotate(ang);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.moveTo(-0.95 * s, -0.6 * s);
    ctx.quadraticCurveTo(-1.9 * s, -R * 0.45, -0.75 * s, -R);
    ctx.lineTo(0.75 * s, -R);
    ctx.quadraticCurveTo(1.9 * s, -R * 0.45, 0.95 * s, -0.6 * s);
    ctx.closePath();
    ctx.fillStyle = rgb(g([244, 247, 250])); ctx.fill();
    
    ctx.beginPath();
    ctx.moveTo(-0.72 * s, -R * 0.82); ctx.lineTo(-0.75 * s, -R); ctx.lineTo(0.75 * s, -R); ctx.lineTo(0.72 * s, -R * 0.82); ctx.closePath();
    ctx.fillStyle = rgb(g([218, 86, 76])); ctx.fill();
  }
  ctx.restore();
  
  ctx.beginPath(); ctx.arc(hub[0], hub[1], 1.9 * s, 0, Math.PI * 2); ctx.fillStyle = rgb(g([228, 234, 240])); ctx.fill();
  ctx.beginPath(); ctx.arc(hub[0], hub[1], 0.8 * s, 0, Math.PI * 2); ctx.fillStyle = rgb(g([150, 160, 170])); ctx.fill();
}


function drawLibrary(gx, gy, s, hour, t) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const lit = litLevel(hour);
  
  isoBox(gx, gy, gz, 1.2 * s, 1.2 * s, 1.02 * s, {
    top: g([238, 226, 204]), right: g([228, 212, 186]), left: g([186, 168, 142]),
  });
  
  isoBox(gx + 0.35 * s, gy + 0.3 * s, gz + 1.02 * s, 0.56 * s, 0.56 * s, 0.92 * s, {
    top: g([240, 230, 210]), right: g([226, 212, 190]), left: g([184, 168, 146]),
  });
  
  const z2 = gz + 1.94 * s;
  const A = iso(gx + 0.28 * s, gy + 0.23 * s, z2), B = iso(gx + 0.98 * s, gy + 0.23 * s, z2);
  const C = iso(gx + 0.98 * s, gy + 0.93 * s, z2), D = iso(gx + 0.28 * s, gy + 0.93 * s, z2);
  const P = iso(gx + 0.63 * s, gy + 0.58 * s, z2 + 0.68 * s);
  ctx.beginPath(); ctx.moveTo(D[0], D[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(P[0], P[1]); ctx.closePath();
  ctx.fillStyle = rgb(g([126, 96, 84])); ctx.fill();
  ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(P[0], P[1]); ctx.closePath();
  ctx.fillStyle = rgb(g([158, 120, 102])); ctx.fill();
  ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(D[0], D[1]); ctx.lineTo(P[0], P[1]); ctx.closePath();
  ctx.fillStyle = rgb(g([176, 138, 116])); ctx.fill();

  
  const wp = iso(gx + 1.2 * s, gy + 0.55 * s, gz + 0.66 * s);
  ctx.fillStyle = rgb(mix(g([136, 176, 192]), [255, 225, 160], lit));
  ctx.beginPath(); ctx.ellipse(wp[0], wp[1], 3.2 * s, 4.6 * s, 0.5, 0, Math.PI * 2); ctx.fill();
  if (lit > 0.01) {
    const gr = ctx.createRadialGradient(wp[0], wp[1], 0, wp[0], wp[1], 40);
    gr.addColorStop(0, `rgba(255,220,150,${(0.52 * lit).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(wp[0], wp[1], 40, 0, Math.PI * 2); ctx.fill();
  }
}


function drawSwing(gx, gy, s, hour, t) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const p = iso(gx, gy, gz);
  const cx = p[0], by = p[1];
  const hgt = 20 * s;
  ctx.strokeStyle = rgb(g([110, 92, 72])); ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 10 * s, by); ctx.lineTo(cx - 4 * s, by - hgt); ctx.lineTo(cx + 4 * s, by - hgt); ctx.lineTo(cx + 10 * s, by); ctx.stroke();
  const sway = Math.sin(t * 0.0012) * 2.6 * s;
  ctx.lineWidth = 1.1 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 3 * s, by - hgt); ctx.lineTo(cx - 3 * s + sway, by - hgt + 12 * s);
  ctx.moveTo(cx + 1.8 * s, by - hgt); ctx.lineTo(cx + 1.8 * s + sway, by - hgt + 12 * s);
  ctx.stroke();
  ctx.fillStyle = rgb(g([176, 118, 72]));
  ctx.fillRect(cx - 4.6 * s + sway, by - hgt + 12 * s, 6.6 * s, 2 * s);
}


function drawPier(gx, gy, s, hour) {
  const gz = 0; 
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  for (let i = 0; i < 5; i++) {
    isoBox(gx, gy + i * 0.55 * s, gz + 0.18, 0.62 * s, 0.5 * s, 0.14, {
      top: g([196, 164, 122]), right: g([176, 144, 104]), left: g([150, 120, 84]),
    });
  }
  
  const p = iso(gx - 0.55 * s, gy + 2.3 * s, 0.08);
  const bob = Math.sin(performance.now() * 0.0014) * 1.2;
  ctx.save(); ctx.translate(p[0], p[1] + bob);
  ctx.fillStyle = rgb(g([228, 224, 214]));
  ctx.beginPath(); ctx.moveTo(-11 * s, -3 * s); ctx.lineTo(11 * s, -3 * s); ctx.lineTo(7 * s, 4 * s); ctx.lineTo(-8 * s, 4 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgb(g([196, 96, 80]));
  ctx.beginPath(); ctx.moveTo(-11 * s, -3 * s); ctx.lineTo(11 * s, -3 * s); ctx.lineTo(10 * s, -0.5 * s); ctx.lineTo(-10.3 * s, -0.5 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgb(g([120, 104, 90]));
  ctx.fillRect(-0.6 * s, -16 * s, 1.2 * s, 13 * s);
  ctx.restore();
}


function drawParasol(gx, gy, s, hour, cA, cB) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const p = iso(gx, gy, gz);
  const px = p[0], py = p[1];
  const H = 16 * s, R = 12 * s, ry = 5 * s;
  
  ctx.fillStyle = 'rgba(24,34,44,.16)';
  ctx.beginPath(); ctx.ellipse(px + 2.5 * s, py + 0.6 * s, R * 0.95, ry * 0.95, 0, 0, Math.PI * 2); ctx.fill();
  
  ctx.strokeStyle = rgb(g([138, 112, 86])); ctx.lineWidth = 1.5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - H); ctx.stroke();
  
  const cy = py - H, ay = cy - 6 * s, n = 8;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const x0 = px + Math.cos(a0) * R, y0 = cy + Math.sin(a0) * ry + 2 * s;
    const x1 = px + Math.cos(a1) * R, y1 = cy + Math.sin(a1) * ry + 2 * s;
    ctx.beginPath(); ctx.moveTo(px, ay); ctx.lineTo(x0, y0); ctx.lineTo(x1, y1); ctx.closePath();
    const base = i % 2 ? cB : cA;
    const shade = 1 - 0.10 * Math.max(0, Math.sin((a0 + a1) / 2));
    ctx.fillStyle = rgb(g(scaleC(base, shade)));
    ctx.fill();
  }
  
  ctx.fillStyle = rgb(g([246, 234, 212]));
  ctx.beginPath(); ctx.arc(px, ay - 0.6 * s, 1.7 * s, 0, Math.PI * 2); ctx.fill();
}

function drawTowel(gx, gy, s, hour, cA, cB) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const L = 1.05, Wd = 0.5;
  const P = (dx, dy) => iso(gx + dx, gy + dy, gz + 0.02);
  const poly = (pts) => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  };
  ctx.fillStyle = 'rgba(24,34,44,.15)';
  poly([P(0.06, 0.08), P(L + 0.06, 0.08), P(L + 0.06, Wd + 0.08), P(0.06, Wd + 0.08)]); ctx.fill();
  const stripes = 5;
  for (let i = 0; i < stripes; i++) {
    const x0 = (i / stripes) * L, x1 = ((i + 1) / stripes) * L;
    poly([P(x0, 0), P(x1, 0), P(x1, Wd), P(x0, Wd)]);
    ctx.fillStyle = rgb(g(i % 2 ? cB : cA)); ctx.fill();
  }
  
  const pp = P(L - 0.1, Wd / 2);
  ctx.fillStyle = rgb(g(cB));
  ctx.beginPath(); ctx.ellipse(pp[0], pp[1] - 1.1 * s, 4.4 * s, 2.5 * s, -0.32, 0, Math.PI * 2); ctx.fill();
}

function drawBall(gx, gy, s, hour) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const p = iso(gx, gy, gz);
  const r = 5.6 * s;
  const cx = p[0], cy = p[1] - r - 1.2 * s;
  ctx.fillStyle = 'rgba(24,34,44,.18)';
  ctx.beginPath(); ctx.ellipse(cx + 1.8 * s, p[1] + 0.4 * s, r * 0.95, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  const cols = [[238, 96, 92], [250, 246, 236], [86, 156, 196]];
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, i * Math.PI / 3 - 0.3, (i + 1) * Math.PI / 3 - 0.3);
    ctx.closePath(); ctx.fillStyle = rgb(g(cols[i % 3])); ctx.fill();
  }
  ctx.fillStyle = rgb(g([250, 246, 236]));
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.arc(cx - r * 0.38, cy - r * 0.42, r * 0.22, 0, Math.PI * 2); ctx.fill();
}

function drawSurfboard(gx, gy, s, hour, cA, cB) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const p = iso(gx, gy, gz);
  const bx = p[0], by = p[1];
  ctx.fillStyle = 'rgba(24,34,44,.15)';
  ctx.beginPath(); ctx.ellipse(bx + 2 * s, by + 1 * s, 7 * s, 2.6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(bx, by); ctx.rotate(0.22);
  const bw = 4.3 * s, bh = 22 * s;
  ctx.beginPath();
  ctx.moveTo(0, -bh);
  ctx.bezierCurveTo(bw * 1.5, -bh * 0.72, bw * 1.45, -bh * 0.15, bw * 0.55, 0);
  ctx.lineTo(-bw * 0.55, 0);
  ctx.bezierCurveTo(-bw * 1.45, -bh * 0.15, -bw * 1.5, -bh * 0.72, 0, -bh);
  ctx.closePath();
  ctx.fillStyle = rgb(g(cB)); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -bh * 0.96);
  ctx.bezierCurveTo(bw * 0.5, -bh * 0.7, bw * 0.5, -bh * 0.2, bw * 0.18, -bh * 0.02);
  ctx.lineTo(-bw * 0.18, -bh * 0.02);
  ctx.bezierCurveTo(-bw * 0.5, -bh * 0.2, -bw * 0.5, -bh * 0.7, 0, -bh * 0.96);
  ctx.closePath();
  ctx.fillStyle = rgb(g(cA)); ctx.fill();
  ctx.restore();
}

function drawSandcastle(gx, gy, s, hour) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const p = iso(gx, gy, gz);
  ctx.fillStyle = 'rgba(24,34,44,.13)';
  ctx.beginPath(); ctx.ellipse(p[0] + 3 * s, p[1] + 1.4 * s, 10 * s, 4.2 * s, 0, 0, Math.PI * 2); ctx.fill();
  const cols = { top: g([238, 216, 168]), right: g([216, 190, 138]), left: g([192, 164, 114]) };
  const colsD = { top: g([230, 206, 156]), right: g([206, 178, 126]), left: g([182, 152, 102]) };
  
  isoBox(gx - 0.25 * s, gy - 0.12 * s, gz, 0.5 * s, 0.42 * s, 0.12 * s, cols);
  isoBox(gx - 0.25 * s, gy - 0.12 * s, gz + 0.12 * s, 0.15 * s, 0.15 * s, 0.15 * s, colsD);
  isoBox(gx + 0.11 * s, gy - 0.1 * s, gz + 0.12 * s, 0.14 * s, 0.14 * s, 0.11 * s, colsD);
  
  const top = iso(gx - 0.17 * s, gy - 0.04 * s, gz + 0.27 * s);
  ctx.strokeStyle = rgb(g([120, 96, 70])); ctx.lineWidth = 1.1 * s;
  ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(top[0], top[1] - 7 * s); ctx.stroke();
  ctx.fillStyle = rgb(g([228, 104, 88]));
  ctx.beginPath(); ctx.moveTo(top[0], top[1] - 7 * s); ctx.lineTo(top[0] + 5.5 * s, top[1] - 5.2 * s); ctx.lineTo(top[0], top[1] - 3.4 * s); ctx.closePath(); ctx.fill();
}

function drawBucket(gx, gy, s, hour) {
  const gz = lvAt(gx, gy);
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const p = iso(gx, gy, gz);
  const cx = p[0], by = p[1];
  ctx.fillStyle = 'rgba(24,34,44,.15)';
  ctx.beginPath(); ctx.ellipse(cx + 1.4 * s, by + 0.6 * s, 5.2 * s, 2.2 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 4.2 * s, by - 7 * s); ctx.lineTo(cx + 4.2 * s, by - 7 * s);
  ctx.lineTo(cx + 3.2 * s, by); ctx.lineTo(cx - 3.2 * s, by); ctx.closePath();
  ctx.fillStyle = rgb(g([104, 168, 196])); ctx.fill();
  ctx.fillStyle = rgb(g([150, 206, 226]));
  ctx.beginPath(); ctx.ellipse(cx, by - 7 * s, 4.2 * s, 1.7 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgb(g([210, 220, 226])); ctx.lineWidth = 1 * s;
  ctx.beginPath(); ctx.arc(cx, by - 7 * s, 4.2 * s, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
}


const HERE_SPOTS = {
  mountain: [17.9, 18.7],
  study:    [19.15, 25.35],
  home:     [22.4, 22.0],
  work:     [24.35, 16.3],
  play:     [21.9, 23.9],
  beach:    [27.15, 17.7],
};
let hereZone = HERE_SPOTS[state.here] ? state.here : 'home';
const avatar = (() => {
  const [x, y] = HERE_SPOTS[hereZone];
  const z = lvAt(Math.floor(x), Math.floor(y));
  return { zone: hereZone, fx: x, fy: y, fz: z, tx: x, ty: y, tz: z, t0: 0, dur: 0 };
})();
function avatarPos(now) {
  const p = avatar.dur > 0 ? clamp((now - avatar.t0) / avatar.dur, 0, 1) : 1;
  const e = p * p * (3 - 2 * p);
  return { gx: lerp(avatar.fx, avatar.tx, e), gy: lerp(avatar.fy, avatar.ty, e), z: lerp(avatar.fz, avatar.tz, e), p };
}
function avatarSetZone(zone, instant) {
  if (!HERE_SPOTS[zone]) return;
  const now = performance.now();
  const [tx, ty] = HERE_SPOTS[zone];
  if (avatar.zone === zone && avatar.tx === tx && avatar.ty === ty && now - avatar.t0 >= avatar.dur) return;
  const cur = avatarPos(now);
  const tz = lvAt(Math.floor(tx), Math.floor(ty));
  hereZone = zone;
  avatar.zone = zone;
  avatar.fx = cur.gx; avatar.fy = cur.gy; avatar.fz = cur.z;
  avatar.tx = tx; avatar.ty = ty; avatar.tz = tz;
  avatar.t0 = now; avatar.dur = instant ? 0 : 950;
  if (typeof layoutTags === 'function') layoutTags();
}

function drawHer(t, hour) {
  const tint = tintFor(hour);
  const g = (c) => groundColor(c, tint);
  const a = avatarPos(t);
  const p = iso(a.gx, a.gy, a.z);
  const cx = p[0], by = p[1];
  const walking = a.p < 1;
  const ph = a.p * Math.PI * 5;
  const step = walking ? Math.sin(ph) : 0;
  const bob = walking ? Math.abs(Math.sin(ph)) * 2.0 : Math.sin(t * 0.0024) * 0.45;
  
  const pul = 0.5 + 0.5 * Math.sin(t * 0.0032);
  ctx.save();
  ctx.fillStyle = 'rgba(16,26,36,.22)';
  ctx.beginPath(); ctx.ellipse(cx + 0.8, by + 0.5, 4.8, 2.0, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(255,226,150,${0.42 + pul * 0.34})`;
  ctx.lineWidth = 1.25;
  ctx.beginPath(); ctx.ellipse(cx, by + 0.4, 6.4 + pul * 0.9, 2.7 + pul * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  
  ctx.save();
  ctx.translate(cx, by - bob);
  ctx.scale(0.88, 0.88);
  
  ctx.fillStyle = rgb(g([54, 60, 84]));
  ctx.beginPath(); ctx.roundRect(-2.4 + step * 0.9, -3.6, 2.1, 3.8, 0.9); ctx.fill();
  ctx.beginPath(); ctx.roundRect(0.3 - step * 0.9, -3.6, 2.1, 3.8, 0.9); ctx.fill();
  
  ctx.beginPath();
  ctx.moveTo(-2.4, -9.9); ctx.quadraticCurveTo(-3.5, -9.6, -3.5, -8.5);
  ctx.lineTo(-4.1, -3.9); ctx.quadraticCurveTo(-4.1, -3.1, -3.2, -3.1);
  ctx.lineTo(3.2, -3.1); ctx.quadraticCurveTo(4.1, -3.1, 4.1, -3.9);
  ctx.lineTo(3.5, -8.5); ctx.quadraticCurveTo(3.5, -9.6, 2.4, -9.9);
  ctx.closePath();
  ctx.fillStyle = rgb(g([250, 198, 92])); ctx.fill();
  
  ctx.beginPath();
  ctx.moveTo(0.9, -9.9); ctx.lineTo(2.4, -9.9); ctx.quadraticCurveTo(3.5, -9.6, 3.5, -8.5);
  ctx.lineTo(4.1, -3.9); ctx.quadraticCurveTo(4.1, -3.1, 3.2, -3.1);
  ctx.lineTo(1.9, -3.1); ctx.closePath();
  ctx.fillStyle = rgb(g([226, 168, 66])); ctx.fill();
  
  ctx.fillStyle = 'rgba(96,72,44,.72)';
  ctx.beginPath(); ctx.arc(0.1, -7.7, 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0.1, -5.6, 0.55, 0, Math.PI * 2); ctx.fill();
  
  const sw = step * 0.32;
  ctx.fillStyle = rgb(g([242, 186, 80]));
  ctx.save(); ctx.translate(-2.8, -8.9); ctx.rotate(0.18 + sw);
  ctx.beginPath(); ctx.roundRect(-0.95, -0.4, 1.9, 4.3, 0.95); ctx.fill(); ctx.restore();
  ctx.fillStyle = rgb(g([214, 158, 62]));
  ctx.save(); ctx.translate(2.8, -8.9); ctx.rotate(-0.18 + sw);
  ctx.beginPath(); ctx.roundRect(-0.95, -0.4, 1.9, 4.3, 0.95); ctx.fill(); ctx.restore();
  
  ctx.fillStyle = rgb(g([252, 222, 196]));
  ctx.beginPath(); ctx.arc(-3.75, -4.9 - sw * 2, 0.85, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.75, -4.9 + sw * 2, 0.85, 0, Math.PI * 2); ctx.fill();
  
  ctx.fillStyle = rgb(g([64, 158, 168]));
  ctx.beginPath(); ctx.roundRect(-3.1, -10.9, 6.2, 1.9, 0.95); ctx.fill();
  ctx.beginPath(); ctx.roundRect(1.1, -9.9, 1.6, 3.4, 0.8); ctx.fill();
  
  ctx.fillStyle = rgb(g([80, 56, 46]));
  ctx.beginPath(); ctx.arc(0, -13.9, 3.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -17.5, 1.8, 0, Math.PI * 2); ctx.fill();
  
  ctx.fillStyle = rgb(g([232, 96, 84]));
  ctx.beginPath(); ctx.ellipse(-1.65, -17.7, 1.3, 0.95, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1.65, -17.7, 1.3, 0.95, 0.5, 0, Math.PI * 2); ctx.fill();
  
  ctx.fillStyle = rgb(g([252, 224, 198]));
  ctx.beginPath(); ctx.arc(0, -13.1, 2.95, 0, Math.PI * 2); ctx.fill();
  
  ctx.fillStyle = rgb(g([80, 56, 46]));
  ctx.beginPath(); ctx.arc(0, -13.25, 3.02, Math.PI * 1.03, Math.PI * 1.97); ctx.closePath(); ctx.fill();
  
  ctx.beginPath(); ctx.roundRect(-3.7, -13.6, 1.3, 3.1, 0.65); ctx.fill();
  ctx.beginPath(); ctx.roundRect(2.4, -13.6, 1.3, 3.1, 0.65); ctx.fill();
  
  ctx.fillStyle = 'rgba(44,36,44,.92)';
  ctx.beginPath(); ctx.arc(-1.1, -12.85, 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1.1, -12.85, 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  
  const label = `她在 · ${ZONE_NAME_BY_KEY[hereZone] || ''}`;
  ctx.save();
  ctx.font = '600 9.5px "PingFang SC","Microsoft YaHei",sans-serif';
  const tw = ctx.measureText(label).width;
  const bw = tw + 14, bh = 14.5;
  let bx = cx - bw / 2, byy = by - bob - 33.5;
  bx = clamp(bx, 4, W - bw - 4);
  byy = Math.max(byy, 4);
  const bcx = bx + bw / 2;
  ctx.fillStyle = 'rgba(16,26,42,.86)';
  ctx.strokeStyle = 'rgba(255,222,150,.62)';
  ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.roundRect(bx, byy, bw, bh, bh / 2); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bcx - 3.6, byy + bh - 0.4); ctx.lineTo(bcx, byy + bh + 3.8); ctx.lineTo(bcx + 3.6, byy + bh - 0.4); ctx.closePath();
  ctx.fillStyle = 'rgba(16,26,42,.86)'; ctx.fill();
  ctx.fillStyle = '#FFE8B8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, bcx, byy + bh / 2 + 0.4);
  ctx.restore();
}


function drawLandmarks(hour, t) {
  const pal = currentPalette();
  const tint = tintFor(hour);
  
  const trees = [
    
    ['blossom', 14.6, 23.4, 1.2], ['broad', 15.3, 24.3, 1.1], ['broad', 13.6, 22.4, 1.1],
    ['broad', 14.3, 25.2, 1.05], ['pine', 15.5, 22.2, 1.1], ['broad', 13.8, 24.4, 1.0],
    ['broad', 16.2, 25.6, 1.0], ['broad', 13.4, 21.5, 1.05],
    
    ['pine', 14.6, 21.6, 1.1], ['pine', 17.2, 21.4, 1.15], ['pine', 18.3, 21.2, 1.1],
    ['pine', 19.4, 22.6, 1.1], ['blossom', 20.4, 22.4, 1.15],
    
    ['pine', 20.4, 15.4, 1.1], ['pine', 21.3, 14.4, 1.0], ['pine', 22.4, 13.6, 1.0],
    ['pine', 19.2, 14.5, 0.95], ['broad', 23.6, 14.4, 1.1], ['broad', 25.0, 15.2, 1.1],
    ['broad', 22.5, 15.8, 1.15],
    
    ['pine', 21.6, 17.2, 1.05], ['pine', 22.6, 16.4, 1.05], ['broad', 24.4, 17.4, 1.1],
    ['broad', 23.6, 18.4, 1.1], ['broad', 24.6, 19.4, 1.05], ['broad', 23.4, 20.2, 1.15],
    ['broad', 24.3, 21.3, 1.0], ['broad', 22.8, 21.2, 1.1], ['pine', 21.3, 19.4, 1.05],
    
    ['broad', 18.4, 24.6, 1.1], ['broad', 19.6, 25.2, 1.05], ['broad', 20.6, 25.4, 1.0],
    ['blossom', 21.4, 23.8, 1.1], ['broad', 17.9, 26.2, 0.95], ['broad', 21.6, 24.4, 1.0],
    
    ['broad', 16.2, 24.4, 1.1], ['broad', 15.4, 25.6, 1.0], ['broad', 19.3, 23.3, 1.1],
    ['broad', 21.4, 22.3, 1.0],
  ].filter((tr, i) => {
    const lvv = lvAt(tr[1], tr[2]);
    if (state.climate === 'arid' && i % 3 === 0) return false;
    if (lvv < 2) return false;
    if (tr[0] === 'pine') return lvv <= 4;
    return lvv <= 3;
  });
  
  trees.sort((a, b) => (a[1] + a[2]) - (b[1] + b[2]));

  
  const items = [];
  for (const [kind, gx, gy, s] of trees) items.push({ d: gx + gy + 0.3, draw: () => drawTree(gx, gy, s, hour, t, kind) });
  items.push({ d: 17.5 + 23.5 + 1.4, draw: () => drawLibrary(17.5, 23.5, 1.25, hour, t) });
  items.push({ d: 20.8 + 20.8 + 1.35, draw: () => drawHouse(20.8, 20.8, 1.3, hour, t, pal, tint, 0) });
  items.push({ d: 22.0 + 19.4 + 1.12, draw: () => drawHouse(22.0, 19.4, 1.08, hour, t, pal, tint, 1) });
  items.push({ d: 23.05 + 14.75 + 1.6, draw: () => drawWorkshop(23.05, 14.75, 1.0, hour, t, pal, tint) });
  
  items.push({ d: 24.3 + 13.8 + 0.45, draw: () => drawTurbine(24.3, 13.8, 1.05, hour, t, 0.4, 1) });
  items.push({ d: 25.8 + 14.1 + 0.45, draw: () => drawTurbine(25.8, 14.1, 0.94, hour, t, 2.1, -1) });
  items.push({ d: 19.8 + 24.0 + 0.4, draw: () => drawSwing(19.8, 24.0, 1.3, hour, t) });
  items.push({ d: 25.6 + 18.8 + 0.52, draw: () => drawLighthouse(25.6, 18.8, 1.3, hour, t) });
  items.push({ d: 25.9 + 21.2 + 2.6, draw: () => drawPier(25.9, 21.2, 1.3, hour) });
  
  items.push({ d: 27.3 + 14.4 + 0.2, draw: () => drawSurfboard(27.3, 14.4, 1.0, hour, [232, 96, 84], [250, 242, 228]) });
  items.push({ d: 26.5 + 16.35 + 0.15, draw: () => drawTowel(26.5, 16.35, 1.0, hour, [236, 104, 92], [250, 242, 228]) });
  items.push({ d: 27.4 + 15.5 + 0.2, draw: () => drawParasol(27.4, 15.5, 1.0, hour, [232, 96, 84], [250, 242, 228]) });
  items.push({ d: 28.4 + 15.5 + 0.2, draw: () => drawParasol(28.4, 15.5, 0.92, hour, [74, 150, 186], [248, 242, 228]) });
  items.push({ d: 27.9 + 16.7 + 0.15, draw: () => drawBall(27.9, 16.7, 1.0, hour) });
  items.push({ d: 27.15 + 18.55 + 0.12, draw: () => drawBucket(27.15, 18.55, 1.0, hour) });
  items.push({ d: 27.6 + 18.4 + 0.2, draw: () => drawSandcastle(27.6, 18.4, 1.0, hour) });
  
  const avNow = avatarPos(t);
  items.push({ d: avNow.gx + avNow.gy + 0.34, draw: () => drawHer(t, hour) });
  items.sort((a, b) => a.d - b.d);
  for (const it of items) it.draw();
}


function glowSpot(x, y, r, a, col) {
  if (a <= 0.004) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${col},${a.toFixed(3)})`);
  g.addColorStop(0.45, `rgba(${col},${(a * 0.42).toFixed(3)})`);
  g.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function drawWarmHaze(hour, t) {
  const lit = litLevel(hour);
  if (lit <= 0.01) return;
  const breathe = 0.92 + 0.08 * Math.sin(t * 0.0011);
  const drift = Math.sin(t * 0.00023) * 2.2;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  
  const houseMid = (gx, gy, s) => {
    const gz = lvAt(gx, gy), w = 1.05 * s, d = 1.05 * s, h = 0.78 * s;
    const a = iso(gx + w, gy, gz + h * 0.5), b = iso(gx + w, gy + d, gz + h * 0.5);
    return [lerp(a[0], b[0], 0.4), lerp(a[1], b[1], 0.4)];
  };
  const spots = [];
  {
    const p = houseMid(20.8, 20.8, 1.3), base = iso(20.8, 20.8, lvAt(20.8, 20.8));
    spots.push([p[0], p[1], 34, base[0], base[1], 46]);
  }
  {
    const p = houseMid(22.0, 19.4, 1.08), base = iso(22.0, 19.4, lvAt(22.0, 19.4));
    spots.push([p[0], p[1], 30, base[0], base[1], 40]);
  }
  {
    const base = iso(17.5, 23.5, lvAt(17.5, 23.5)), s = 1.25;
    const wp = iso(17.5 + 1.2 * s, 23.5 + 0.55 * s, lvAt(17.5, 23.5) + 0.66 * s);
    spots.push([wp[0], wp[1], 38, base[0], base[1], 50]);
  }
  {
    const base = iso(23.05, 14.75, lvAt(23.05, 14.75));
    const roofP = iso(23.05 + 0.7, 14.75 + 0.55, lvAt(23.05, 14.75) + 1.15);
    spots.push([roofP[0], roofP[1], 40, base[0], base[1], 46]);
  }
  {
    const base = iso(25.6, 18.8, lvAt(25.6, 18.8)), s = 1.3;
    spots.push([base[0], base[1] - 30 * s - 4.5 * s, 70, base[0], base[1], 64]);
  }
  
  for (let i = 0; i < spots.length; i++) {
    const [x, y, r, bx, by, br] = spots[i];
    const wob = Math.sin(t * 0.0007 + i * 1.7) * 1.4;
    glowSpot(x + wob, y, r, 0.24 * lit * breathe, '255,188,114');
    glowSpot(x - wob * 0.6, y + 2, r * 2.15, 0.11 * lit * breathe, '255,164,100');
    
    ctx.save();
    ctx.translate(bx, by); ctx.scale(1, 0.42);
    const pg = ctx.createRadialGradient(0, 0, 0, 0, 0, br);
    pg.addColorStop(0, `rgba(255,176,96,${(0.24 * lit * breathe).toFixed(3)})`);
    pg.addColorStop(1, 'rgba(255,176,96,0)');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, br, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  
  const mists = [
    [W * 0.44, H * 0.63, 96, 0.055],
    [W * 0.57, H * 0.56, 86, 0.05],
    [W * 0.76, H * 0.56, 78, 0.05],
  ];
  for (let i = 0; i < mists.length; i++) {
    const [mx, my, mr, ma] = mists[i];
    const x = mx + Math.sin(t * 0.00013 + i * 2.1) * 18;
    const y = my + Math.cos(t * 0.00017 + i) * 6;
    glowSpot(x + drift * (i % 2 ? -1 : 1), y, mr, ma * lit * breathe, '255,170,104');
  }
  
  const veil = ctx.createLinearGradient(0, HORIZON + 30, 0, H);
  veil.addColorStop(0, 'rgba(255,164,104,0)');
  veil.addColorStop(1, `rgba(255,164,104,${(0.09 * lit).toFixed(3)})`);
  ctx.fillStyle = veil; ctx.fillRect(0, HORIZON + 30, W, H - HORIZON - 30);
  ctx.restore();
}


function drawWeatherFX(hour, t) {
  const cfg = (WEATHER_CFG[state.weather] || WEATHER_CFG.cloudy);
  if (cfg.rain) {
    ctx.strokeStyle = 'rgba(200,224,250,0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of RAIN) {
      const y = (r.y + t * 0.001 * r.sp) % (H + 20) - 10;
      const x = ((r.x - t * 0.0004 * r.sp) % (W + 80) + W + 80) % (W + 80) - 40;
      ctx.moveTo(x, y); ctx.lineTo(x - r.len * 0.32, y + r.len);
    }
    ctx.stroke();
    
    ctx.fillStyle = 'rgba(210,226,244,0.10)';
    ctx.fillRect(0, HORIZON + 40, W, H);
  }
  if (cfg.snowf) {
    ctx.fillStyle = 'rgba(248,252,255,0.86)';
    for (const s of SNOW) {
      const y = (s.y + t * 0.001 * s.sp) % (H + 10) - 5;
      const x = s.x + Math.sin(t * 0.001 + s.ph) * s.amp;
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (cfg.fog) {
    const g = ctx.createLinearGradient(0, HORIZON - 40, 0, H);
    g.addColorStop(0, 'rgba(226,234,240,0)');
    g.addColorStop(0.55, `rgba(226,234,240,${0.42 * cfg.fog})`);
    g.addColorStop(1, `rgba(232,238,242,${0.72 * cfg.fog})`);
    ctx.fillStyle = g; ctx.fillRect(0, HORIZON - 40, W, H - HORIZON + 40);
  }
}


function render(t) {
  const hour = state.hour;
  const sky = skyAt(hour);
  const cfg = (WEATHER_CFG[state.weather] || WEATHER_CFG.cloudy);
  const dk0 = darkness(hour);

  ctx.clearRect(0, 0, W, H);

  
  if (cfg.dim > 0) {
    const nightK = lerp(1, 0.3, dk0);
    const gray = [150, 158, 170];
    for (const k of ['top', 'mid', 'bot']) sky[k] = mix(sky[k], gray, cfg.dim * 0.95 * nightK);
    sky.cloud = mix(sky.cloud, [176, 184, 196], cfg.dim * 1.25 * nightK);
    sky.cloudHi = mix(sky.cloudHi, [204, 210, 220], cfg.dim * 1.1 * nightK);
    sky.sun = mix(sky.sun, [222, 228, 234], cfg.dim * 0.9);
  }

  drawSky(sky, hour, t);
  drawClouds(sky, hour, t);
  drawFarHills(sky);
  drawSea(sky, hour, t);
  drawIsland(hour, t);
  drawLandmarks(hour, t);
  drawWeatherFX(hour, t);

  
  if (dk0 > 0.01) {
    const k = clamp((dk0 - 0.12) / 0.72, 0, 1);
    ctx.fillStyle = `rgba(28, 20, 44, ${(0.09 * k).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
  
  const vig = ctx.createRadialGradient(W / 2, H * 0.52, H * 0.35, W / 2, H * 0.52, H * 0.95);
  vig.addColorStop(0, 'rgba(10,10,24,0)');
  vig.addColorStop(1, 'rgba(10,10,24,0.24)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  drawWarmHaze(hour, t);
}


const WEATHER_NAMES = { clear: '晴', cloudy: '多云', rain: '雨', snow: '雪', wind: '风', fog: '雾' };
const CLIMATE_NAMES = { tropical: '热带', subtropical: '亚热带', temperate: '温带', boreal: '寒带' };
const SEASON_WORD = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
const ZONE_NAME_BY_KEY = Object.fromEntries(ZONES.map((z) => [z.key, z.name]));
const EVENT_SPOTS = {
  mountain: [18.4, 18.4, 0.7],
  study:    [17.0, 24.5, 1.5],
  home:     [21.2, 21.4, 3.4],
  work:     [26.0, 16.4, 1.4],
  play:     [20.7, 23.6, 2.0],
  beach:    [28.7, 16.9, 0.8],
};

let currentClues = [];
let openedClue = null;
let lastWorld = null;
let ephemReady = false;
let initialized = false;

function escText(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function zoneFromState(nowView) {
  if (!nowView) return undefined;
  const texts = [];
  if (nowView.scene && typeof nowView.scene.text === 'string') texts.push(nowView.scene.text);
  if (nowView.activity && typeof nowView.activity.text === 'string') texts.push(nowView.activity.text);
  const flat = texts.join('').replace(/\s+/gu, '');
  if (flat === '') return undefined;
  if (/生活区|家|回来|小屋|屋子/u.test(flat)) return 'home';
  if (/书屋|书房|书桌|书架|图书馆|笔记/u.test(flat)) return 'study';
  if (/工坊|图纸|模型|代码|工具/u.test(flat)) return 'work';
  if (/海边|沙滩|礁|潮|灯塔|浪/u.test(flat)) return 'beach';
  if (/北坡|松林|松果|巡山|山/u.test(flat)) return 'mountain';
  if (/草坡|秋千|风筝|草地|露水/u.test(flat)) return 'play';
  return undefined;
}

function buildDom(host) {
  host.innerHTML =
    '<div class="stage" id="stage">' +
      '<canvas id="scene"></canvas>' +
      '<div class="inset"><div class="daytime" id="clock">--:--</div><div class="meta" id="meta">—</div></div>' +
      '<div id="tags"></div>' +
      '<div id="evMarkers"></div>' +
      '<div class="ev-card" id="evCard" hidden>' +
        '<div class="ev-head"><span class="ev-zone" id="evZone">—</span><button class="ev-x" id="evClose" aria-label="关闭">×</button></div>' +
        '<div class="ev-title" id="evTitle">—</div>' +
        '<div class="ev-text" id="evText">—</div>' +
        '<div class="ev-news" id="evNews" hidden></div>' +
        '<div class="ev-foot" id="evFoot"></div>' +
      '</div>' +
    '</div>' +
    '<div class="almanac" id="almanac"></div>' +
    '<div class="panel events-panel">' +
      '<div class="cap"><span>每日岛景 · 线索</span><b id="dayLabel">今日</b></div>' +
      '<div class="ev-row"><div class="ev-chips" id="evChips"></div><div class="ev-progress" id="evProgress">看过 0 / 6</div></div>' +
    '</div>' +
    '<div class="world-line" id="worldLine">等你这一拍的岛景…</div>';
}

function renderAlmanac(hour) {
  const host = document.getElementById('almanac');
  if (!host) return;
  const ph = moonPhaseInfo();
  let nowText = '';
  if (ephemReady) {
    const ms = moonState(hour);
    const p = sunPhase(hour);
    const sunUp = p > 0 && p < 1;
    nowText = sunUp ? '太阳在天上' : '太阳已落';
    if (ms.up && ms.alpha > 0.01) nowText += sunUp ? (ms.alpha < 0.6 ? ' · 淡月同框' : ' · 日月同框') : ' · 月在天空 · ' + ph.name;
  }
  const city = EPHEM.city || '未设城市';
  const area = EPHEM.district && EPHEM.district !== EPHEM.city ? EPHEM.district : '';
  const place = area === '' ? city : city + ' · ' + area;
  const cond = [state.cond || '', state.temp || ''].join(' ').trim();
  const parts = ['<span><b>' + escText(place) + '</b>' + (cond === '' ? '' : '　<span class="al-cond">' + escText(cond) + '</span>') + '</span>'];
  if (ephemReady) {
    parts.push('<i>·</i><span>日出 ' + fmtHM(EPHEM.sunrise) + '</span>');
    parts.push('<i>·</i><span>日落 ' + fmtHM(EPHEM.sunset) + '</span>');
    if (Number.isFinite(EPHEM.moonrise)) parts.push('<i>·</i><span>月出 ' + fmtHM(EPHEM.moonrise) + '</span>');
    if (Number.isFinite(EPHEM.moonset)) parts.push('<i>·</i><span>月落 ' + fmtHM(EPHEM.moonset) + '</span>');
    parts.push('<i>·</i><span>月相 ' + ph.name + ' ' + ph.pct + '%</span>');
  } else {
    parts.push('<i>·</i><span>天象未接入（未开天气或未设城市）</span>');
  }
  if (nowText !== '') parts.push('<span class="al-now">此刻 · <b>' + nowText + '</b></span>');
  host.innerHTML = parts.join('');
}

function syncUI() {
  if (!initialized) return;
  const clockEl = document.getElementById('clock');
  if (clockEl) clockEl.textContent = fmtHM(state.hour);
  const metaEl = document.getElementById('meta');
  if (metaEl) {
    metaEl.textContent = [SEASON_WORD[state.season] || '', WEATHER_NAMES[state.kind] || '', CLIMATE_NAMES[state.climate] || ''].filter((s) => s !== '').join(' · ');
  }
  renderAlmanac(state.hour);
}

function hideClueCard() {
  openedClue = null;
  const card = document.getElementById('evCard');
  if (card) card.hidden = true;
}

function openClue(id) {
  const clue = currentClues.find((c) => c.id === id);
  if (!clue) return;
  openedClue = id;
  document.getElementById('evZone').textContent = (ZONE_NAME_BY_KEY[clue.zone] || '') + ' · ' + (clue.label || '');
  document.getElementById('evTitle').textContent = clue.title || '';
  document.getElementById('evText').textContent = clue.kind === 'fallback' ? (clue.text + '（兜底日常）') : (clue.text || '');
  const newsEl = document.getElementById('evNews');
  if (clue.news && clue.news.title) {
    newsEl.hidden = false;
    newsEl.textContent = '线索新闻：' + clue.news.title + ' —— ' + (clue.news.source || '');
  } else {
    newsEl.hidden = true;
    newsEl.textContent = '';
  }
  const foot = document.getElementById('evFoot');
  foot.textContent = clue.explored ? '已走过 · 记入今天的足迹' : '只是线索，不是安排 · 想去看就在下一拍写 world.go';
  foot.className = 'ev-foot' + (clue.explored ? '' : ' hint');
  document.getElementById('evCard').hidden = false;
}

function renderMarkers() {
  const host = document.getElementById('evMarkers');
  if (!host) return;
  host.innerHTML = '';
  const byZone = new Map();
  for (const clue of currentClues) {
    const list = byZone.get(clue.zone) || [];
    list.push(clue);
    byZone.set(clue.zone, list);
  }
  for (const [zone, list] of byZone) {
    const spot = EVENT_SPOTS[zone];
    if (!spot) continue;
    const lead = list.find((c) => !c.explored) || list[0];
    const allSeen = list.every((c) => c.explored);
    const p = iso(spot[0], spot[1], lvAt(Math.floor(spot[0]), Math.floor(spot[1])) + (spot[2] || 0));
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ev-marker' + (allSeen ? ' done' : '');
    b.style.left = (p[0] / W * 100) + '%';
    b.style.top = (p[1] / H * 100) + '%';
    b.title = (ZONE_NAME_BY_KEY[zone] || '') + ' · ' + (list.length > 1 ? list.length + ' 条线索' : (lead.label || ''));
    b.innerHTML = '<span class="ico">' + escText(lead.icon || '·') + '</span><i class="tick">✓</i>'
      + (list.length > 1 ? '<em class="cnt">' + list.length + '</em>' : '');
    b.addEventListener('click', (e) => { e.stopPropagation(); openClue(lead.id); });
    host.appendChild(b);
  }
}

function renderClues() {
  renderMarkers();
  const chips = document.getElementById('evChips');
  if (!chips) return;
  chips.innerHTML = '';
  const order = ZONES.map((z) => z.key);
  const sorted = currentClues.slice().sort((a, b) => order.indexOf(a.zone) - order.indexOf(b.zone));
  for (const clue of sorted) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ev-chip' + (clue.explored ? ' done' : '');
    const ico = document.createElement('span'); ico.className = 'ico'; ico.textContent = clue.icon || '·';
    const zn = document.createElement('span'); zn.className = 'zn'; zn.textContent = ZONE_NAME_BY_KEY[clue.zone] || clue.zone;
    const sep = document.createElement('span'); sep.className = 'sep'; sep.textContent = '·';
    const lb = document.createElement('span'); lb.textContent = clue.label || clue.title || '';
    const tick = document.createElement('i'); tick.className = 'tick'; tick.textContent = '✓';
    b.append(ico, zn, sep, lb, tick);
    b.addEventListener('click', (e) => { e.stopPropagation(); openClue(clue.id); });
    chips.appendChild(b);
  }
  const seen = currentClues.filter((c) => c.explored).length;
  document.getElementById('evProgress').textContent = '看过 ' + seen + ' / ' + currentClues.length;
  document.getElementById('dayLabel').textContent = lastWorld && lastWorld.source === 'model' ? '今日 · 模型写成' : '今日 · 兜底日常';
  if (openedClue !== null && currentClues.some((c) => c.id === openedClue)) openClue(openedClue);
  else hideClueCard();
}

function worldLineText() {
  const w = lastWorld;
  if (!w) return '等你这一拍的岛景…';
  const parts = [];
  if (w.zone) parts.push('在' + (ZONE_NAME_BY_KEY[w.zone] || '岛上'));
  if (w.taste && Array.isArray(w.taste.zones) && w.taste.zones.length > 0) {
    parts.push('常去：' + w.taste.zones.map((z) => z.name).join('、'));
  }
  if (w.taste && Array.isArray(w.taste.actions) && w.taste.actions.length > 0) {
    parts.push('爱做：' + w.taste.actions.slice(0, 3).join('、'));
  }
  if (Array.isArray(w.taste.idle) && w.taste.idle.length > 0) {
    parts.push('很久没去：' + w.taste.idle.map((z) => (z.days === null ? z.name + '（没去过）' : z.name + '（' + z.days + ' 天）')).join('、'));
  }
  if (Array.isArray(w.walked) && w.walked.length > 0) parts.push('今天走过：' + w.walked.join(' → '));
  if (w.source !== 'model') {
    parts.push(w.lastError ? '岛景未写成（' + w.lastError + '）· 显示兜底' : '今日岛景还没写成 · 显示兜底');
  }
  return parts.join('　·　');
}

function applyEnv(env, weatherStatus) {
  if (env) {
    if (env.season) state.season = env.season;
    if (env.climate) state.climate = env.climate;
    if (env.weather) {
      state.kind = env.weather.kind;
      state.weather = WORLD_DRAW[env.weather.kind] || 'cloudy';
      state.cond = env.weather.cond || WEATHER_NAMES[state.kind] || '';
      state.temp = env.weather.temp || '';
    } else {
      state.kind = 'cloudy';
      state.weather = 'cloudy';
      state.cond = '';
      state.temp = '';
    }
    const e = env.ephem;
    if (e) {
      ephemReady = true;
      EPHEM.sunrise = e.sunrise;
      EPHEM.sunset = e.sunset;
      EPHEM.moonrise = e.moonrise === null || e.moonrise === undefined ? NaN : e.moonrise;
      EPHEM.moonset = e.moonset === null || e.moonset === undefined ? NaN : e.moonset;
      EPHEM.moonPhase = e.moonPhase;
      EPHEM.moonIllum = e.moonIllum;
    } else {
      ephemReady = false;
      EPHEM.moonrise = NaN;
      EPHEM.moonset = NaN;
    }
  } else {
    ephemReady = false;
  }
  if (weatherStatus) {
    EPHEM.city = weatherStatus.enabled && weatherStatus.city ? String(weatherStatus.city).trim() : '';
    EPHEM.district = EPHEM.city !== '' && typeof weatherStatus.district === 'string' ? weatherStatus.district.trim() : '';
    if (state.cond === '' && typeof weatherStatus.text === 'string' && weatherStatus.text.trim() !== '') {
      const text = weatherStatus.text.trim();
      const label = EPHEM.district && EPHEM.district !== EPHEM.city ? EPHEM.city + ' · ' + EPHEM.district : EPHEM.city;
      state.cond = label !== '' && text.indexOf(label) === 0 ? text.slice(label.length).trim() : text;
    }
  }
}

function layoutTags() {
  if (!initialized) return;
  const host = document.getElementById('tags');
  if (!host) return;
  host.innerHTML = '';
  for (const z of ZONES) {
    const lv = lvAt(Math.floor(z.gx), Math.floor(z.gy));
    const p = iso(z.gx, z.gy, lv + (z.dz || 0));
    const d = document.createElement('div');
    const here = z.key === hereZone;
    d.className = 'zone-tag' + (here ? ' here' : '');
    d.style.left = (p[0] / W * 100) + '%';
    d.style.top = (p[1] / H * 100) + '%';
    d.textContent = z.name;
    if (here) {
      const em = document.createElement('em');
      em.textContent = '她在此';
      d.appendChild(em);
    }
    d.title = '点击查看这处的线索';
    d.addEventListener('click', (e) => {
      e.stopPropagation();
      const clue = currentClues.find((c) => c.zone === z.key && !c.explored)
        || currentClues.find((c) => c.zone === z.key);
      if (clue) openClue(clue.id);
    });
    host.appendChild(d);
  }
}

function initWorld() {
  if (initialized) return;
  const host = document.getElementById('worldScene');
  if (!host || typeof document.createElement !== 'function') return;
  buildDom(host);
  canvas = document.getElementById('scene');
  if (!canvas) return;
  ctx = canvas.getContext('2d');
  if (!ctx) return;
  fitCanvas();
  if (typeof ResizeObserver === 'function') {
    resizeObs = new ResizeObserver(() => fitCanvas());
    resizeObs.observe(canvas.parentElement || canvas);
  }
  window.addEventListener('resize', fitCanvas);
  watchDpr();
  document.getElementById('evClose').addEventListener('click', hideClueCard);
  const stage = document.getElementById('stage');
  if (stage) stage.addEventListener('click', hideClueCard);
  initialized = true;
  layoutTags();
  syncUI();
  requestAnimationFrame(loop);
}

function update(world, weatherStatus, nowView) {
  initWorld();
  if (!initialized) return;
  lastWorld = world || null;
  if (world && typeof world.nowMs === 'number' && Number.isFinite(world.nowMs)) {
    state.skewMs = world.nowMs - Date.now();
  }
  if (world && world.env) applyEnv(world.env, weatherStatus);
  else applyEnv(null, weatherStatus);
  const zone = (world && world.zone) || zoneFromState(nowView) || 'home';
  avatarSetZone(zone, true);
  currentClues = world && Array.isArray(world.clues) ? world.clues : [];
  renderClues();
  layoutTags();
  syncUI();
  const line = document.getElementById('worldLine');
  if (line) line.textContent = worldLineText();
}

let lastUi = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (!initialized || typeof document === 'undefined' || document.hidden) return;
  const host = document.getElementById('worldScene');
  if (!host || host.offsetParent === null) return;
  const real = new Date(Date.now() + state.skewMs);
  state.hour = real.getHours() + real.getMinutes() / 60 + real.getSeconds() / 3600 + real.getMilliseconds() / 3600000;
  if (fitW === 0) fitCanvas();
  render(now);
  if (now - lastUi > 30000) {
    lastUi = now;
    syncUI();
  }
}

window.AtlasWorld = {
  update,
  openClue,
  getClues() { return currentClues.slice(); },
  getHere() { return hereZone; },
};

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initWorld);
  else initWorld();
}

})();
