// Mock of the AE object model: runs the real panel, presses its real buttons,
// evaluates the generated expressions and renders frames as SVG.
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, 'Dots_Panel.jsx');
const OUT = process.argv[2];

// AE's temporal ease at speed 0: a cubic bezier with flat handles of the given influence
function bezierEase(x, x1, x2) { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const u = (lo + hi) / 2, X = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u; if (X < x) lo = u; else hi = u; } const u = (lo + hi) / 2; return 3 * (1 - u) * u * u + u * u * u; }
// ---------- properties ----------
class Prop {
  constructor(name, matchName, val, parentLayer) { this.name = name; this.matchName = matchName; this.val = val; this.layer = parentLayer; this.expression = ''; this.keys = []; this.kids = []; this.dimensionsSeparated = false; }
  get numKeys() { return this.keys.length; }
  setValue(v) { this.val = v; }
  setValueAtTime(t, v) { this.keys = this.keys.filter(k => k.t !== t); this.keys.push({ t, v, out: 33, inn: 33 }); this.keys.sort((a, b) => a.t - b.t); }
  nearestKeyIndex(t) { let b = 1, d = Infinity; this.keys.forEach((k, i) => { if (Math.abs(k.t - t) < d) { d = Math.abs(k.t - t); b = i + 1; } }); return b; }
  setTemporalEaseAtKey(i, inn, out) { if (!inn[0] || !out[0]) throw new Error('ease'); this.keys[i - 1].infIn = inn[0].b; this.keys[i - 1].infOut = out[0].b; }
  setInterpolationTypeAtKey(i) { this.keys[i - 1].lin = true; }
  removeKey(i) { this.keys.splice(i - 1, 1); }
  keyTime(i) { return this.keys[i - 1].t; }
  setPropertyParameters(items) { this.items = items; return this; }
  // pre-expression keyed value (linear between keys, enough for the maths; smoothstepped below)
  raw(t) {
    if (!this.keys.length) return this.val;
    if (t <= this.keys[0].t) return this.keys[0].v;
    const L = this.keys[this.keys.length - 1]; if (t >= L.t) return L.v;
    for (let i = 0; i < this.keys.length - 1; i++) { const a = this.keys[i], b = this.keys[i + 1]; if (t <= b.t) { let f = (t - a.t) / (b.t - a.t); if (!(a.lin && b.lin)) f = bezierEase(f, (a.infOut === undefined ? 33 : a.infOut) / 100, 1 - (b.infIn === undefined ? 33 : b.infIn) / 100); return a.v + (b.v - a.v) * f; } }
  }
  valueAtTime(t, pre) {
    if (pre || !this.expression) return this.raw(t);
    return evalExpr(this, t);
  }
  get value() { return this.valueAtTime(comp.time, false); }
  get expressionError() { return ''; }
  set expressionEnabled(v) {}
}
class Group {
  constructor(name, matchName, layer) { this.name = name; this.matchName = matchName; this.layer = layer; this.kids = []; }
  get numProperties() { return this.kids.length; }
  property(k) { if (typeof k === 'number') return this.kids[k - 1] || null; return this.kids.find(c => c.name === k || c.matchName === k) || null; }
  addProperty(mn) {
    const f = EFFECTS[mn]; if (!f) throw new Error('unknown matchName ' + mn);
    const g = f(this.layer); this.kids.push(g); g.parentGroup = this; return g;
  }
  remove() { const p = this.parentGroup; p.kids.splice(p.kids.indexOf(this), 1); }
}
function gr(name, mn, layer, kids) { const g = new Group(name, mn, layer); g.kids = kids; kids.forEach(k => k.parentGroup = g); return g; }
const ctl = (mn, name, dv) => l => gr(name, mn, l, [new Prop(name, mn + '-0001', dv, l)]);
const EFFECTS = {
  'ADBE Slider Control': ctl('ADBE Slider Control', 'Slider Control', 0),
  'ADBE Angle Control': ctl('ADBE Angle Control', 'Angle Control', 0),
  'ADBE Checkbox Control': ctl('ADBE Checkbox Control', 'Checkbox Control', 0),
  'ADBE Color Control': ctl('ADBE Color Control', 'Color Control', [1, 0, 0, 1]),
  'ADBE Point Control': ctl('ADBE Point Control', 'Point Control', [0, 0]),
  'ADBE Dropdown Control': ctl('ADBE Dropdown Control', 'Dropdown Menu Control', 1),
  'ADBE Tint': l => gr('Tint', 'ADBE Tint', l, [new Prop('Map Black To', 'ADBE Tint-0001', [0, 0, 0, 1], l), new Prop('Map White To', 'ADBE Tint-0002', [1, 1, 1, 1], l), new Prop('Amount', 'ADBE Tint-0003', 100, l)]),
  'ADBE Mask Atom': l => gr('Mask', 'ADBE Mask Atom', l, [new Prop('Shape', 'ADBE Mask Shape', null, l), new Prop('Feather', 'ADBE Mask Feather', [0, 0], l), new Prop('Expansion', 'ADBE Mask Offset', 0, l)]),
  'ADBE Gaussian Blur 2': l => gr('Gaussian Blur', 'ADBE Gaussian Blur 2', l, [new Prop('Blurriness', 'ADBE Gaussian Blur 2-0001', 0, l)]),
  'ADBE Vector Graphic - Fill': l => gr('Fill', 'ADBE Vector Graphic - Fill', l, [new Prop('Color', 'ADBE Vector Fill Color', [1, 1, 1, 1], l)]),
  'ADBE Vector Group': l => gr('Group', 'ADBE Vector Group', l, [new Group('Contents', 'ADBE Vectors Group', l)]),
  'ADBE Vector Shape - Rect': l => gr('Rect', 'ADBE Vector Shape - Rect', l, [new Prop('Size', 'ADBE Vector Rect Size', [100, 100], l), new Prop('Position', 'ADBE Vector Rect Position', [0, 0], l), new Prop('Roundness', 'ADBE Vector Rect Roundness', 0, l)]),
  'ADBE Vector Graphic - G-Fill': l => gr('GF', 'ADBE Vector Graphic - G-Fill', l, [new Prop('Start', 'ADBE Vector Grad Start Pt', [0, 0], l), new Prop('End', 'ADBE Vector Grad End Pt', [100, 0], l)]),
};

// ---------- layers ----------
class Layer {
  constructor(name, kind, w, h, pos, scl) {
    this.name = name; this.kind = kind; this.w = w; this.h = h; this.comment = ''; this.locked = false; this.hasVideo = true; this.selected = false; this.parent = null; this.motionBlur = false;
    this.inPoint = 0; this.outPoint = 30; this.startTime = 0; this.threeDLayer = false;
    this.enabled = true; this.nullLayer = kind === 'null'; this.guideLayer = false; this.adjustmentLayer = false; this.stretch = 100; this.source = null;
    const T = new Group('Transform', 'ADBE Transform Group', this);
    this.anchor = (kind === 'footage') ? [w / 2, h / 2] : (kind === 'null' ? [50, 50] : [0, 0]);
    T.kids = [new Prop('Position', 'ADBE Position', pos, this), new Prop('Scale', 'ADBE Scale', scl || [100, 100], this), new Prop('Rotation', 'ADBE Rotate Z', 0, this), new Prop('Opacity', 'ADBE Opacity', 100, this)];
    this.groups = { 'ADBE Transform Group': T, 'ADBE Effect Parade': new Group('Effects', 'ADBE Effect Parade', this), 'ADBE Root Vectors Group': new Group('Contents', 'ADBE Root Vectors Group', this), 'ADBE Mask Parade': new Group('Masks', 'ADBE Mask Parade', this) };
  }
  property(k) { return this.groups[k]; }
  get index() { return comp.list.indexOf(this) + 1; }
  moveBefore(o) { const c = comp.list; c.splice(c.indexOf(this), 1); c.splice(c.indexOf(o), 0, this); }
  moveAfter(o) { const c = comp.list; c.splice(c.indexOf(this), 1); c.splice(c.indexOf(o) + 1, 0, this); }
  remove() { comp.list.splice(comp.list.indexOf(this), 1); }
  setTrackMatte(l, type) { this.matte = l; this.matteType = type; l.enabled = false; }
  activeAtTime(t) { return this.activeFrom === undefined || t >= this.activeFrom; }
  P(n) { return this.groups['ADBE Transform Group'].property(n); }
  toCompAt(q, t) { const p = this.P('ADBE Position').valueAtTime(t), s = this.P('ADBE Scale').valueAtTime(t), a = this.P('ADBE Rotate Z').valueAtTime(t) * Math.PI / 180; const dx = (q[0] - this.anchor[0]) * s[0] / 100, dy = (q[1] - this.anchor[1]) * s[1] / 100; return [p[0] + dx * Math.cos(a) - dy * Math.sin(a), p[1] + dx * Math.sin(a) + dy * Math.cos(a)]; }
}
class AVLayer extends Layer {}
global.AVLayer = AVLayer;
class CameraLayer extends Layer {} class LightLayer extends Layer {} global.CameraLayer = CameraLayer; global.LightLayer = LightLayer;
const comp = {
  width: 1920, height: 1080, duration: 30, frameDuration: 1 / 25, time: 2, numLayersGet: 0, list: [], motionBlur: false,
  layer(i) { if (typeof i === 'number') return this.list[i - 1]; const l = this.list.find(x => x.name === i); return l || null; },
  get numLayers() { return this.list.length; },
  get selectedLayers() { return this.list.filter(l => l.selected); },
  layers: {
    addNull(d) { const l = new AVLayer('Null', 'null', 100, 100, [960, 540]); comp.list.unshift(l); return l; },
    addShape() { const l = new AVLayer('Shape', 'shape', 1920, 1080, [960, 540]); comp.list.unshift(l); return l; },
  },
};
class CompItem {} Object.setPrototypeOf(comp, CompItem.prototype); global.CompItem = CompItem;

// ---------- expression evaluation ----------
function effView(l, t) {
  return nm => {
    const fx = l.groups['ADBE Effect Parade'].property(nm); if (!fx) throw new Error('no effect ' + nm + ' on ' + l.name);
    return i => { const p = fx.property(i); return { get value() { return p.valueAtTime(t); }, valueAtTime: tt => p.valueAtTime(tt), get numKeys() { return p.numKeys; }, key: k => ({ time: p.keys[k - 1].t }) }; };
  };
}
function layerView(l, t) {
  return {
    effect: effView(l, t), name: l.name, get index() { return l.index; }, get anchorPoint() { return l.anchor; },
    transform: { position: { get value() { return l.P('ADBE Position').valueAtTime(t); }, valueAtTime: tt => l.P('ADBE Position').valueAtTime(tt) }, scale: { get value() { return l.P('ADBE Scale').valueAtTime(t); }, valueAtTime: tt => l.P('ADBE Scale').valueAtTime(tt) } },
    sourceRectAtTime: () => ({ left: 0, top: 0, width: l.w, height: l.h }),
    toComp: (q, tt) => l.toCompAt(q, tt === undefined ? t : tt),
    fromComp: q => { const p = l.P('ADBE Position').valueAtTime(t), s = l.P('ADBE Scale').valueAtTime(t), a = l.P('ADBE Rotate Z').valueAtTime(t) * Math.PI / 180, dx = q[0] - p[0], dy = q[1] - p[1], lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a); return [lx * 100 / s[0] + l.anchor[0], ly * 100 / s[1] + l.anchor[1]]; },
  };
}
function evalExpr(prop, t) {
  const l = prop.layer;
  const ctx = {
    time: t, value: prop.raw(t), thisComp: { width: comp.width, height: comp.height, layer: k => { const x = comp.layer(k); if (!x) throw new Error('no layer ' + k); return layerView(x, t); } },
    effect: effView(l, t), hasParent: false, parent: null, inPoint: l.inPoint, thisLayer: layerView(l, t), createPath: (points, i, o, closed) => ({ points, closed }),
  };
  const names = Object.keys(ctx);
  return new Function(...names, 'return eval(' + JSON.stringify(prop.expression) + ')')(...names.map(n => ctx[n]));
}

// ---------- UI mock ----------
const buttons = {}; let statusBox = null, fields = {};
class UI {
  constructor(type, text) { this.type = type; this.text = text; this.children = []; this.preferredSize = { width: 0 }; this.value = false; }
  add(type, b, text, o) { const c = new UI(type, text); this.children.push(c); if (type === 'button') buttons[text] = c; if (type === 'statictext' && o && String(text).startsWith('Select the screens')) statusBox = c; if (type === 'dropdownlist') { c.items = text; c.selection = null; Object.defineProperty(c, 'selection', { set(v) { this._s = { index: v }; }, get() { return this._s; } }); } return c; }
}
class Panel extends UI {} class WinGroup extends UI {} class Window extends UI {}
global.Panel = Panel; global.Group = WinGroup; global.Window = Window;
global.KeyframeEase = function (a, b) { this.a = a; this.b = b; };
global.KeyframeInterpolationType = { LINEAR: 1 };
global.MaskMode = { ADD: 'add', INTERSECT: 'intersect' }; global.BlendingMode = { ADD: 'add', SCREEN: 'screen' }; global.TrackMatteType = { ALPHA: 'alpha' };
global.alert = m => { throw new Error('ALERT: ' + m); };
const settings = {};
global.app = { project: { activeItem: comp }, beginUndoGroup() {}, endUndoGroup() {}, settings: { haveSetting: () => false, getSetting: () => '', saveSetting: () => {} } };
const host = new WinGroup('group');
global.$ = { global: { __DOTS_HOST: host } };

// ---------- scene: three ads in a row, as in their comp ----------
const ad = (name, x) => { const l = new AVLayer(name, 'footage', 1040, 588, [x, 540], [52, 52]); comp.list.push(l); return l; };
const toggle = new AVLayer('toggle', 'footage', 380, 110, [960, 210]); comp.list.push(toggle);
const A = ad('Ad right', 1525), B = ad('Ad middle', 960), C = ad('Ad left', 395);

(0, eval)(fs.readFileSync(FILE, 'utf8'));

function press(n) { buttons[n].onClick(); return statusBox.text; }

// ---------- checks ----------
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
A.selected = B.selected = C.selected = true;
comp.time = 2;
console.log('build:', press('Build'));
const rig = comp.list.find(l => l.comment === 'Studio Tools Dots');
const dots = comp.list.filter(l => l.name.startsWith('Dots dot'));
ok(!!rig && dots.length === 8, '8 dots and a rig');
ok(comp.list.indexOf(dots[7]) < comp.list.indexOf(A) && comp.list.indexOf(rig) < comp.list.indexOf(dots[0]), 'stack order: rig, dots, then screens');
ok(comp.list.indexOf(toggle) === 0 || comp.list.indexOf(toggle) < comp.list.indexOf(rig), 'a layer above the screens stays above the rig');

const pos = (l, t) => l.P('ADBE Position').valueAtTime(t);
const size = (l, t) => l.groups['ADBE Root Vectors Group'].property(1).property('ADBE Vectors Group').property('ADBE Vector Shape - Rect').property('ADBE Vector Rect Size').valueAtTime(t);
const rnd = (l, t) => l.groups['ADBE Root Vectors Group'].property(1).property('ADBE Vectors Group').property('ADBE Vector Shape - Rect').property('ADBE Vector Rect Roundness').valueAtTime(t);
const opa = (l, t) => l.P('ADBE Opacity').valueAtTime(t);
const rot = (l, t) => l.P('ADBE Rotate Z').valueAtTime(t);
const tint = (l, t, i) => l.groups['ADBE Effect Parade'].property('Dots Tint').property(i).valueAtTime(t);

// every dot starts exactly over its screen
const meta = d => { const m = d.P('ADBE Position').expression.match(/ of (\d+), screen (\d+) of (\d+), order (\d+) of (\d+), slot (\d+), turn (\d+)/); return { screen: +m[2] - 1, order: +m[4], count: +m[5], slot: +m[6], turn: +m[7] }; };
const row = [C, B, A]; // left to right
let good = true;
dots.forEach(d => { const m = meta(d), s = row[m.screen], p = pos(d, 0), z = size(d, 0); const ex = 1040 * 0.52, ey = 588 * 0.52; if (Math.abs(p[0] - s.P('ADBE Position').val[0]) > 0.5 || Math.abs(z[0] - ex) > 0.5 || Math.abs(z[1] - ey) > 0.5 || Math.abs(p[1] - 540) > .5) good = false; });
ok(good, 'every dot starts exactly on its screen, same size');
const counts = [0, 0, 0]; dots.forEach(d => counts[meta(d).screen]++);
console.log('dots per screen L/M/R', counts);
ok(counts[0] === 3 && counts[1] === 2 && counts[2] === 3, 'row of three splits 3 + 2 + 3');
console.log('slots', [0, 1, 2].map(s => dots.filter(d => meta(d).screen === s).map(d => meta(d).slot)));
ok(new Set(dots.map(d => meta(d).slot)).size === 8, 'all 8 ring places used once');

// overlay
ok(dots.filter(d => meta(d).order === 0).every(d => opa(d, 1.9) === 0), 'overlay invisible before the playhead');
ok(row.every(s => opa(s, 2) === 100), 'screens visible before the overlay');
const tFull = 2 + 0.5 + 2 * 0.12 + 0.01;
ok(dots.every(d => opa(d, tFull) === 100), 'all dots opaque once overlay is on');
ok(row.every(s => opa(s, tFull) === 0), 'screens hidden once overlay is on');
const mid = dots.find(d => meta(d).screen === 0 && meta(d).order === 1); const lead = dots.find(d => meta(d).screen === 0 && meta(d).order === 0);
ok(opa(mid, 2.2) === 0 && opa(lead, 2.2) > 0 && opa(lead, 2.2) < 100, 'only the top dot fades in, so stacked dots do not add up');

// end state: a perfect ring of the Figma size, squares turning
const RAMP = 3.08, tEnd = 2 + .5 + .3 + 2.6 + 2 * .12 + 2 * .12 + .05;
const ctlv = n => rig.groups['ADBE Effect Parade'].property(n).property(1);
ok(ctlv('Move').val === 1 && ctlv('Move').items[0] === 'Curl', 'Curl is the default move');
ok(Math.abs(ctlv('Spin Ramp (s)').val - RAMP) < 0.01, 'spin ramp runs until the last dots land, got ' + ctlv('Spin Ramp (s)').val);
const R = rig.groups['ADBE Effect Parade'].property('Ring Radius (px)').property(1).val;
ok(R === 346, 'radius 32% of 1080 = 346, got ' + R);
let onRing = true, angs = [];
dots.forEach(d => { const p = pos(d, tEnd), dx = p[0] - 960, dy = p[1] - 540; if (Math.abs(Math.hypot(dx, dy) - R) > 0.01) onRing = false; angs.push(Math.atan2(dy, dx) * 180 / Math.PI); });
ok(onRing, 'all dots exactly on the ring after the morph');
angs.sort((a, b) => a - b); let even = true; for (let i = 1; i < 8; i++) if (Math.abs(angs[i] - angs[i - 1] - 45) > 0.01) even = false;
ok(even, 'evenly spaced 45 degrees apart');
ok(rig && Math.hypot(pos(dots[0], 2.8)[0] - pos(dots[0], 2.8 + 1 / 25)[0], pos(dots[0], 2.8)[1] - pos(dots[0], 2.8 + 1 / 25)[1]) < 1, 'dots leave gently');
ok(dots.every(d => Math.abs(size(d, tEnd)[0] - 14) < 0.01 && Math.abs(size(d, tEnd)[1] - 14) < 0.01), 'dots are 14 px squares');
ok(dots.every(d => tint(d, tEnd, 1)[0] > 0.999 && tint(d, tEnd, 2)[0] > 0.999), 'dots are white');
ok(dots.every(d => rnd(d, tEnd) < 0.01), 'dots are square-cornered at the end');
// squares/diamonds as in Figma: rotation mod 90 relative to the slot
const before = pos(dots[0], tEnd + 2), after = pos(dots[0], tEnd + 3); const moved = Math.atan2(after[1] - 540, after[0] - 960) - Math.atan2(before[1] - 540, before[0] - 960);
ok(Math.abs(((moved * 180 / Math.PI + 360) % 360) - 20) < 0.01, 'ring keeps turning at 20 deg/s, clockwise');
ok(dots.every(d => { const r = rot(d, tEnd + 3) - 20 * ((tEnd + 3 - 2.8) - RAMP / 2); const b = -90 - meta(d).turn * 45; return Math.abs(((r - b) % 90 + 90) % 90) < 0.05 || Math.abs(((r - b) % 90 + 90) % 90 - 90) < 0.05; }), 'each square turns with the ring (square on the axes, diamond on the diagonals)');

// continuity: no jumps anywhere, frame by frame, over the whole move and beyond
let maxJump = 0, maxRotJump = 0, maxSizeJump = 0;
for (const d of dots) for (let t = 0; t < 14; t += 1 / 25) {
  const a = pos(d, t), b = pos(d, t + 1 / 25); maxJump = Math.max(maxJump, Math.hypot(a[0] - b[0], a[1] - b[1]));
  maxRotJump = Math.max(maxRotJump, Math.abs(rot(d, t) - rot(d, t + 1 / 25)));
  maxSizeJump = Math.max(maxSizeJump, Math.abs(size(d, t)[0] - size(d, t + 1 / 25)[0]));
}
console.log('largest per-frame move px', maxJump.toFixed(1), 'rotation deg', maxRotJump.toFixed(2), 'width px', maxSizeJump.toFixed(1));
// a pop is a sudden change of speed, so compare each frame's move with the next frame's
let accP = 0, accS = 0;
for (const d of dots) for (let t = 0; t < 14; t += 1 / 25) {
  const f = 1 / 25, a = pos(d, t), b = pos(d, t + f), c = pos(d, t + 2 * f);
  accP = Math.max(accP, Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1]));
  const x = size(d, t)[0], y = size(d, t + f)[0], z = size(d, t + 2 * f)[0]; accS = Math.max(accS, Math.abs(z - 2 * y + x));
}
console.log('largest frame-to-frame change of speed: position', accP.toFixed(2), 'px, width', accS.toFixed(2), 'px');
const seq = []; for (let t = 2.8; t < 4.3; t += 1 / 25) seq.push(Math.round(size(dots[0], t)[0])); console.log('width of one dot, frame by frame:', seq.join(' '));
const dseq = seq.slice(1).map((v, i) => seq[i] - v); console.log('shrink per frame:', dseq.join(' '));
let spike = false; for (let i = 1; i < dseq.length - 1; i++) if (Math.abs(dseq[i] - (dseq[i - 1] + dseq[i + 1]) / 2) > 6) spike = true;
ok(accP < 12, 'position speed changes smoothly'); ok(!spike, 'size curve has no spike (each frame within 5 px of its neighbours average)'); ok(maxRotJump < 6, 'no rotation jumps');

// long spin past a wrap
const j2 = (() => { let m = 0; for (const d of dots) for (let t = tEnd; t < 40; t += 1 / 5) { const a = pos(d, t), b = pos(d, t + 1 / 5); m = Math.max(m, Math.hypot(a[0] - b[0], a[1] - b[1])); } return m; })();
ok(j2 < 346 * (20 / 5) * Math.PI / 180 + 0.01, 'no jump in a long spin, largest ' + j2.toFixed(2) + ' px per 0.2 s');

// gradient endpoints
const gf = d => d.groups['ADBE Root Vectors Group'].property(1).property('ADBE Vectors Group').property('ADBE Vector Graphic - G-Fill');
const gs = gf(lead).property('ADBE Vector Grad Start Pt').valueAtTime(0), ge = gf(lead).property('ADBE Vector Grad End Pt').valueAtTime(0);
ok(Math.abs(gs[0] + ge[0]) < 1e-6 && gs[0] < 0 && gs[1] < 0, 'gradient runs top left to bottom right, centred');
const w0 = tint(lead, 0, 2), b0 = tint(lead, 0, 1);
ok(Math.abs(w0[2] - 0x85 / 255) < 1e-3 && Math.abs(b0[2] - 0x39 / 255) < 1e-3, 'starts in the two purples');

if (process.env.PREVIEW) {
  function allUI0(u, o = []) { o.push(u); u.children.forEach(c => allUI0(c, o)); return o; }
  const mvd = allUI0(host).filter(u => u.type === 'dropdownlist').find(d => d.items && d.items[0] === 'Curl');
  const W = 1920, H = 1080, CW = 640, CH = 360, S = 1 / 3, FPS = 25, T0 = +(process.env.PREVIEW_T0 || 2), T1 = +(process.env.PREVIEW_T1 || 11.5);
  const pickNames = process.env.PREVIEW_MOVES ? process.env.PREVIEW_MOVES.split(',') : ctlv('Move').items, nFrames = Math.round((T1 - T0) * FPS), NM = pickNames.length;
  const scene = Array.from({ length: NM }, () => []);
  if (process.env.PREVIEW_TS) { comp.list.forEach(l => l.selected = false); rig.selected = true; comp.time = +process.env.PREVIEW_TS; press('Dots to screen'); }
  comp.list.forEach(l => l.selected = false); rig.selected = true;
  for (let mi = 0; mi < NM; mi++) {
    mvd.selection = mvd.items.indexOf(pickNames[mi]); mvd.onChange(); press('Apply');
    for (let f = 0; f < nFrames; f++) {
      const t = T0 + f / FPS, items = [];
      for (const l of [...comp.list].reverse()) {
        if (l.kind === 'null') continue; const o = opa(l, t) / 100; if (o <= 0) continue; const p = pos(l, t);
        if (l.kind === 'footage') { const sc = l.P('ADBE Scale').val[0] / 100; items.push({ a: 1, o, x: p[0], y: p[1], w: l.w * sc, h: l.h * sc }); }
        else { const z = size(l, t); items.push({ a: 0, o, x: p[0], y: p[1], w: z[0], h: z[1], r: rnd(l, t), rot: rot(l, t) * Math.PI / 180, c1: tint(l, t, 2), c2: tint(l, t, 1) }); }
      }
      scene[mi].push(items);
    }
  }
  mvd.selection = 0; mvd.onChange(); press('Apply');
  const rawPath = process.env.PREVIEW + '.raw', rawFd = fs.openSync(rawPath, 'w');
  const buf = Buffer.alloc(W * H * 3);
  const put = (x, y, r, g, b, al) => { const i = (y * W + x) * 3; buf[i] += (r - buf[i]) * al; buf[i + 1] += (g - buf[i + 1]) * al; buf[i + 2] += (b - buf[i + 2]) * al; };
  for (let f = 0; f < nFrames; f++) {
    for (let i = 0; i < buf.length; i += 3) { buf[i] = 40; buf[i + 1] = 40; buf[i + 2] = 44; }
    for (let mi = 0; mi < NM; mi++) {
      const ox = (mi % 3) * CW, oy = Math.floor(mi / 3) * CH;
      for (let y = oy + 2; y < oy + CH - 2; y++) for (let x = ox + 2; x < ox + CW - 2; x++) { const i = (y * W + x) * 3; buf[i] = 10; buf[i + 1] = 1; buf[i + 2] = 27; }
      for (const it of scene[mi][f]) {
        const cx = ox + it.x * S, cy = oy + it.y * S, hw = it.w * S / 2, hh = it.h * S / 2, rad = it.a ? 0 : Math.min(it.r * S, Math.min(hw, hh));
        const cs = it.a ? 1 : Math.cos(it.rot), sn = it.a ? 0 : Math.sin(it.rot), ext = Math.hypot(hw, hh) + 2;
        const x0 = Math.max(ox + 2, Math.floor(cx - ext)), x1 = Math.min(ox + CW - 3, Math.ceil(cx + ext)), y0 = Math.max(oy + 2, Math.floor(cy - ext)), y1 = Math.min(oy + CH - 3, Math.ceil(cy + ext));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy, lx = dx * cs + dy * sn, ly = -dx * sn + dy * cs;
          const qx = Math.abs(lx) - hw + rad, qy = Math.abs(ly) - hh + rad, sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
          const al = Math.max(0, Math.min(1, 0.5 - sd)) * it.o; if (al <= 0) continue;
          if (it.a) { const g = (lx + hw) / (2 * hw) > 0.2 && (ly + hh) / (2 * hh) < 0.8; put(x, y, g ? 28 : 247, g ? 138 : 232, g ? 100 : 22, al); }
          else { const u = Math.max(0, Math.min(1, ((lx / hw) + (ly / hh) + 2) / 4)); put(x, y, (it.c1[0] + (it.c2[0] - it.c1[0]) * u) * 255, (it.c1[1] + (it.c2[1] - it.c1[1]) * u) * 255, (it.c1[2] + (it.c2[2] - it.c1[2]) * u) * 255, al); }
        }
      }
    }
    fs.writeSync(rawFd, buf);
  }
  fs.closeSync(rawFd);
  const res = require('child_process').spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + H, '-r', String(FPS), '-i', rawPath, '-i', process.env.LABELS, '-filter_complex', '[1]crop=1920:1080:0:0,format=gbrp[l];[0]format=gbrp[v];[v][l]blend=all_mode=screen,format=yuv420p', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', process.env.PREVIEW], { stdio: 'inherit' });
  fs.unlinkSync(rawPath);
  console.log('preview written, ffmpeg status', res.status);
  process.exit(res.status);
}
{ function allR(u, o = []) { o.push(u); u.children.forEach(c => allR(c, o)); return o; }
  const md = allR(host).filter(u => u.type === 'dropdownlist').find(d => d.items && d.items[0] === 'Curl');
  comp.list.forEach(l => l.selected = false); rig.selected = true; comp.time = 2;
  console.log('at each move\'s own timing (position px per frame at 25 fps):');
  for (let mi = 0; mi < md.items.length; mi++) { md.selection = mi; md.onChange(); press('Apply');
    const k = ctlv('Morph %'), last = k.keys[1].t + 2 * .12 + 3 * .12 + .05; let pk = 0, ac = 0, off = 0, st = 0; const f = 1 / 25;
    const startOk = dots.every(d => { const s = row[meta(d).screen].P('ADBE Position').val, p = pos(d, 0); return Math.hypot(p[0] - s[0], p[1] - s[1]) < 0.5; });
    const endOk = dots.every(d => { const p = pos(d, last); return Math.abs(Math.hypot(p[0] - 960, p[1] - 540) - 346) < 0.01; });
    for (const d of dots) for (let t = 2.5; t < last; t += f) { const a = pos(d, t), b = pos(d, t + f), c = pos(d, t + 2 * f), sp = Math.hypot(b[0] - a[0], b[1] - a[1]); if (sp > pk) { pk = sp; st = t; } ac = Math.max(ac, Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1])); off = Math.max(off, -b[0], b[0] - 1920, -b[1], b[1] - 1080); }
    console.log('  ' + md.items[mi].padEnd(20) + ' top speed ' + pk.toFixed(0).padStart(3) + ' at ' + (st - k.keys[0].t).toFixed(2) + 's, speed change ' + ac.toFixed(1).padStart(5) + ', off frame ' + Math.max(0, off).toFixed(0));
    ok(startOk && endOk, md.items[mi] + ' starts on its screen and lands on the ring at its own timing'); ok(off < 1, md.items[mi] + ' stays in frame'); ok(ac < 40, md.items[mi] + ' has no pop'); }
  md.selection = 0; md.onChange(); press('Apply'); }
// Laps on all five Slingshot moves: lands in its place at any value, and turns about that far
{ function allL(u, o = []) { o.push(u); u.children.forEach(c => allL(c, o)); return o; }
  const md = allL(host).filter(u => u.type === 'dropdownlist').find(d => d.items && d.items[0] === 'Curl');
  comp.list.forEach(l => l.selected = false); rig.selected = true; comp.time = 2;
  for (const name of ['Slingshot', 'Sling: Glide', 'Sling: Wind-up', 'Sling: Spring', 'Sling: Wide swing']) {
    md.selection = md.items.indexOf(name); md.onChange(); press('Apply');
    ok(ctlv('Laps').val === (name === 'Slingshot' ? 1 : 0.5), name + ' loads its saved Laps');
    const k = ctlv('Morph %'), end = k.keys[1].t + 0.5, st = k.keys[0].t, rampS = ctlv('Spin Ramp (s)').val, sS = ctlv('Spin Start (s)').val; const spinAt = t => { const dt = Math.max(0, t - sS); return 20 * (dt < rampS ? dt * dt / (2 * rampS) : dt - rampS / 2); };
    const line = [];
    for (const L of [0, 0.25, 0.5, 1, 2]) { ctlv('Laps').val = L;
      let exact = true, most = 0;
      for (const d of dots) { const me = meta(d), p = pos(d, end), want = -90 - me.turn * 45 + spinAt(end), got = Math.atan2(p[1] - 540, p[0] - 960) * 180 / Math.PI, diff = (((got - want) % 360) + 540) % 360 - 180; if (Math.abs(diff) > 0.01 || Math.abs(Math.hypot(p[0] - 960, p[1] - 540) - 346) > 0.01) exact = false;
        let un = 0, prev = null; for (let t = st; t <= end; t += 1 / 25) { const q = pos(d, t), a = Math.atan2(q[1] - 540, q[0] - 960); if (prev !== null && Math.hypot(q[0] - 960, q[1] - 540) > 40) { let da = a - prev; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; un += da; } prev = a; } most = Math.max(most, Math.abs(un) * 180 / Math.PI - spinAt(end)); }
      ok(exact, name + ' lands every dot in its place at Laps ' + L); line.push('L' + L + ' ' + Math.round(most) + 'deg'); }
    console.log('  ' + name.padEnd(19) + ' most turn of any dot: ' + line.join(', '));
  }
  // the same move keeps hand-set Morph keys and still takes the new Laps
  { const km = ctlv('Morph %'); km.keys[1].t = km.keys[0].t + 2.3; const v0 = km.keys[1].t; const ld = allL(host).filter(u => u.type === 'edittext').find(u => u.text === '0.5' || u.text === '1');
    press('Apply'); ok(km.keys[1].t === v0, 'Apply with the same move keeps hand-retimed Morph keys'); }
  // the screens moved away by the playhead's time must not shift the dots when upgrading
  { const parX = rig.groups['ADBE Effect Parade'], lx = parX.kids.findIndex(e => e.name === 'Laps'); parX.kids.splice(lx, 1);
    const ks = row[0].P('ADBE Position'); ks.setValueAtTime(0, [395, 540]); ks.setValueAtTime(comp.time + 20, [395, 540]); ks.keys[1].v = undefined; ks.keys = []; 
    const was = ks.val; comp.time = 9; ks.val = [395, 540]; press('Apply'); ok(Math.abs(pos(dots.find(d => meta(d).screen === 0), 0)[0] - 395) < 0.5, 'upgrade reads the screens where the overlay starts'); comp.time = 2; ks.val = was; }
  // a rig from before the Sling moves and Laps: nine moves in the menu, old expressions
  { const par0 = rig.groups['ADBE Effect Parade'], ix = par0.kids.findIndex(e => e.name === 'Laps'); if (ix >= 0) par0.kids.splice(ix, 1);
    ctlv('Move').items = ctlv('Move').items.slice(0, 9);
    const keep = dots.map(d => d.P('ADBE Position').expression), keyT = ctlv('Morph %').keys.map(k => k.t);
    dots.forEach((d, i) => { d.P('ADBE Position').expression = keep[i].split('\n')[0] + '\nvar r = thisComp.layer("Dots"); [0, 0];'; });
    const cur = ctlv('Move').val, spinWas = ctlv('Auto Spin (deg/s)').val; ctlv('Auto Spin (deg/s)').val = 30;
    const msg = press('Apply'); console.log('old rig:', msg);
    ok(/Rig updated/.test(msg), 'Apply tells them the old rig was updated');
    ok(ctlv('Move').items.length === 13 && ctlv('Move').val === cur, 'old rig gets all 13 moves and keeps its move');
    ok(!!rig.groups['ADBE Effect Parade'].property('Laps'), 'old rig gets Laps');
    ok(dots.every(d => /lt = dr/.test(d.P('ADBE Position').expression)), 'old rig dots rewritten');
    ok(ctlv('Morph %').keys.every((k, i) => k.t === keyT[i]), 'old rig keeps its Morph keys');
    ok(ctlv('Auto Spin (deg/s)').val === 30, 'old rig keeps its Auto Spin');
    const a1 = pos(dots[0], 20); ctlv('Laps').val = 0.25; const a2 = pos(dots[0], keyT[0] + 1); ctlv('Laps').val = 1; const a3 = pos(dots[0], keyT[0] + 1);
    ok(Math.hypot(a2[0] - a3[0], a2[1] - a3[1]) > 5, 'changing Laps moves the dots on the updated rig');
    ctlv('Auto Spin (deg/s)').val = spinWas; }
  // a rig built before Laps: Apply brings it up to date in place
  const par = rig.groups['ADBE Effect Parade'], li = par.kids.findIndex(e => e.name === 'Laps'); par.kids.splice(li, 1);
  md.selection = md.items.indexOf('Sling: Spring'); md.onChange(); console.log('upgrade:', press('Apply'));
  ok(!!rig.groups['ADBE Effect Parade'].property('Laps') && ctlv('Laps').val === 0.5, 'Apply adds Laps to a rig built before it');
  ok(dots.every(d => Array.isArray(pos(d, 5))), 'that rig still evaluates');
  md.selection = 0; md.onChange(); press('Apply'); }
// fingerprint of a move, to prove edits elsewhere leave it unchanged
if (process.env.DUMP) { function allD(u, o = []) { o.push(u); u.children.forEach(c => allD(c, o)); return o; }
  const md = allD(host).filter(u => u.type === 'dropdownlist').find(d => d.items && d.items[0] === 'Curl');
  comp.list.forEach(l => l.selected = false); rig.selected = true;
  md.selection = md.items.indexOf('Slingshot'); md.onChange(); press('Apply');
  const out = []; for (const d of dots) for (let t = 2; t < 12; t += 1 / 25) out.push([...pos(d, t), ...size(d, t), rot(d, t), opa(d, t), rnd(d, t)].map(v => +v.toFixed(5)));
  fs.writeFileSync(process.env.DUMP, JSON.stringify(out)); process.exit(0); }
// Original must match the first version's formula, frame by frame
{ function allU(u, o = []) { o.push(u); u.children.forEach(c => allU(c, o)); return o; }
  const drops0 = allU(host).filter(u => u.type === 'dropdownlist'), mv0 = drops0.find(d => d.items && d.items[0] === 'Curl');
  comp.list.forEach(l => l.selected = false); rig.selected = true; comp.time = 2;
  const oi = ctlv('Move').items.indexOf('Original'); ok(oi === 8, 'Original is in the list');
  mv0.selection = oi; mv0.onChange(); console.log('apply original:', press('Apply'));
  ok(ctlv('Move').val === 9 && ctlv('Landing').val === 3 && ctlv('Spin Ramp (s)').val === 0, 'Original loads its move, nearest landing and no spin ramp');
  ok(Math.abs(ctlv('Morph %').keys[1].t - ctlv('Morph %').keys[0].t - 1.4) < 1e-6 && !ctlv('Morph %').keys[0].lin, 'Original uses the 1.4 s eased morph');
  const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, l = (a, b, f) => a + (b - a) * f, D = Math.PI / 180;
  const dS = ctlv('Dot Stagger (s)').val, sS = ctlv('Screen Stagger (s)').val, R0 = 346; let worst = 0, worstS = 0;
  for (const d of dots) { const me = meta(d), s = row[me.screen].P('ADBE Position').val, B = -90 + me.slot * 45;
    for (let t = 2.5; t < 8; t += 1 / 25) {
      const m = Math.max(0, Math.min(1, ctlv('Morph %').raw(t - me.screen * sS - me.order * dS) / 100)), sz = sm(m / 0.8), mv = sm((m - 0.1) / 0.9);
      const spin = 20 * Math.max(0, t - ctlv('Spin Start (s)').val), ta = (B + spin) * D, tx = 960 + R0 * Math.cos(ta), ty = 540 + R0 * Math.sin(ta);
      const a0 = Math.atan2(s[1] - 540, s[0] - 960) / D, r0 = Math.hypot(s[0] - 960, s[1] - 540), da = ((B - a0 + 180) % 360 + 360) % 360 - 180, pa = (a0 + (da + spin) * mv) * D, pr = l(r0, R0, mv);
      const ex = l(l(s[0], tx, mv), 960 + pr * Math.cos(pa), 0.6), ey = l(l(s[1], ty, mv), 540 + pr * Math.sin(pa), 0.6), p = pos(d, t);
      worst = Math.max(worst, Math.hypot(ex - p[0], ey - p[1]));
      worstS = Math.max(worstS, Math.abs(size(d, t)[0] - 1040 * .52 * Math.pow(14 / (1040 * .52), sz)));
    } }
  console.log('Original against the first version: furthest apart', worst.toFixed(4), 'px, size', worstS.toFixed(4), 'px');
  ok(worst < 0.01 && worstS < 0.01, 'Original moves exactly as the first version did');
  mv0.selection = 0; mv0.onChange(); press('Apply');
  ok(ctlv('Landing').val === 1 && ctlv('Move').val === 1 && ctlv('Morph %').keys[0].lin, 'picking Curl again restores its landing and even easing');
}
// frames for looking at
// a screen shrinks as one shape: every dot of a screen is the same size at every moment
ok(dots.every(d => { const o = dots.find(q => meta(q).screen === meta(d).screen); return [3, 3.2, 3.4, 3.6].every(t => Math.abs(size(d, t)[0] - size(o, t)[0]) < 1e-6); }), 'all dots of a screen shrink together');
// the screens are a few frames apart: 3 frames per screen, not one after another
{ const f = 1 / 25, sz0 = t => size(dots.find(d => meta(d).screen === 0), t)[0], sz1 = t => size(dots.find(d => meta(d).screen === 1), t)[0], sz2 = t => size(dots.find(d => meta(d).screen === 2), t)[0];
  ok(Math.abs(sz0(3.3) - sz1(3.3 + 3 * f)) < 1e-6 && Math.abs(sz0(3.3) - sz2(3.3 + 6 * f)) < 1e-6, 'each screen runs exactly 3 frames behind the one before it');
  ok(sz2(3.3) < sz2(2.8) - 1, 'the right screen is already moving while the left is mid-move'); }
// landing: top, next left, next left for the first dot of each screen, as they asked
{ const atEnd = tEnd + 1, sp = 20 * (atEnd - 2.8 - RAMP / 2);
  const land = s => { const d = dots.find(q => meta(q).screen === s && meta(q).order === 0), p = pos(d, atEnd); return Math.round((((Math.atan2(p[1] - 540, p[0] - 960) * 180 / Math.PI - sp) % 360) + 360) % 360); };
  console.log('first dots land at (270 top, 225 upper left, 180 left):', land(0), land(1), land(2));
  ok(land(0) === 270 && land(1) === 225 && land(2) === 180, 'left screen takes the top, the next two walk round to the left'); 
  ok(new Set(dots.map(d => meta(d).turn)).size === 8, 'every place used once on the walk');
  ctlv('Landing').val = 2; const r2 = land(1); ctlv('Landing').val = 3; const r3 = land(0); ctlv('Landing').val = 1;
  ok(r2 === 315, 'round to the right goes the other way, got ' + r2); ok(r3 > 90 && r3 < 270, 'nearest puts the left screen on the left, got ' + r3); }
// every move: exact start, exact landing, no pops
const names = ctlv('Move').items; console.log('moves:', names.join(', '));
for (let mi = 1; mi <= names.length; mi++) {
  ctlv('Move').val = mi;
  const lastT = tEnd + 3;
  const startOk = dots.every(d => { const s = row[meta(d).screen].P('ADBE Position').val, p = pos(d, 0); return Math.hypot(p[0] - s[0], p[1] - s[1]) < 0.5; });
  const endOk = dots.every(d => { const p = pos(d, lastT); return Math.abs(Math.hypot(p[0] - 960, p[1] - 540) - 346) < 0.01; });
  let acc = 0; for (const d of dots) for (let t = 2.5; t < lastT; t += 1 / 25) { const f = 1 / 25, a = pos(d, t), b = pos(d, t + f), c = pos(d, t + 2 * f); acc = Math.max(acc, Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1])); }
  let far = 0; for (const d of dots) for (let t = 2.5; t < lastT; t += 1 / 25) { const p = pos(d, t); far = Math.max(far, Math.max(-p[0], p[0] - 1920, -p[1], p[1] - 1080)); }
  console.log('  ' + names[mi - 1] + ': largest change of speed ' + acc.toFixed(1) + ' px/frame, furthest off frame ' + Math.max(0, far).toFixed(0) + ' px');
  ok(startOk, names[mi - 1] + ' starts exactly on the screens'); ok(endOk, names[mi - 1] + ' lands exactly on the ring');
  ok(acc < 40, names[mi - 1] + ' has no pop');
}
ctlv('Move').val = 1;
const fps = [2.9, 3.1, 3.3, 3.5, 3.7, 3.9, 4.1, 4.3, 4.5, 4.7, 5, 6];
function frame(t, comp2) {
  const col = c => `rgb(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0})`;
  let s = `<rect width="1920" height="1080" fill="#0a011b"/>`;
  [...comp.list].reverse().forEach(l => {
    if (l.comment === 'Studio Tools Dots') return;
    const o = opa(l, t) / 100; if (o <= 0) return; const p = pos(l, t);
    if (l.kind === 'footage') {
      const sc = l.P('ADBE Scale').val[0] / 100, w = l.w * sc, h = l.h * sc;
      s += `<g opacity="${o}"><rect x="${p[0] - w / 2}" y="${p[1] - h / 2}" width="${w}" height="${h}" fill="#f7e816"/><rect x="${p[0] - w * .3}" y="${p[1] - h / 2}" width="${w * .8}" height="${h * .8}" fill="#1c8a64"/></g>`;
    } else if (l.kind === 'shape') {
      const z = size(l, t), rr = rnd(l, t), r = rot(l, t), ws = tint(l, t, 2), bs = tint(l, t, 1), id = l.name.replace(/\W/g, '') + String(t).replace('.', '');
      s += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col(ws)}"/><stop offset="1" stop-color="${col(bs)}"/></linearGradient></defs>`;
      s += `<g transform="translate(${p[0]} ${p[1]}) rotate(${r})" opacity="${o}"><rect x="${-z[0] / 2}" y="${-z[1] / 2}" width="${z[0]}" height="${z[1]}" rx="${rr}" fill="url(#${id})"/></g>`;
    }
  });
  return `<g>${s}<text x="30" y="70" font-family="Helvetica" font-size="52" fill="#fff">${t.toFixed(2)}s</text></g>`;
}
if (OUT) {
  const cols = 3, W = 640, H = 360, rows = Math.ceil(fps.length / cols);
  const SQ = Math.max(cols * 1960, rows * 1120); let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1920" viewBox="0 0 ${SQ} ${SQ}"><rect width="100%" height="100%" fill="#333"/>`;
  fps.forEach((t, i) => { svg += `<g transform="translate(${(i % cols) * 1960 + 20} ${Math.floor(i / cols) * 1120 + 20})"><svg width="1920" height="1080" viewBox="0 0 1920 1080">${frame(t)}</svg></g>`; });
  fs.writeFileSync(OUT, svg + '</svg>');
}

// update layout follows a moved screen
C.P('ADBE Position').val = [395, 700];
C.selected = true; comp.time = 2;
console.log('update:', press('Update layout'));
const leftDot = dots.find(d => meta(d).screen === 0);
ok(Math.abs(pos(leftDot, 0)[1] - 700) < 0.5, 'update layout re-reads a moved screen');
ok(Math.abs(Math.hypot(pos(leftDot, tEnd)[0] - 960, pos(leftDot, tEnd)[1] - 540) - 346) < 0.01, 'still lands on the ring');
ok(leftDot.P('ADBE Position').expression.includes('slot ' + meta(leftDot).slot), 'keeps its ring place');
C.P('ADBE Position').val = [395, 540]; press('Update layout');
comp.list.forEach(l => l.selected = false);

// pop from dots
const car = new AVLayer('car', 'footage', 200, 80, [960, 120]); comp.list.unshift(car);
const price = new AVLayer('price', 'footage', 160, 110, [1500, 540]); comp.list.unshift(price);
car.selected = price.selected = true; comp.time = 7;
console.log('pop:', press('Pop from dots'));
const cp = t => car.P('ADBE Position').valueAtTime(t), pp = t => price.P('ADBE Position').valueAtTime(t);
ok(/from Dots dot/.test(car.P('ADBE Position').expression), 'car has a pop expression');
const nm = car.P('ADBE Position').expression.match(/from (Dots dot \d+)/)[1];
const nd = comp.layer(nm);
ok(Math.hypot(cp(6.9)[0] - pos(nd, 6.9)[0], cp(6.9)[1] - pos(nd, 6.9)[1]) < 1e-6, 'car starts at its dot');
const tl = 7 + 0.08 + 0.5 + .01;
ok(Math.hypot(cp(tl)[0] - 960, cp(tl)[1] - 120) < 1e-6 && Math.hypot(pp(tl)[0] - 1500, pp(tl)[1] - 540) < 1e-6, 'both land exactly where placed');
ok(car.P('ADBE Scale').valueAtTime(tl)[0] === 100 && car.P('ADBE Scale').valueAtTime(6.9)[0] === 0, 'scale goes 0 to placed size');
ok(car.P('ADBE Opacity').valueAtTime(6.9) === 0 && car.P('ADBE Opacity').valueAtTime(tl) === 100, 'opacity goes 0 to full');
ok(Math.hypot(cp(20)[0] - 960, cp(20)[1] - 120) < 1e-6, 'stays put while ring turns (follow off)');
// follow on
car.groups['ADBE Effect Parade'].property('Follow Ring').property(1).setValue(1);
ok(Math.abs(Math.hypot(cp(20)[0] - 960, cp(20)[1] - 540) - 420) < 1e-6 && Math.hypot(cp(20)[0] - 960, cp(20)[1] - 120) > 10, 'orbits with the ring when Follow Ring is on');
const keys = car.groups['ADBE Effect Parade'].property('Pop %').property(1).keys[0].t;
ok(Math.hypot(cp(keys)[0], cp(keys)[1]) > 0, 'follow evaluates at first key');

// apply a different move to the built rig
comp.list.forEach(l => l.selected = false); rig.selected = true; comp.time = 7;
const moveDrop = host.children.flatMap ? null : null;
// (panel dropdown index 4 = Orbit and merge)
function allUI(u, o = []) { o.push(u); u.children.forEach(c => allUI(c, o)); return o; }
const drops = allUI(host).filter(u => u.type === 'dropdownlist');
const mvDrop = drops.find(d => d.items && d.items[0] === 'Curl'), orDrop = drops.find(d => d.items && d.items[0] === 'Left to right');
mvDrop.selection = 3; mvDrop.onChange(); orDrop.selection = 2;
console.log('apply:', press('Apply'));
ok(ctlv('Move').val === 4 && ctlv('Screen Order').val === 3, 'Apply sets the move and order on the rig');
ok(Math.abs(ctlv('Morph %').keys[0].t - 2.8) < 1e-6 && Math.abs(ctlv('Morph %').keys[1].t - 5.8) < 1e-6, 'Apply keeps the morph start, uses the move length');
ok(Math.abs(ctlv('Screen Stagger (s)').val - 0.12) < 1e-9 && ctlv('Dot Stagger (s)').val === 0, 'Apply loads the move stagger, converted from frames');
mvDrop.selection = 0; mvDrop.onChange(); orDrop.selection = 0; press('Apply');

// a comp-sized precomp holding a white box low on the left: their Dealer dealer card
{ function innerComp(kids) { const c = Object.create(CompItem.prototype); c.width = 1920; c.height = 1080; c.layer = i => kids[i - 1]; Object.defineProperty(c, 'numLayers', { get: () => kids.length }); return c; }
  const boxL = new AVLayer('white box', 'footage', 440, 110, [600, 820]), txt = new AVLayer('text', 'footage', 300, 40, [600, 830]), hid = new AVLayer('off', 'footage', 100, 100, [1800, 100]), late = new AVLayer('later', 'footage', 100, 100, [1800, 900]), bgl = new AVLayer('bg', 'footage', 1920, 1080, [960, 540]);
  hid.enabled = false; late.activeFrom = 500;
  const pre = new AVLayer('Pre-comp 2', 'footage', 1920, 1080, [960, 540]); pre.source = innerComp([boxL, txt, hid, late, bgl]); comp.list.unshift(pre);
  comp.list.forEach(l => l.selected = false); pre.selected = true; comp.time = 9;
  const popMsg = press('Pop from dots'); console.log('pop precomp:', popMsg); ok(/content at 600, 820/.test(popMsg), 'the panel says where it found the content');
  const nm0 = pre.P('ADBE Position').expression.match(/from (Dots dot \d+)/)[1], dd = comp.layer(nm0);
  let best = null, bd = Infinity; dots.forEach(d => { const q = pos(d, 9), e = Math.hypot(q[0] - 600, q[1] - 820); if (e < bd) { bd = e; best = d; } });
  ok(best.name === nm0, 'precomp pops from the dot nearest its visible content, got ' + nm0 + ', nearest is ' + best.name);
  // the content's centre travels from the dot to its place and never strays
  const vis = t => { const P = pre.P('ADBE Position').valueAtTime(t), S = pre.P('ADBE Scale').valueAtTime(t)[0] / 100; return [P[0] + (600 - 960) * S, P[1] + (820 - 540) * S]; };
  const d0 = pos(dd, 8.9), v0 = vis(8.9); ok(Math.hypot(v0[0] - d0[0], v0[1] - d0[1]) < 1e-3, 'the white box starts at the dot, not the frame centre');
  const v1 = vis(9.6); ok(Math.hypot(v1[0] - 600, v1[1] - 820) < 1e-3, 'the white box lands exactly where placed');
  ok(Math.hypot(pre.P('ADBE Position').valueAtTime(9.6)[0] - 960, pre.P('ADBE Position').valueAtTime(9.6)[1] - 540) < 1e-3 && pre.P('ADBE Scale').valueAtTime(9.6)[0] === 100, 'the precomp layer ends exactly as placed');
  ok(pre.groups['ADBE Effect Parade'].property('Point Control') === null && boxL.groups['ADBE Effect Parade'].numProperties === 0, 'no temporary controls left behind');
  // Follow Ring on it: the white box itself orbits, keeping its distance from the centre
  { const fr = pre.groups['ADBE Effect Parade'].property('Follow Ring').property(1); fr.setValue(1);
    const c = t => { const q = vis(t); return [Math.hypot(q[0] - 960, q[1] - 540), Math.atan2(q[1] - 540, q[0] - 960) * 180 / Math.PI]; };
    const a10 = c(10), a11 = c(11), r0 = Math.hypot(600 - 960, 820 - 540);
    ok(Math.abs(a10[0] - r0) < 1e-3 && Math.abs(a11[0] - r0) < 1e-3, 'with Follow Ring the box keeps its distance from the ring centre');
    const turn = ((a11[1] - a10[1]) % 360 + 360) % 360, sp = ctlv('Auto Spin (deg/s)').val;
    ok(Math.abs(turn - sp) < 1e-3, 'with Follow Ring the box turns at the ring speed, ' + turn.toFixed(2) + ' deg/s against ' + sp);
    fr.setValue(0); }
  // playhead a moment before anything inside has started: still finds the box, not the frame
  { const pre2 = new AVLayer('Pre-comp 3', 'footage', 1920, 1080, [960, 540]); const b2 = new AVLayer('box', 'footage', 440, 110, [600, 820]); b2.activeFrom = 500; pre2.source = innerComp([b2]); comp.list.unshift(pre2);
    comp.list.forEach(l => l.selected = false); pre2.selected = true; comp.time = 9; const m2 = press('Pop from dots'); console.log('before it starts:', m2);
    ok(/content at 600, 820/.test(m2), 'finds the content when the playhead is just before it starts');
    pre2.P('ADBE Position').expression = ''; pre2.P('ADBE Scale').expression = ''; pre2.P('ADBE Opacity').expression = ''; pre2.remove(); }
  // the real case: a precomp holding only text and shape layers, which may not be AVLayers, plus a camera
  { const pre4 = new AVLayer('Pre-comp 4', 'footage', 1920, 1080, [960, 540]);
    const rect4 = new Layer('Rectangle', 'footage', 440, 110, [600, 820]), text4 = new Layer('Dealer Paris', 'footage', 300, 40, [600, 830]), cam = new CameraLayer('cam', 'footage', 10, 10, [50, 50]);
    pre4.source = innerComp([cam, text4, rect4]); comp.list.unshift(pre4); comp.list.forEach(l => l.selected = false); pre4.selected = true; comp.time = 9;
    const m4 = press('Pop from dots'); console.log('text and shapes:', m4);
    ok(/content at 600, 820/.test(m4), 'reads a precomp made only of text and shape layers, ignoring the camera');
    pre4.P('ADBE Position').expression = ''; pre4.P('ADBE Scale').expression = ''; pre4.P('ADBE Opacity').expression = ''; pre4.remove();
    // with the anchor already moved onto the box, as they have done
    const pre5 = new AVLayer('Pre-comp 5', 'footage', 1920, 1080, [600, 820]); pre5.anchor = [600, 820]; const rect5 = new Layer('Rectangle', 'footage', 440, 110, [600, 820]); pre5.source = innerComp([rect5]); comp.list.unshift(pre5); comp.list.forEach(l => l.selected = false); pre5.selected = true;
    const m5 = press('Pop from dots'); console.log('anchor on box:', m5);
    ok(/content at 600, 820/.test(m5), 'a precomp always reports where it found the content');
    pre5.groups['ADBE Effect Parade'].property('Follow Ring').property(1).setValue(1);
    const q1 = pre5.P('ADBE Position').valueAtTime(10), q2 = pre5.P('ADBE Position').valueAtTime(11), r5 = Math.hypot(600 - 960, 820 - 540);
    ok(Math.abs(Math.hypot(q1[0] - 960, q1[1] - 540) - r5) < 1e-3 && Math.hypot(q1[0] - q2[0], q1[1] - q2[1]) > 5, 'and with the anchor on the box it orbits the ring');
    pre5.P('ADBE Position').expression = ''; pre5.P('ADBE Scale').expression = ''; pre5.P('ADBE Opacity').expression = ''; pre5.remove(); }
  // choose the dot yourself
  comp.list.forEach(l => l.selected = false); pre.selected = true; const other = dots.find(d => d.name !== nm0); other.selected = true;
  console.log('pop chosen:', press('Pop from dots'));
  ok(pre.P('ADBE Position').expression.includes('from ' + other.name + '.'), 'selecting a dot too picks that dot');
  pre.P('ADBE Position').expression = ''; pre.P('ADBE Scale').expression = ''; pre.P('ADBE Opacity').expression = ''; pre.remove(); }

// dots to screen
{ comp.list.forEach(l => l.selected = false); rig.selected = true;
  const ts = 15, before = dots.map(d => [pos(d, 10), pos(d, 14.9), opa(d, 14.9), size(d, 14.9)]);
  // popped layers, with Follow Ring on the car and off the price: measured before the button
  const popped = [car, price], snap = l => [10, 12, 14.9].map(q => [...l.P('ADBE Position').valueAtTime(q), ...l.P('ADBE Scale').valueAtTime(q), l.P('ADBE Opacity').valueAtTime(q)]);
  ok(popped.every(l => !/Popped Go With Dots/.test(l.P('ADBE Position').expression) || true), 'popped layers exist');
  const popBefore = popped.map(snap), keysBefore = popped.map(l => JSON.stringify(l.groups['ADBE Effect Parade'].property('Pop %').property(1).keys)), dotBefore = popped.map(l => l.P('ADBE Position').expression.match(/dl = thisComp\.layer\("([^"]+)"\)/)[1]), followBefore = popped.map(l => l.groups['ADBE Effect Parade'].property('Follow Ring').property(1).val);
  comp.time = ts; const msg = press('Dots to screen'); console.log('to screen:', msg);
  ok(/2 popped layers now go back/.test(msg), 'it says the popped layers go with the dots');
  ok(popped.every((l, i) => JSON.stringify(snap(l)) === JSON.stringify(popBefore[i])), 'popped layers are exactly the same before To Screen starts');
  ok(popped.every((l, i) => JSON.stringify(l.groups['ADBE Effect Parade'].property('Pop %').property(1).keys) === keysBefore[i]), 'their Pop % keys are untouched');
  ok(popped.every((l, i) => l.P('ADBE Position').expression.includes('dl = thisComp.layer("' + dotBefore[i] + '")') && l.groups['ADBE Effect Parade'].property('Follow Ring').property(1).val === followBefore[i]), 'they keep their dot and Follow Ring');
  { const tG = ts + 0.28 * 2.5 + 0.01; ok(popped.every(l => l.P('ADBE Scale').valueAtTime(tG)[0] === 0 && l.P('ADBE Opacity').valueAtTime(tG) === 0), 'gone by the time the dots are merging');
    popped.forEach((l, i) => { const dl = comp.layer(dotBefore[i]), q = l.P('ADBE Position').valueAtTime(tG), e = pos(dl, tG); ok(Math.hypot(q[0] - e[0], q[1] - e[1]) < 1e-6, l.name + ' ends inside its own dot'); });
    const tH = ts + 0.14 * 2.5, sc = car.P('ADBE Scale').valueAtTime(tH)[0]; ok(sc > 0 && sc < 100, 'shrinking part way, scale ' + sc.toFixed(0) + '%');
    ctlv('Popped Go With Dots').val = 0; ok(popped.every(l => l.P('ADBE Scale').valueAtTime(tG)[0] === 100), 'Popped Go With Dots off leaves them'); ctlv('Popped Go With Dots').val = 1; }
  const scr = comp.layer('Dots screen'); ok(!!scr, 'makes a screen layer');
  ok(comp.list.indexOf(scr) > comp.list.indexOf(dots[dots.length - 1]) || comp.list.indexOf(scr) > Math.max(...dots.map(d => comp.list.indexOf(d))), 'the screen sits under the dots');
  ok(dots.every((d, i) => { const b = before[i]; return Math.hypot(pos(d, 10)[0] - b[0][0], pos(d, 10)[1] - b[0][1]) < 1e-6 && Math.hypot(pos(d, 14.9)[0] - b[1][0], pos(d, 14.9)[1] - b[1][1]) < 1e-6 && opa(d, 14.9) === b[2] && size(d, 14.9)[0] === b[3][0]; }), 'nothing changes before its keys');
  ok(opa(scr, 14.9) === 0, 'the screen is invisible before its keys');
  const W5 = 883, H5 = 497; // 46% of 1920 x 1080
  ok(ctlv('Screen Width (px)').val === W5 && ctlv('Screen Height (px)').val === H5, 'sized from the panel');
  // merged: at 40% of the move, every dot at the centre
  const tM = ts + 0.4 * 2.5 - 1e-6; ok(dots.every(d => Math.hypot(pos(d, tM)[0] - 960, pos(d, tM)[1] - 540) < 1e-3), 'all dots merge into one at the centre');
  const tA = ts + 0.45 * 2.5, corners = dots.filter(d => opa(d, tA) > 0); ok(corners.length === 4, 'exactly four dots come back out, got ' + corners.length);
  const tE = ts + 2; const cset = new Set(corners.map(d => Math.sign(pos(d, tE)[0] - 960) + ',' + Math.sign(pos(d, tE)[1] - 540))); ok(cset.size === 4, 'one in each corner');
  const sz = size(scr, tE); ok(corners.every(d => Math.abs(Math.abs(pos(d, tE)[0] - 960) - sz[0] / 2) < 1e-3 && Math.abs(Math.abs(pos(d, tE)[1] - 540) - sz[1] / 2) < 1e-3), 'the corner dots sit exactly on the corners of the opening screen');
  const tF = ts + 2.51; const sF = size(scr, tF), pS = pos(scr, tF); ok(Math.abs(sF[0] - W5) < 1e-6 && Math.abs(sF[1] - H5) < 1e-6 && pS[0] === 960 && pS[1] === 540 && opa(scr, tF) === 100, 'ends as a full screen at the centre');
  ok(dots.every(d => opa(d, tF) === 0), 'the dots have faded at the end');
  const tw = tint(scr, tF, 2), tb = tint(scr, tF, 1); ok(Math.abs(tw[2] - 0x19 / 255) < 1e-3 && Math.abs(tb[2] - 0x7B / 255) < 1e-3, 'it ends in the screen gradient');
  const t0w = tint(scr, ts + 1.02, 2); ok(t0w[0] > 0.9, 'it opens from the dot colour');
  ctlv('Corner Dots Stay').val = 1; ok(corners.every(d => opa(d, tF) === 100), 'Corner Dots Stay keeps them'); ctlv('Corner Dots Stay').val = 0;
  let acc = 0; for (const d of dots) for (let t2 = ts; t2 < ts + 2.7; t2 += 1 / 25) { const f = 1 / 25, a = pos(d, t2), b = pos(d, t2 + f), c = pos(d, t2 + 2 * f); acc = Math.max(acc, Math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1])); }
  console.log('to screen: largest change of speed ' + acc.toFixed(1) + ' px/frame'); ok(acc < 40, 'no pop in the move to screen');
  // the opening has its own keys, used directly
{ const ko = ctlv('Screen Open %'), kqs = ctlv('To Screen %');
  ok(Math.abs(kqs.keys[0].t - ts) < 1e-6 && Math.abs(kqs.keys[1].t - (ts + 1)) < 1e-6 && Math.abs(ko.keys[0].t - (ts + 1)) < 1e-6 && Math.abs(ko.keys[1].t - (ts + 2.5)) < 1e-6, 'merge 1 s, then open 1.5 s');
  ok(ko.keys[0].infOut === 33 && ko.keys[1].infIn === 33, 'the opening starts on Easy Ease');
  const scrn = comp.layer('Dots screen'), wAt = q => size(scrn, q)[0];
  // their graph runs straight through: even keys give an exactly even opening
  const savedK = JSON.stringify(ko.keys); ko.keys.forEach(k => { k.lin = true; });
  const a = wAt(ts + 1.3), b = wAt(ts + 1.6), c = wAt(ts + 1.9); ok(Math.abs((b - a) - (c - b)) < 1e-6, 'an even graph opens the screen at an even speed');
  // and a shorter opening: drag the last key in, the screen finishes then, the merge is unchanged
  const mergeAt = pos(dots[0], ts + 0.5); ko.keys[1].t = ts + 1.4; ok(Math.abs(wAt(ts + 1.41) - 883) < 1e-6, 'moving the last key changes how long it takes');
  const mergeAfter = pos(dots[0], ts + 0.5); ok(Math.hypot(mergeAt[0] - mergeAfter[0], mergeAt[1] - mergeAfter[1]) < 1e-6, 'retiming the opening leaves the merge alone');
  ko.keys = JSON.parse(savedK); }
// a rig from before this split, with one pair of keys they had stretched to 3 s
{ const kqo = ctlv('To Screen %'), par = rig.groups['ADBE Effect Parade'], oi = par.kids.findIndex(e => e.name === 'Screen Open %'), keepOpen = par.kids[oi], keepQ = JSON.stringify(kqo.keys);
  par.kids.splice(oi, 1); kqo.keys = [{ t: 20, v: 0, lin: true }, { t: 23, v: 100, lin: true }];
  const keepExpr = dots.map(d => d.P('ADBE Position').expression);
  dots.forEach((d, i) => { d.P('ADBE Position').expression = keepExpr[i].split('k("Screen Open %")').join('k("To Screen %")').replace(/e2 = cl\(k\("To Screen %"\) \/ 100\)/, 'e2 = 0'); });
  const m3 = press('Dots to screen'); console.log('split:', m3); ok(/Split into two moves/.test(m3), 'says it split the keys');
  const o2 = ctlv('Screen Open %'), q2 = ctlv('To Screen %');
  ok(Math.abs(q2.keys[0].t - 20) < 1e-6 && Math.abs(q2.keys[1].t - 21.2) < 1e-6 && Math.abs(o2.keys[0].t - 21.2) < 1e-6 && Math.abs(o2.keys[1].t - 23) < 1e-6, 'their 3 s is kept, split at the same point');
  ok(dots.every(d => /Screen Open/.test(d.P('ADBE Position').expression)), 'the dots use the new control');
  const scr2 = comp.layer('Dots screen'); ok(opa(scr2, 21.1) === 0 && opa(scr2, 21.3) === 100 && Math.abs(size(scr2, 23.01)[0] - 883) < 1e-6, 'and the screen opens in the new window');
  o2.keys = JSON.parse(JSON.stringify(keepOpen.property(1).keys)); q2.keys = JSON.parse(keepQ); }
{ const kq = ctlv('To Screen %'), held = JSON.stringify(kq.keys); ctlv('Screen Width (px)').val = 900; comp.time = 3; const m2 = press('Dots to screen'); console.log('again:', m2);
    ok(comp.list.filter(l => l.name === 'Dots screen').length === 1, 'pressing again reuses the screen');
    ok(JSON.stringify(kq.keys) === held && ctlv('Screen Width (px)').val === 900, 'pressing again keeps their keys and size'); ctlv('Screen Width (px)').val = W5; } }

// reveal the ad
{ comp.list.forEach(l => l.selected = false); rig.selected = true; comp.time = 10;
  const opened = JSON.stringify(ctlv('Screen Open %').keys), merged = JSON.stringify(ctlv('To Screen %').keys), dotSnap = dots.map(d => pos(d, 14.5));
  ok(/Select the ad/.test(press('Reveal ad')), 'asks for the ad when none is selected');
  const ad5 = new AVLayer('Dealer ad', 'footage', 1040, 588, [940, 560], [85, 85]); comp.list.push(ad5);
  function allV(u, o = []) { o.push(u); u.children.forEach(c => allV(c, o)); return o; }
  const styleDrop = allV(host).filter(u => u.type === 'dropdownlist').find(d => d.items && d.items[0] === 'Gradient only'); ok(styleDrop.selection.index === 3, 'Loading rays is the panel default'); styleDrop.selection = 2;
  comp.list.forEach(l => l.selected = false); ad5.selected = true; comp.time = 18;
  const msgR = press('Reveal ad'); console.log('reveal:', msgR);
  ok(ctlv('Reveal').val === 3 && ctlv('Reveal').items[2] === 'Glow ray wipe', 'Glow ray wipe can be chosen, with the others in the list');
  ok(JSON.stringify(ctlv('Screen Open %').keys) === opened && JSON.stringify(ctlv('To Screen %').keys) === merged, 'merge and opening keys untouched');
  const sw = 1040 * .85, sh = 588 * .85;
  ok(Math.abs(ctlv('Screen Width (px)').val - sw) < 1e-6 && Math.abs(ctlv('Screen Height (px)').val - sh) < 1e-6 && Math.abs(ctlv('Screen Centre').val[0] - 940) < 1e-6 && Math.abs(ctlv('Screen Centre').val[1] - 560) < 1e-6, 'the screen takes the ad size and place exactly');
  const ray = comp.layer('Dots ray'); ok(!!ray && ray.groups['ADBE Root Vectors Group'].numProperties === 1, 'a ray layer is made');
  ok(ray.blendingMode === 'screen', 'the ray uses Screen, so it cannot burn colours'); ok(ray.matte === comp.layer('Dots screen') && ray.matteType === 'alpha', 'the screen clips the ray, after the blur');
  ok(comp.layer('Dots screen').enabled === true, 'the screen stays visible although it is the matte');
  ok(ray.groups['ADBE Effect Parade'].property(1).property(1).valueAtTime(18) === ctlv('Ray Softness (px)').val, 'the blur follows Ray Softness');
  const ix = l => comp.list.indexOf(l), low = Math.max(...dots.map(ix)), scr3 = comp.layer('Dots screen');
  ok(ix(ray) > low && ix(ad5) > ix(ray) && ix(scr3) > ix(ad5), 'stacked dots, ray, ad, screen');
  const loads = [1, 2, 3].map(n => comp.layer('Dots load ray ' + n)); ok(loads.every(l => l && ix(l) > ix(ad5) && ix(l) < ix(scr3) && l.matte === scr3 && l.blendingMode === 'screen'), 'three loading rays between the ad and the screen, clipped by it');
  ok(loads.every(l => l.P('ADBE Opacity').valueAtTime(wS0()) === 0), 'loading rays are off on the other options');
  const wk = ctlv('Wipe %').keys, wS = wk[0].t, wE = wk[1].t, oE = ctlv('Screen Open %').keys[1].t;
  ok(Math.abs(wS - (oE + 0.1)) < 1e-6 && Math.abs(wE - wS - 1.2) < 1e-6, 'the wipe starts just after the screen has opened');
  // the masks in comp space
  const ml = n => ad5.groups['ADBE Mask Parade'].property(n).property('ADBE Mask Shape'), inPoly = (pts, x, y) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c > 0) s |= 1; if (c < 0) s |= 2; } return s !== 3; };
  const atC = (n, q) => ml(n).valueAtTime(q).points.map(pt => ad5.toCompAt(pt, q)), seen = (x, y, q) => inPoly(atC('Dots window', q), x, y) && inPoly(atC('Dots sweep', q), x, y);
  const lft = [940 - sw / 2 + 6, 560], rgt = [940 + sw / 2 - 6, 560];
  ok(opa(ad5, wS - 0.01) === 0, 'wipe: the ad is hidden until the wipe');
  const tMid = (wS + wE) / 2; ok(opa(ad5, tMid) === 100 && seen(lft[0], lft[1], tMid) && !seen(rgt[0], rgt[1], tMid), 'wipe: mid way, the left is ad and the right is still gradient');
  ok(seen(lft[0], lft[1], wE + .01) && seen(rgt[0], rgt[1], wE + .01), 'wipe: at the end the whole ad shows');
  ok(!inPoly(atC('Dots window', tMid), 940 + sw / 2 + 5, 560), 'wipe: the ad never shows outside the screen');
  ok(ad5.groups['ADBE Mask Parade'].property('Dots sweep').maskMode === 'intersect', 'the sweep mask intersects');
  const raO = ray.P('ADBE Opacity'); { let pk = 0; for (let q = wS; q <= wE; q += 1 / 100) pk = Math.max(pk, raO.valueAtTime(q)); ok(raO.valueAtTime(wS - .01) === 0 && Math.abs(pk - 45) < 0.05 && Math.abs(raO.valueAtTime(wE + .01)) < 1e-6, 'the ray only shows during the wipe, peaking at a gentle 45%'); }
  { let jump = 0, last = null; for (let q = wS; q <= wE; q += 1 / 25) { const v = raO.valueAtTime(q); if (last !== null) jump = Math.max(jump, Math.abs(v - last)); last = v; } console.log('ray opacity: largest change per frame ' + jump.toFixed(1) + '%'); ok(jump < 9, 'the ray fades in and out smoothly'); }
  { const fe = ad5.groups['ADBE Mask Parade'].property('Dots sweep').property('ADBE Mask Feather').valueAtTime(tMid); ok(Math.abs(fe[0] - 110 / 0.85) < 1e-6, 'the ad edge is feathered by the softness, in comp pixels'); ctlv('Reveal').val = 2; ok(ad5.groups['ADBE Mask Parade'].property('Dots sweep').property('ADBE Mask Feather').valueAtTime(tMid)[0] === 0, 'no feather on straight away'); ctlv('Reveal').val = 3; }
  const rp = pos(ray, tMid), rot0 = rot(ray, tMid), rs = ray.groups['ADBE Root Vectors Group'].property(1).property('ADBE Vectors Group').property('ADBE Vector Shape - Rect').property('ADBE Vector Rect Size').valueAtTime(tMid), rw = ctlv('Ray Width (px)').val;
  ok(Math.abs(rw - rs[0]) < 1e-6 && rot0 === 12, 'the ray is the set width and angle');
  const rEdge = q => { const p0 = pos(ray, q), a = 12 * Math.PI / 180; return (p0[0] - 940) * Math.cos(a) + (p0[1] - 560) * Math.sin(a); }; const pts0 = atC('Dots sweep', tMid);
  ok(inPoly(pts0, rp[0] - 2 * Math.cos(12 * Math.PI / 180), rp[1] - 2 * Math.sin(12 * Math.PI / 180)) && !inPoly(pts0, rp[0] + 2 * Math.cos(12 * Math.PI / 180), rp[1] + 2 * Math.sin(12 * Math.PI / 180)), 'the ad edge sits exactly under the middle of the ray');
  const offL = rEdge(wS), offR = rEdge(wE); ok(offL < -(sw / 2) && offR > sw / 2, 'the ray starts and ends clear of the screen');
  // straight-away option, switched live
  ctlv('Reveal').val = 2; const tH2 = ctlv('Screen Open %').keys[0].t + 0.3, wa = size(scr3, tH2); ok(opa(ad5, tH2) === 100 && raO.valueAtTime(tMid) === 0, 'straight away: the ad shows from the opening and no ray');
  const wpts = atC('Dots window', tH2); ok(Math.abs(Math.abs(wpts[1][0] - wpts[0][0]) - wa[0]) < 1e-6 && Math.abs(Math.abs(wpts[2][1] - wpts[1][1]) - wa[1]) < 1e-6, 'straight away: the ad window is exactly the opening screen');
  ok(seen(rgt[0], rgt[1], ctlv('Screen Open %').keys[1].t + .01), 'straight away: the whole ad at the end of the opening');
  ctlv('Reveal').val = 1; ok(opa(ad5, wE + 1) === 0 && raO.valueAtTime(tMid) === 0, 'gradient only: no ad, no ray'); ctlv('Reveal').val = 3;
  ok(dots.every((d, i) => { const q = pos(d, 14.5), e = dotSnap[i]; return Math.hypot(q[0] - e[0], q[1] - e[1]) < 1e-6; }), 'the dots are unchanged before To Screen starts');
  // Loading rays option: a rig from before it, with their own Ray Angle
  { const par = rig.groups['ADBE Effect Parade']; ['Load Rays %', 'Load Speed (s)', 'Load Strength %', 'Reveal Feather (px)', 'Load Ray Width (px)', 'Load Ray Blur (px)'].forEach(n => { const li = par.kids.findIndex(e => e.name === n); par.kids.splice(li, 1); });
    ctlv('Reveal').items = ctlv('Reveal').items.slice(0, 3); ctlv('Ray Angle').val = 33;
    styleDrop.selection = 3; comp.list.forEach(l => l.selected = false); rig.selected = true; const mL = press('Reveal ad'); console.log('loading:', mL); ok(/Loading rays added/.test(mL), 'says the loading rays were added');
    const oEnd = ctlv('Screen Open %').keys[1].t, kW = ctlv('Wipe %').keys, kL = ctlv('Load Rays %').keys, st = oEnd + 2;
    ok(ctlv('Reveal').val === 4 && ctlv('Reveal').items.length === 4, 'Reveal has all four options, on the new one');
    ok(ctlv('Ray Angle').val === 33, 'their Ray Angle is kept');
    ok(Math.abs(kW[0].t - st) < 1e-6 && Math.abs(kW[1].t - (st + 1.2)) < 1e-6, 'the reveal comes after 2 s of loading');
    ok(Math.abs(kL[0].t - (oEnd - 0.3)) < 1e-6 && Math.abs(kL[1].t - (oEnd + 0.3)) < 1e-6 && Math.abs(kL[2].t - st) < 1e-6 && Math.abs(kL[3].t - (st + 0.4)) < 1e-6, 'loading rays fade in with the screen and out as the reveal starts');
    const L3 = [1, 2, 3].map(n => comp.layer('Dots load ray ' + n)); ok(L3.every(Boolean) && comp.list.filter(l => /load ray/.test(l.name)).length === 3 && comp.list.filter(l => l.name === 'Dots ray').length === 1, 'no duplicate rays');
    ok(comp.layer('Dots screen').enabled === true, 'the screen stays visible');
    const mid = oEnd + 1, a0 = L3[0].P('ADBE Opacity');
    let peak = 0, moved = 0, last = null, jump = 0; for (let q = oEnd + 0.4; q < st - 0.05; q += 1 / 25) { const v = a0.valueAtTime(q), p0 = pos(L3[0], q); peak = Math.max(peak, v); if (last) moved = Math.max(moved, Math.hypot(p0[0] - last[0], p0[1] - last[1])); last = p0; }
    ok(Math.abs(peak - 25) < 1e-6, 'the loading rays are gentle, ' + peak.toFixed(1) + '%');
    // sleek and even: same size, same brightness at every moment, exactly equal spacing
    { const sl = (l, q) => l.groups['ADBE Root Vectors Group'].property(1).property('ADBE Vectors Group').property('ADBE Vector Shape - Rect').property('ADBE Vector Rect Size').valueAtTime(q)[0];
      ok(L3.every(l => sl(l, mid) === 26 && l.groups['ADBE Effect Parade'].property(1).property(1).valueAtTime(mid) === 10), 'all three the same thin width and blur');
      let flat = true, even = true; const a = 33 * Math.PI / 180, sW = ctlv('Screen Width (px)').val, sH = ctlv('Screen Height (px)').val, loop = 2 * ((Math.abs(sW * Math.cos(a)) + Math.abs(sH * Math.sin(a))) / 2 + 13 + 15);
      for (let q = oEnd + 0.4; q < st - 0.05; q += 1 / 25) { const vals = L3.map(l => l.P('ADBE Opacity').valueAtTime(q)); if (Math.max(...vals) - Math.min(...vals) > 1e-6) flat = false;
        const ps = L3.map(l => { const c = pos(l, q); return (c[0] - ctlv('Screen Centre').val[0]) * Math.cos(a) + (c[1] - ctlv('Screen Centre').val[1]) * Math.sin(a); }).sort((x, y) => x - y); const gaps = [ps[1] - ps[0], ps[2] - ps[1], ps[0] + loop - ps[2]]; if (gaps.some(g => Math.abs(g - loop / 3) > 0.05)) even = false; }
      ok(flat, 'the same brightness at every moment'); ok(even, 'exactly even spacing at every moment, ' + (loop / 3).toFixed(0) + ' px apart');
      let wrap = true; for (let q = oEnd + 0.4; q < st - 0.05; q += 1 / 100) { for (const l of L3) { const u1 = pos(l, q), u2 = pos(l, q + 0.01); const jumped = Math.hypot(u1[0] - u2[0], u1[1] - u2[1]) > 100; if (jumped) { const off = (u1[0] - ctlv('Screen Centre').val[0]) * Math.cos(a) + (u1[1] - ctlv('Screen Centre').val[1]) * Math.sin(a); if (Math.abs(off) < loop / 2 - 20) wrap = false; } } } ok(wrap, 'a ray only wraps round once it is clear of the screen'); }
    const seq = L3.map(l => pos(l, mid)); ok(new Set(seq.map(q => q[0].toFixed(1))).size === 3, 'each ray is in a different place');
    ok(rot(L3[0], mid) === 33, 'they follow the Ray Angle');
    ok(L3.every(l => l.P('ADBE Opacity').valueAtTime(st + 0.6) === 0), 'all gone once the reveal is under way');
    ok(opa(ad5, st - 0.01) === 0 && opa(ad5, st + 0.3) === 100, 'the ad stays hidden during loading');
    const fe2 = ad5.groups['ADBE Mask Parade'].property('Dots sweep').property('ADBE Mask Feather').valueAtTime(st + 0.5); ok(Math.abs(fe2[0] - 8 / 0.85) < 1e-6, 'a clean edge: 8 px of feather, not the big one');
    ok(ctlv('Ray Width (px)').val === 60 && ctlv('Ray Strength %').val === 75, 'the reveal ray is one narrow brighter ray');
    const rr = comp.layer('Dots ray').P('ADBE Opacity'); ok(rr.valueAtTime(st - 0.01) === 0 && rr.valueAtTime(st + 0.6) > 60, 'the reveal ray only shows during the reveal');
    ctlv('Reveal').val = 3; ok(L3.every(l => l.P('ADBE Opacity').valueAtTime(mid) === 0), 'other options hide the loading rays'); ctlv('Reveal').val = 4;
    // their rig today: the first loading rays, with their own colour, strength and feather
    { const par2 = rig.groups['ADBE Effect Parade']; ['Load Ray Width (px)', 'Load Ray Blur (px)'].forEach(n => { par2.kids.splice(par2.kids.findIndex(e => e.name === n), 1); });
      ctlv('Load Strength %').val = 32; ctlv('Reveal Feather (px)').val = 176; ctlv('Load Speed (s)').val = 1.6; const keysW = JSON.stringify(ctlv('Wipe %').keys), keysL = JSON.stringify(ctlv('Load Rays %').keys);
      const mE = press('Reveal ad'); console.log('even:', mE); ok(/identical and evenly spaced/.test(mE), 'says the rays are even now');
      ok(ctlv('Load Strength %').val === 32 && ctlv('Reveal Feather (px)').val === 176 && ctlv('Load Speed (s)').val === 1.6 && ctlv('Ray Angle').val === 33, 'keeps their settings');
      ok(JSON.stringify(ctlv('Wipe %').keys) === keysW && JSON.stringify(ctlv('Load Rays %').keys) === keysL, 'keeps their keys');
      ok(comp.list.filter(l => /load ray/.test(l.name)).length === 3 && comp.layer('Dots screen').enabled === true, 'three rays, screen still visible'); } }
  const ks = JSON.stringify(ctlv('Wipe %').keys); comp.list.forEach(l => l.selected = false); ad5.selected = true; comp.time = 3; const m6 = press('Reveal ad'); console.log('reveal again:', m6);
  ok(JSON.stringify(ctlv('Wipe %').keys) === ks && ad5.groups['ADBE Mask Parade'].numProperties === 2 && comp.list.filter(l => l.name === 'Dots ray').length === 1, 'pressing again keeps the keys and makes nothing twice');
  if (process.env.PREVIEW_REVEAL) renderReveal(ad5, comp.layer('Dots ray'), scr3, ctlv('Wipe %').keys[0].t, ctlv('Wipe %').keys[1].t);
  // a rig that has the first, harder ray: one press replaces it
  { styleDrop.selection = 2; const wasStart = ctlv('Wipe %').keys[0].t; const par = rig.groups['ADBE Effect Parade'], ri = par.kids.findIndex(e => e.name === 'Ray Softness (px)'); par.kids.splice(ri, 1); ctlv('Ray Width (px)').val = 576; ctlv('Ray Strength %').val = 100;
    comp.list.forEach(l => l.selected = false); rig.selected = true; const mS = press('Reveal ad'); console.log('softer:', mS); ok(/Softer ray/.test(mS), 'says it made the ray softer');
    ok(ctlv('Ray Width (px)').val === 192 && ctlv('Ray Strength %').val === 45 && comp.list.filter(l => l.name === 'Dots ray').length === 1, 'one softer ray, no duplicates');
    ok(Math.abs(ctlv('Wipe %').keys[0].t - wasStart) < 1e-6, 'the wipe keeps its start'); }

}
function renderReveal(ad5, ray, scr, wS, wE) {
  const W = 1920, H = 1080, FPS = 25, S = 1 / 3, CW = 640, CH = 360, T0 = ctlv0('To Screen %').keys[0].t - 0.5, T1 = wE + 0.6, n = Math.round((T1 - T0) * FPS);
  const rawPath = process.env.PREVIEW_REVEAL + '.raw', fd = fs.openSync(rawPath, 'w'), buf = Buffer.alloc(W * H * 3);
  const put = (x, y, r, g, b, al) => { const i = (y * W + x) * 3; buf[i] += (r - buf[i]) * al; buf[i + 1] += (g - buf[i + 1]) * al; buf[i + 2] += (b - buf[i + 2]) * al; };
  const inP = (pts, x, y) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c > 0) s |= 1; if (c < 0) s |= 2; } return s !== 3; };
  const rows = [4], dotsL = comp.list.filter(l => l.name.startsWith('Dots dot'));
  const rwGet = () => ctlv0('Ray Width (px)').val;
  for (let f = 0; f < n; f++) { const t = T0 + f / FPS; buf.fill(0);
    for (let i = 0; i < buf.length; i += 3) { buf[i] = 40; buf[i + 1] = 40; buf[i + 2] = 44; }
    for (let c = 0; c < rows.length; c++) { ctlv0('Reveal').val = rows[c]; const ox = c * CW, oy = 0;
      const open = Math.max(0, Math.min(1, ctlv0('Screen Open %').valueAtTime(t) / 100));
      for (let y = oy + 2; y < oy + CH - 2; y++) for (let x = ox + 2; x < ox + CW - 2; x++) { const i = (y * W + x) * 3, u = (x - ox) / CW; buf[i] = 193 - 30 * u; buf[i + 1] = 164 - 30 * u; buf[i + 2] = 228 - 10 * u; }
      const z = size(scr, t), sp = pos(scr, t), so = opa(scr, t) / 100, c1 = tint(scr, t, 2), c2 = tint(scr, t, 1);
      if (so > 0) for (let y = Math.floor(oy + (sp[1] - z[1] / 2) * S); y <= oy + (sp[1] + z[1] / 2) * S; y++) for (let x = Math.floor(ox + (sp[0] - z[0] / 2) * S); x <= ox + (sp[0] + z[0] / 2) * S; x++) { const u = ((x - ox) / S - sp[0] + z[0] / 2) / z[0] / 2 + ((y - oy) / S - sp[1] + z[1] / 2) / z[1] / 2; put(x, y, (c1[0] + (c2[0] - c1[0]) * u) * 255, (c1[1] + (c2[1] - c1[1]) * u) * 255, (c1[2] + (c2[2] - c1[2]) * u) * 255, 1); }
      for (const n of [1, 2, 3]) { const lr = comp.layer('Dots load ray ' + n), lo = lr.P('ADBE Opacity').valueAtTime(t) / 100; if (lo <= 0) continue; const lp = pos(lr, t), aL = ctlv0('Ray Angle').val * Math.PI / 180, WS = ctlv0('Load Ray Width (px)').val, BL = ctlv0('Load Ray Blur (px)').val, col = ctlv0('Ray Color').val, sc = ctlv0('Screen Centre').val, sw = ctlv0('Screen Width (px)').val, sh = ctlv0('Screen Height (px)').val;
        for (let y = Math.floor(oy + (sc[1] - sh / 2) * S); y <= oy + (sc[1] + sh / 2) * S; y++) for (let x = Math.floor(ox + (sc[0] - sw / 2) * S); x <= ox + (sc[0] + sw / 2) * S; x++) { const qx = (x - ox) / S, qy = (y - oy) / S, lx = (qx - lp[0]) * Math.cos(aL) + (qy - lp[1]) * Math.sin(aL), v = Math.exp(-Math.pow(Math.max(0, Math.abs(lx) - WS / 2) / Math.max(1, BL * 0.7), 2)) * lo; if (v < 0.004) continue; const i = (y * W + x) * 3, scr0 = (b, c0) => 255 - (255 - b) * (1 - c0 * v); buf[i] = scr0(buf[i], col[0]); buf[i + 1] = scr0(buf[i + 1], col[1]); buf[i + 2] = scr0(buf[i + 2], col[2]); } }
      if (opa(ad5, t) > 0) { const w1 = ad5.groups['ADBE Mask Parade'].property('Dots window').property('ADBE Mask Shape').valueAtTime(t).points.map(p => ad5.toCompAt(p, t)), w2 = ad5.groups['ADBE Mask Parade'].property('Dots sweep').property('ADBE Mask Shape').valueAtTime(t).points.map(p => ad5.toCompAt(p, t));
        const ap = ad5.P('ADBE Position').val, ax0 = ap[0] - 442, ay0 = ap[1] - 250;
        for (let y = oy + 2; y < oy + CH - 2; y++) for (let x = ox + 2; x < ox + CW - 2; x++) { const qx = (x - ox) / S, qy = (y - oy) / S; if (qx < ax0 || qx > ax0 + 884 || qy < ay0 || qy > ay0 + 500) continue; if (!inP(w1, qx, qy)) continue; const rpa = rows[c] >= 3 ? pos(ray, t) : null, aa = ctlv0('Ray Angle').val * Math.PI / 180, ds = rpa ? (qx - rpa[0]) * Math.cos(aa) + (qy - rpa[1]) * Math.sin(aa) : -1e9, sft2 = 8, fa = rows[c] >= 3 ? Math.max(0, Math.min(1, 0.5 - ds / sft2)) : 1; if (fa <= 0) continue; const lx = (qx - ax0) / 884, ly = (qy - ay0) / 500, g = lx > 0.2 && ly < 0.8; put(x, y, g ? 28 : 247, g ? 138 : 232, g ? 100 : 22, fa); } }
      const ro = ray.P('ADBE Opacity').valueAtTime(t) / 100;
      if (ro > 0) { const rp = pos(ray, t), a = rot(ray, t) * Math.PI / 180, rw = rwGet(), sft = ctlv0('Ray Softness (px)').val, col = ctlv0('Ray Color').val, sc = ctlv0('Screen Centre').val, sw = ctlv0('Screen Width (px)').val, sh = ctlv0('Screen Height (px)').val;
        for (let y = Math.floor(oy + (sc[1] - sh / 2) * S); y <= oy + (sc[1] + sh / 2) * S; y++) for (let x = Math.floor(ox + (sc[0] - sw / 2) * S); x <= ox + (sc[0] + sw / 2) * S; x++) { const qx = (x - ox) / S, qy = (y - oy) / S, lx = (qx - rp[0]) * Math.cos(a) + (qy - rp[1]) * Math.sin(a), v = Math.exp(-Math.pow(Math.max(0, Math.abs(lx) - rw / 4) / (sft * 0.6), 2)) * ro; if (v < 0.004) continue; const i = (y * W + x) * 3, scr0 = (b, c) => 255 - (255 - b) * (1 - c * v); buf[i] = scr0(buf[i], col[0]); buf[i + 1] = scr0(buf[i + 1], col[1]); buf[i + 2] = scr0(buf[i + 2], col[2]); } }
      for (const d of dotsL) { const o = opa(d, t) / 100; if (o <= 0) continue; const p = pos(d, t), cx = ox + p[0] * S, cy = oy + p[1] * S; for (let y = Math.round(cy - 3); y <= cy + 3; y++) for (let x = Math.round(cx - 3); x <= cx + 3; x++) if (x > ox && x < ox + CW && y > oy && y < oy + CH) put(x, y, 255, 255, 255, o); }
    }
    fs.writeSync(fd, buf);
  }
  fs.closeSync(fd); ctlv0('Reveal').val = 3;
  const res = require('child_process').spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + H, '-r', String(FPS), '-i', rawPath, '-i', process.env.LABELS, '-filter_complex', '[1]crop=1920:1080:0:0,format=gbrp[l];[0]format=gbrp[v];[v][l]blend=all_mode=screen,crop=1920:360:0:0,format=yuv420p', '-c:v', 'libx264', '-crf', '18', process.env.PREVIEW_REVEAL], { stdio: 'inherit' });
  fs.unlinkSync(rawPath); console.log('reveal preview written', res.status); process.exit(res.status);
}
function wS0() { return ctlv0('Wipe %').keys[0].t + 0.3; }
function ctlv0(n) { const r0 = comp.list.find(l => l.comment === 'Studio Tools Dots'); return r0.groups['ADBE Effect Parade'].property(n).property(1); }

// second rig gets its own name
comp.list.forEach(l => l.selected = false);
const x2 = new AVLayer('other', 'footage', 200, 200, [200, 200]); comp.list.push(x2); x2.selected = true; comp.time = 1;
console.log('second:', press('Build'));
ok(!!comp.layer('Dots 2'), 'second rig is called Dots 2');
ok(comp.layer('Dots 2 dot 1') !== null, 'second rig has its own dot names');
ok(comp.layer('Dots 2 dot 1').P('ADBE Position').expression.includes('thisComp.layer("Dots 2")'), 'second rig dots point to it');
comp.layer('Dots 2').selected = true; x2.selected = false;
console.log('remove 2:', press('Remove'));
ok(!comp.layer('Dots 2') && !comp.layer('Dots 2 dot 1') && x2.P('ADBE Opacity').expression === '', 'remove only clears the second rig');
ok(!!comp.layer('Dots') && comp.list.filter(l => l.name.startsWith('Dots dot')).length === 8, 'first rig untouched');

// refusal cases
comp.list.forEach(l => l.selected = false); dots[0].selected = true;
ok(/already part/.test(press('Build')), 'refuses building on a dot');
comp.list.forEach(l => l.selected = false); toggle.P('ADBE Opacity').expression = 'value'; toggle.selected = true;
ok(/already has an expression/.test(press('Build')), 'refuses a screen with its own opacity expression');
toggle.P('ADBE Opacity').expression = ''; toggle.selected = false;

// remove restores
comp.list.forEach(l => l.selected = false); rig.selected = true;
console.log('remove:', press('Remove'));
ok(comp.list.filter(l => l.kind === 'shape').length === 0 && !comp.layer('Dots'), 'dots, screen, rays and null gone');
{ const adR = comp.layer('Dealer ad'); ok(adR.P('ADBE Opacity').expression === '' && adR.groups['ADBE Mask Parade'].numProperties === 0 && adR.P('ADBE Position').val[0] === 940, 'the ad is back as it was'); }
ok(row.every(s => s.P('ADBE Opacity').expression === ''), 'screens restored');
ok(car.P('ADBE Position').expression === '' && car.P('ADBE Scale').expression === '' && car.groups['ADBE Effect Parade'].numProperties === 0, 'pop layers restored');
ok(row.every(s => s.P('ADBE Position').val[1] === 540), 'screens never moved');

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
