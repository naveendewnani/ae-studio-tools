// Runs the real Match Cut panel against the mock After Effects from ../dots/dots_test.js.
const fs = require('fs'), path = require('path');
global.require = require;
let mock = fs.readFileSync(path.join(__dirname, '../dots/dots_test.js'), 'utf8');
mock = mock.slice(0, mock.indexOf('// ---------- scene'));
mock = mock.replace("String(text).startsWith('Select the screens')", "String(text).startsWith('Put the playhead')");
const body = String.raw`
global.PropertyValueType = { ThreeD: 'three', TwoD: 'two', OneD: 'one', TwoD_SPATIAL: 'twoS', ThreeD_SPATIAL: 'threeS' };
Prop.prototype.setSpatialAutoBezierAtKey = function () {}; Prop.prototype.setSpatialContinuousAtKey = function () {}; Prop.prototype.setSpatialTangentsAtKey = function (i, a, b) { this.keys[i - 1].flat = a.concat(b).every(v => v === 0); };
// keep the eases the panel asks for, and read vectors between keys
const origEase = Prop.prototype.setTemporalEaseAtKey;
Prop.prototype.setTemporalEaseAtKey = function (i, inn, out) { this.keys[i - 1].inE = inn; this.keys[i - 1].outE = out; };
Prop.prototype.setInterpolationTypeAtKey = function (i, inT, outT) { this.keys[i - 1].outT = outT; };
global.KeyframeInterpolationType = { LINEAR: 'linear', BEZIER: 'bezier', HOLD: 'hold' };
Prop.prototype.raw = function (t) { if (!this.keys.length) return this.val; const K = this.keys; if (t <= K[0].t) return K[0].v; const L = K[K.length - 1]; if (t >= L.t) return L.v; for (let i = 0; i < K.length - 1; i++) { const a = K[i], b = K[i + 1]; if (t < b.t) { if (a.outT === 'hold') return a.v; const f = (t - a.t) / (b.t - a.t); return Array.isArray(a.v) ? a.v.map((v, n) => v + (b.v[n] - v) * f) : a.v + (b.v - a.v) * f; } } };
const toC = Layer.prototype.toCompAt; Layer.prototype.toCompAt = function (q, t) { const here = toC.call(this, q, t); return this.parent ? this.parent.toCompAt(here, t) : here; };
global.CameraLayer = CameraLayer; global.LightLayer = LightLayer;
$.global.__MATCHCUT_HOST = host;
(0, eval)(fs.readFileSync(path.join(__dirname, 'MatchCut_Panel.jsx'), 'utf8'));
function press(n) { buttons[n].onClick(); return statusBox.text; }
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

// their comp as far as the screenshots show: a pill under one null, keyed small to big and back; ads under another; a background
const F = 1 / 30; comp.frameDuration = F;
function nul(name, pos, scl) { const n = new AVLayer(name, 'null', 100, 100, pos, scl); n.P('ADBE Position').propertyValueType = 'twoS'; n.P('ADBE Scale').propertyValueType = 'three'; return n; }
const pillN = nul('Ellipse 12 +9 Null', [965, 170], [193, 193, 100]), adsN = nul('FR ads Null', [960, 500], [100, 100, 100]);
const pill = new AVLayer('Ellipse 12', 'footage', 154, 60, [50, 50]), ad1 = new AVLayer('Frame 1', 'footage', 520, 295, [-540, 0]), ad2 = new AVLayer('Frame 2', 'footage', 520, 295, [50, 0]);
pill.parent = pillN; ad1.parent = adsN; ad2.parent = adsN;
const bg = new AVLayer('Background', 'footage', 1920, 1080, [960, 540]);
// clutter that must be left alone: a hidden layer, one with no opacity, a rig null with nothing showing, one not on yet
const off = new AVLayer('Switched off', 'footage', 300, 300, [100, 100]); off.enabled = false; const zero = new AVLayer('Dots ray', 'footage', 300, 300, [100, 100]); zero.P('ADBE Opacity').val = 0; const rig = nul('Line', [960, 540], [100, 100, 100]); const later = new AVLayer('Later', 'footage', 300, 300, [100, 100]); later.activeFrom = 12;
comp.list.push(pill, pillN, ad1, ad2, adsN, off, zero, rig, later, bg);
for (const l of [bg, off, zero, later]) { l.P('ADBE Scale').propertyValueType = 'three'; l.P('ADBE Position').propertyValueType = 'twoS'; }
const P = pillN.P('ADBE Position'), S = pillN.P('ADBE Scale');
const seed = (prop, t, v) => { prop.keys.push({ t, v }); };
seed(S, 5.9, [193, 193, 100]); seed(P, 5.9, [965, 170]); seed(S, 6.7, [866, 866, 100]); seed(P, 6.7, [965, 551]); seed(S, 7.6, [866, 866, 100]); seed(P, 7.6, [965, 551]); seed(S, 8.25, [193, 193, 100]); seed(P, 8.25, [965, 170]);
for (const l of [ad1, ad2, adsN]) { l.outPoint = 7; }
const bgBefore = JSON.stringify([bg.P('ADBE Position').val, bg.P('ADBE Position').keys, bg.outPoint]);

comp.time = 3; ok(/Click just the object/.test(press('Set object')), 'asks for the object with nothing selected');
pill.selected = true; ok(/no Scale keys either side/.test(press('Set object')), 'says when the playhead is not between its keys');
comp.time = 6.2; const m1 = press('Set object'); console.log('set:', m1); ok(/top null "Ellipse 12 \+9 Null"/.test(m1), 'finds the top null itself');
// their case: the pill's own smooth zoom stays, and the scene follows it
function allU(u, o = []) { o.push(u); u.children.forEach(c => allU(c, o)); return o; }
const keepBox = allU(host).find(u => u.type === 'checkbox'); ok(!!keepBox, 'there is a keep checkbox'); keepBox.value = true;
{ const before = JSON.stringify([S.keys, P.keys]); const mK = press('Build match cut'); console.log('keep:', mK); ok(/is kept and the scene follows/.test(mK), 'says the zoom is kept');
  ok(JSON.stringify([S.keys, P.keys]) === before, 'the pill keys are not touched at all');
  const aS = adsN.P('ADBE Scale'), aP = adsN.P('ADBE Position'); ok(aS.keys.length === 0 && aP.keys.length === 0, 'no keys added to the scene');
  const k0 = 5.9, cut = k0 + 10 * F; const pm = [77, 30]; let locked = true, even = true;
  for (let q = k0; q < cut; q += F / 2) { const z = S.valueAtTime(q)[0] / 193, sa = aS.valueAtTime(q); if (Math.abs(sa[0] - 100 * z) > 1e-6 || Math.abs(sa[0] - sa[1]) > 1e-9) even = false;
    const C0 = pill.toCompAt(pm, k0), Cq = pill.toCompAt(pm, q), pa = aP.valueAtTime(q), under = [pa[0] + (C0[0] - 960) * z, pa[1] + (C0[1] - 500) * z]; if (Math.hypot(under[0] - Cq[0], under[1] - Cq[1]) > 1e-6) locked = false; }
  ok(even, 'the scene zooms exactly with the pill, on every frame, never stretched'); ok(locked, 'the spot under the pill stays under the pill, on every frame');
  ok(adsN.outPoint < 7 && Math.abs(ad1.outPoint - cut) < 1e-9 && Math.abs(ad2.outPoint - cut) < 1e-9, 'the scene ends 10 frames in'); ok(pill.outPoint === 30, 'the pill carries on');
  const bS = bg.P('ADBE Scale'); ok(bS.keys.length === 0 && Math.abs(bS.valueAtTime(6.7)[0] - 100 * 866 / 193) < 1e-6 && Math.abs(bS.valueAtTime(8.5)[0] - 100) < 1e-6, 'the background follows too, and comes back with the pill');
  ok(bg.P('ADBE Position').expression === '', 'the background never moves'); ok(bg.outPoint === 30, 'and stays on');
  // retiming their keys retimes the scene
  const K1 = S.keys[1], t1o = K1.t; K1.t = 6.3; ok(Math.abs(aS.valueAtTime(6.2)[0] - 100 * S.valueAtTime(6.2)[0] / 193) < 1e-6 && S.valueAtTime(6.2)[0] !== 193, 'retiming their keys retimes the scene'); K1.t = t1o;
  for (const l of [adsN, bg]) { l.P('ADBE Scale').expression = ''; l.P('ADBE Position').expression = ''; } for (const l of [ad1, ad2, adsN]) l.outPoint = 7; }
keepBox.value = false;
Layer.prototype.duplicate = function () { const c = new AVLayer(this.name + ' 2', this.kind, this.w, this.h, [0, 0], [100, 100, 100]); c.anchor = this.anchor; c.parent = this.parent; c.inPoint = this.inPoint; c.outPoint = this.outPoint; for (const n of ['ADBE Position', 'ADBE Scale', 'ADBE Rotate Z', 'ADBE Opacity']) { const a = this.P(n), b = c.P(n); b.val = a.val; b.keys = JSON.parse(JSON.stringify(a.keys)); b.expression = a.expression; b.propertyValueType = a.propertyValueType; } comp.list.splice(comp.list.indexOf(this), 0, c); return c; };
Layer.prototype.setParentWithJump = function (l) { this.parent = l; };
const near = (a, b) => Math.abs(a - b) < 1e-6;
const t0 = 5.9, tc = t0 + 10 * F, t1 = tc + 20 * F, Z = 866 / 193;
const pk = e => { const x1 = e / 100, h = 0.001; let b = 0; for (let i = 1; i < 2000; i++) { const q = i / 2000, dx = 6 * (1 - q) * q * (1 - h - x1) + 3 * (1 - q) * (1 - q) * x1 + 3 * q * q * h, dy = 6 * (1 - q) * q * (1 - h) + 3 * q * q * h; if (dx > 0 && dy / dx > b) b = dy / dx; } return b; };
const rA = pk(90) / 10, rB = pk(97) / 20, U = rB / (rA + rB), zc = 1 + (Z - 1) * U;
const m2 = press('Build match cut'); console.log('build:', m2);
const nA = comp.layer('Ellipse 12 +9 Null 0-10'), pA = comp.layer('Ellipse 12 0-10');
ok(!!nA && !!pA, 'the pill and its null are split into a first set');
ok(near(nA.outPoint, tc) && near(pA.outPoint, tc), 'the first set ends at the cut'); ok(near(pillN.inPoint, tc) && near(pill.inPoint, tc), 'the original layers start at the cut'); ok(pill.outPoint === 30 && pillN.outPoint === 30, 'and carry on');
ok(pA.parent === nA && pill.parent === pillN, 'each pill part hangs off its own null');
const SA = nA.P('ADBE Scale'), PA = nA.P('ADBE Position');
ok(SA.keys.length === 2 && near(SA.keys[0].t, t0) && near(SA.keys[1].t, tc), 'first set: one pair of keys, frames 0 to 10');
ok(near(S.keys[0].t, tc) && near(S.keys[1].t, t1) && near(S.keys[2].t, 7.6) && near(S.keys[3].t, 8.25) && S.keys.length === 4, 'second set: one pair, frames 10 to 30, and its later keys untouched');
ok(near(SA.keys[1].v[0], S.keys[0].v[0]) && near(PA.keys[1].v[0], P.keys[0].v[0]) && near(PA.keys[1].v[1], P.keys[0].v[1]), 'last key of one and first key of the other share a place, scale and position');
ok(near(SA.keys[1].v[0], 193 * zc) && near(S.keys[1].v[0], 866) && near(P.keys[1].v[1], 551), 'from small, ' + (zc * 100).toFixed(0) + '% at the cut, to the big size they already had');
{ const a = pA.toCompAt([77, 30], tc), b = pill.toCompAt([77, 30], tc); ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, 'the two pills line up exactly on the cut frame'); }
ok(SA.keys[0].outE[0].b === 90 && SA.keys[0].outE[0].a === 0 && SA.keys[1].inE[0].b === 0.1, 'first set: flat 90 into a spike, on their curve'); ok(S.keys[0].outE[0].b === 0.1 && S.keys[1].inE[0].b === 97 && S.keys[1].inE[0].a === 0, 'second set: a spike into a flat 97');
ok(PA.keys[0].outE[0].b === 90 && P.keys[1].inE[0].b === 97 && PA.keys[0].outE.length === 1 && SA.keys[0].outE.length === 3, 'position has the same curves');
{ const rateIn = pk(90) * (SA.keys[1].v[0] - SA.keys[0].v[0]) / (tc - t0), rateOut = pk(97) * (S.keys[1].v[0] - S.keys[0].v[0]) / (t1 - tc); ok(Math.abs(rateIn - rateOut) < 1e-6, 'speed carries through the cut: ' + rateIn.toFixed(0) + ' %/s both sides'); }
const adS = adsN.P('ADBE Scale'), adP = adsN.P('ADBE Position');
ok(adS.keys.length === 2 && near(adS.keys[1].v[0], 100 * zc) && near(adS.keys[1].t, tc), 'a separate scene null zooms the same amount');
ok(near(ad1.outPoint, tc) && near(ad2.outPoint, tc) && near(adsN.outPoint, tc), 'and ends at the cut');
{ const K = bg.P('ADBE Scale').keys; ok(K.length === 5 && near(K[1].v[0], 100 * zc) && near(K[1].t, tc) && near(K[2].v[0], 100 * Z) && near(K[2].t, t1) && near(K[4].v[0], 100), 'the background stays one layer through the cut, and comes back with the pill'); ok(bg.outPoint === 30 && bg.P('ADBE Position').keys.length === 0, 'it stays on and never moves'); }
ok(off.P('ADBE Scale').keys.length === 0 && zero.outPoint === 30 && later.outPoint === 30 && rig.outPoint === 30, 'hidden, invisible and later layers are left alone');
ok(/does the first 10 frames with 1 copied layer/.test(m2) && /does the next 20/.test(m2), 'the message says what it did');

// their comp as it really is: everything hangs off the pill's null, with several pill parts
{ const part2 = new AVLayer('FR text', 'footage', 40, 20, [20, 20]); part2.parent = pill; const part3 = new AVLayer('Knob', 'footage', 40, 20, [90, 20]); part3.parent = pillN;
  for (const l of [nA, pA]) comp.list.splice(comp.list.indexOf(l), 1); comp.list.push(part2, part3);
  S.keys = [{ t: 5.87, v: [150, 150, 100] }, { t: 6.7, v: [662, 662, 100] }, { t: 7.6, v: [662, 662, 100] }, { t: 8.25, v: [150, 150, 100] }]; P.keys = [{ t: 5.87, v: [965, 170] }, { t: 6.7, v: [998, 521] }, { t: 7.6, v: [998, 521] }, { t: 8.25, v: [965, 170] }];
  for (const l of [adsN, bg]) { l.P('ADBE Scale').keys = []; l.P('ADBE Position').keys = []; l.parent = pillN; } for (const l of [ad1, ad2, adsN]) { l.outPoint = 7; } for (const l of [pill, pillN]) l.inPoint = 0;
  comp.list.forEach(l => l.selected = false); comp.time = 6.1; keepBox.value = true; const before = JSON.stringify(S.keys), layers = comp.list.length;
  const m3 = press('Build match cut'); console.log('all under:', m3); ok(/already hangs off/.test(m3) && JSON.stringify(S.keys) === before && comp.list.length === layers, 'with Keep on it says so and changes nothing');
  keepBox.value = false; const cut2 = 5.87 + 10 * F; adsN.selected = true; const m5 = press('Build match cut'); console.log('split:', m5);
  ok(near(ad1.outPoint, cut2) && near(ad2.outPoint, cut2) && near(adsN.outPoint, cut2), 'the clicked ads end at the cut, with no copies');
  const N2 = comp.layer('Ellipse 12 +9 Null 0-10'); ok(adsN.parent === N2, 'and go with the first set, so they make the first move');
  ok(!comp.layer('FR ads Null 0-10') && !comp.layer('Frame 1 0-10'), 'they are not doubled');
  const p2 = comp.layer('Ellipse 12 0-10'), t2 = comp.layer('FR text 0-10'), k2 = comp.layer('Knob 0-10'); ok(!!p2 && !!t2 && !!k2, 'every pill part is split');
  ok(p2.parent === N2 && k2.parent === N2 && t2.parent === p2, 'copies keep the same family, on the first null'); ok(pill.parent === pillN && part2.parent === pill && part3.parent === pillN, 'the originals keep theirs');
  ok(near(part2.inPoint, cut2) && near(part3.inPoint, cut2) && near(t2.outPoint, cut2) && near(k2.outPoint, cut2), 'each part: first copy ends at the cut, original starts there');
  ok(N2.P('ADBE Scale').keys.length === 2 && S.keys.length === 4 && S.keys[1].v[0] === 662 && S.keys[2].t === 7.6, 'one pair on each null, their big size and later keys kept'); }
console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed'); process.exit(fails ? 1 : 0);
`;
eval(mock + body);
