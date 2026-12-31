// Runs the real Line panel against the mock After Effects from ../dots/dots_test.js.
// `node line_test.js` tests it; `PREVIEW=out.mp4 node line_test.js` also renders it.
const fs = require('fs'), path = require('path');
global.require = require;
let mock = fs.readFileSync(path.join(__dirname, '../dots/dots_test.js'), 'utf8');
mock = mock.slice(0, mock.indexOf('// ---------- scene'));
mock = mock.replace("String(text).startsWith('Select the screens')", "String(text).startsWith('Select every layer')");
const body = String.raw`
$.global.__LINE_HOST = host;
(0, eval)(fs.readFileSync(path.join(__dirname, 'Line_Panel.jsx'), 'utf8'));
function press(n) { buttons[n].onClick(); return statusBox.text; }
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

// their scene: the ad and the gradient screen behind it, centred; a background; a logo lockup
const bg = new AVLayer('bg', 'footage', 1920, 1080, [960, 540]);
const screen = new AVLayer('Dots screen', 'shape', 883, 497, [960, 540]); screen.anchor = [441.5, 248.5];
const posX = screen.P('ADBE Position'); posX.expression = '// their own\n[960, 540];';
const ad = new AVLayer('Ad', 'footage', 315, 177, [960, 540], [283, 283]);
const logo = new AVLayer('Logo lockup', 'footage', 600, 80, [960, 540]);
comp.list.push(logo, ad, screen, bg);
// what they selected too: the Dots loading rays, very long, not showing at this point
const ray1 = new AVLayer('Dots load ray 1', 'shape', 300, 6000, [960, 540]); ray1.anchor = [150, 3000]; ray1.P('ADBE Opacity').val = 0; comp.list.push(ray1);
// the Dots masks on the ad, fixed to the screen's size
const dw = ad.groups['ADBE Mask Parade'].addProperty('ADBE Mask Atom'); dw.name = 'Dots window'; dw.property('ADBE Mask Shape').val = { points: [[0, 0], [315, 0], [315, 177], [0, 177]] };
const f = 1 / 30, T = 20;
ok(/Select every layer/.test(press('Collapse to line')), 'asks for the scene when nothing is selected');
ad.selected = screen.selected = ray1.selected = true; comp.time = T;
const m1 = press('Collapse to line'); console.log('collapse:', m1);
const rig = comp.list.find(l => l.comment === 'Studio Tools Line'), line = comp.layer('Line line');
const c = n => rig.groups['ADBE Effect Parade'].property(n).property(1);
const sc = (l, t) => l.P('ADBE Scale').valueAtTime(t), ps = (l, t) => l.P('ADBE Position').valueAtTime(t), op = (l, t) => l.P('ADBE Opacity').valueAtTime(t);
const rect = l => l.groups['ADBE Root Vectors Group'].property(1).property('ADBE Vectors Group').property('ADBE Vector Shape - Rect').property('ADBE Vector Rect Size');
ok(!!rig && !!line, 'makes a null and a line');
ok(comp.list.indexOf(line) < comp.list.indexOf(ad) && comp.list.indexOf(line) < comp.list.indexOf(screen), 'the line is above the scene');
ok(Math.abs(c('Line Y').val - 540) < 0.01, 'the line starts at the middle of the scene');
ok(op(line, T - f) === 0, 'no line before the keys');
const E = T + 1 + 0.01;
// never squashed: the picture keeps its scale and place, only a window closes on it
const win = (l, t) => l.groups['ADBE Mask Parade'].property('Line close').property('ADBE Mask Shape').valueAtTime(t).points.map(p => l.toCompAt(p, t));
const wh = (l, t) => { const q = win(l, t); return [q[0][1], q[2][1]]; };
ok([T, T + 0.2, T + 0.4, T + 0.6, T + 0.8, E].every(q => Math.abs(sc(ad, q)[0] - sc(ad, q)[1]) < 1e-9 && ps(ad, q)[0] === 960 && ps(ad, q)[1] === 540), 'the picture is never stretched: same zoom both ways, centred');
ok(sc(ad, T - f)[0] === 283, 'no zoom before the keys');
{ const adW = q => 315 * sc(ad, q)[0] / 100; ok(Math.abs(adW(E) - 1920) < 0.01, 'the picture ends exactly the frame width, ' + adW(E).toFixed(0) + ' px');
  let same = true, last = 0, up = true; for (let q = T + f; q < E; q += f) { if (Math.abs(rect(line).valueAtTime(q)[0] - adW(q)) > 0.5) same = false; if (adW(q) < last) up = false; last = adW(q); } ok(same, 'the solid is always exactly as wide as the picture'); ok(up, 'and it only ever widens'); }
const dwx = dw.property('ADBE Mask Offset'); ok(dwx.valueAtTime(T - f) === 0 && dwx.valueAtTime(T + 0.1) === 8000, 'the Dots masks open up so they cannot cut the zoom, and only once it starts');
ok(ad.groups['ADBE Mask Parade'].property('Line close').property('ADBE Mask Offset').expression === '', 'its own closing mask does not');
{ const atOp = q => op(line, q); const k0 = c('Collapse %').keys; let firstSolid = null; for (let q = T; q < E; q += f / 2) { if (atOp(q) > 1 && firstSolid === null) firstSolid = q; } const w = wh(ad, firstSolid); console.log('solid starts when the crop is ' + (w[1] - w[0]).toFixed(0) + ' px tall'); ok(w[1] - w[0] < 110, 'the solid only comes in once it is nearly a line'); ok(atOp(T + 0.5) === 0, 'all picture until then'); ok(atOp(E) === 100, 'solid at the end'); }
{ const w0 = wh(ad, T - f), full = 177 * 2.83; ok(Math.abs(w0[0] - (540 - full / 2)) < 0.5 && Math.abs(w0[1] - (540 + full / 2)) < 0.5, 'the window starts exactly on the scene, so nothing is cut before it starts');
  const w1 = wh(ad, E); ok(Math.abs(w1[0] - 540) < 1e-6 && Math.abs(w1[1] - 540) < 1e-6, 'and closes completely on the middle');
  const ws = wh(screen, T + 0.5), wa = wh(ad, T + 0.5); ok(Math.abs(ws[0] - wa[0]) < 1e-6 && Math.abs(ws[1] - wa[1]) < 1e-6, 'both layers close together');
  let prev = Infinity, down = true, maxJ = 0, last = null; for (let q = T; q < E; q += f) { const h = wh(ad, q); const hh = h[1] - h[0]; if (hh > prev + 1e-6) down = false; prev = hh; if (last !== null) maxJ = Math.max(maxJ, Math.abs(hh - last)); last = hh; } ok(down, 'it only ever closes');
  console.log('close: largest change per frame ' + maxJ.toFixed(1) + ' px of height'); }
ok(ad.groups['ADBE Mask Parade'].property('Line close').maskMode === 'intersect', 'the mask works with the masks already there');
// one shape, not a line coming in: the band's edges are the window's edges, and it only ever widens
c('Line Zoom %').val = 0; ok(Math.abs(sc(ad, E)[0] - 283) < 1e-9, 'Line Zoom 0 keeps the picture its own width'); c('Line Zoom %').val = 100;
{ let same = true, wider = true, lastW = 0, fromAd = rect(line).valueAtTime(T + 1e-4)[0]; for (let q = T + f; q < E; q += f) { const w = wh(ad, q), r0 = rect(line).valueAtTime(q), lp = ps(line, q)[1], hb = Math.max(4, w[1] - w[0]); if (Math.abs(r0[1] - hb) > 1e-6 || Math.abs(lp - 540) > 1e-6) same = false; if (r0[0] < lastW - 1e-6) wider = false; lastW = r0[0]; }
  ok(same, 'the band keeps the same top and bottom as the closing picture all the way'); ok(wider, 'it only ever widens'); ok(Math.abs(fromAd - 891.45) < 1, 'it starts exactly the width of the picture, ' + fromAd.toFixed(0) + ' px');
  const kk = c('Collapse %').keys; kk.forEach(k => { k.lin = true; }); const a = rect(line).valueAtTime(T + 0.2)[0], b = rect(line).valueAtTime(T + 0.4)[0], d = rect(line).valueAtTime(T + 0.6)[0]; const h1 = wh(ad, T + 0.2), h2 = wh(ad, T + 0.4), h3 = wh(ad, T + 0.6);
  ok(Math.abs((b - a) - (d - b)) < 1e-6 && Math.abs((h2[1] - h2[0]) - (h1[1] - h1[0]) - ((h3[1] - h3[0]) - (h2[1] - h2[0]))) < 1e-6, 'an even graph gives an even move: no easing built in'); kk.forEach(k => { delete k.lin; }); }
ok(Math.abs(rect(line).valueAtTime(E)[0] - 1920) < 1e-6 && rect(line).valueAtTime(E)[1] === 4 && op(line, E) === 100, 'the line ends across the whole frame, 4 px thick');
ok(ps(line, E)[0] === 960 && ps(line, E)[1] === 540, 'centred on the line position');
for (const q of [0.3, 0.5, 0.7, 0.85]) { const w = wh(ad, T + q); console.log('at ' + q + ' s: window ' + (w[1] - w[0]).toFixed(0) + ' px tall, line ' + rect(line).valueAtTime(T + q)[0].toFixed(0) + ' px wide, opacity ' + op(line, T + q).toFixed(0)); }
ok(screen.P('ADBE Position').expression.startsWith('// their own'), 'a layer with its own position expression keeps it');

ok(wh(ray1, T - f)[1] - wh(ray1, T - f)[0] < 510, 'a long hidden ray does not make the scene taller');
ok(!!ray1.groups['ADBE Mask Parade'].property('Line close'), 'but it still closes with the scene');
// the logo
comp.list.forEach(l => l.selected = false); logo.selected = true; comp.time = T + 3;
const m2 = press('Reveal logo'); console.log('reveal:', m2);
const R = c('Reveal %').keys, O = c('Line Out %').keys, Rs = R[0].t, Re = R[1].t;
ok(Math.abs(Rs - (T + 1.1)) < 1e-6 && Math.abs(Re - Rs - 1) < 1e-6, 'the reveal starts just after the collapse');
ok(Math.abs(O[0].t - (Re + 0.25)) < 1e-6 && Math.abs(O[1].t - O[0].t - 0.5) < 1e-6, 'the line closes just after the reveal');
ok(comp.list.indexOf(logo) > comp.list.indexOf(line) && comp.list.indexOf(logo) < comp.list.indexOf(ad), 'the logo is under the line and above the scene');
const clip = t => logo.groups['ADBE Mask Parade'].property('Line clip').property('ADBE Mask Shape').valueAtTime(t).points.map(p => logo.toCompAt(p, t));
const lineAt = t => ps(line, t)[1], logoTop = t => ps(logo, t)[1] - 40, logoBot = t => ps(logo, t)[1] + 40;
ok(Math.abs(c('Logo Rise (px)').val - 42) < 0.01, 'Logo Rise is on the null, just enough to start behind the line: ' + c('Logo Rise (px)').val);
ok(op(logo, Rs - f) === 0, 'the logo is hidden before the reveal');
ok(logoTop(Rs + 1e-4) >= lineAt(Rs + 1e-4) - 0.1, 'the whole logo starts behind the line');
ok(Math.abs(ps(logo, Re + 0.01)[1] - 540) < 1e-6 && op(logo, Re + 0.01) === 100, 'the logo lands exactly where it was placed');
ok(Math.abs(c('Line Travel (px)').val - 302) < 1, 'the line travels 28% of the height, as in Figma');
ok(Math.abs(lineAt(Re + 0.01) - (540 + c('Line Travel (px)').val)) < 1e-6 && logoBot(Re + 0.01) < lineAt(Re + 0.01), 'the line ends below the logo');
const cl1 = clip(Rs + 0.5); ok(Math.abs(cl1[2][1] - lineAt(Rs + 0.5)) < 1e-6, 'the logo is cut exactly along the line');
ok(Math.abs(rect(line).valueAtTime(O[1].t + 0.01)[0]) < 1e-6, 'the line closes up completely');
ok(rect(line).valueAtTime(Re + 0.1)[0] === 1920, 'and only after the reveal');
const ks = JSON.stringify(R); comp.list.forEach(l => l.selected = false); comp.time = 2; const m3 = press('Reveal logo'); ok(JSON.stringify(c('Reveal %').keys) === ks && /Select the logo/.test(m3), 'pressing with nothing selected changes nothing');
let acc = 0; for (let t = T; t < O[1].t + 0.1; t += f) { const a = lineAt(t), b = lineAt(t + f), d = lineAt(t + 2 * f); acc = Math.max(acc, Math.abs(d - 2 * b + a)); }
console.log('line: largest change of speed ' + acc.toFixed(1) + ' px/frame');

if (process.env.PREVIEW) {
  const W = 1280, H = 720, S = W / 1920, FPS = 30, T0 = T - 0.4, T1 = O[1].t + 0.6, n = Math.round((T1 - T0) * FPS), raw = process.env.PREVIEW + '.raw', fd = fs.openSync(raw, 'w'), buf = Buffer.alloc(W * H * 3);
  const put = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; };
  for (let k = 0; k < n; k++) { const t = T0 + k / FPS;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x + y) / (W + H), wh = Math.max(0, Math.min(1, (t - T) / 1)); put(x, y, 215 + 40 * wh - 20 * u * (1 - wh), 195 + 60 * wh - 20 * u * (1 - wh), 240 + 15 * wh); }
    const zz = sc(ad, t)[0] / 283, aw = 891 * S * zz, ah = 501 * S * zz, cx = W / 2, cy = 540 * S, wn = wh(ad, t);
    for (let y = Math.round(cy - ah / 2); y < cy + ah / 2; y++) { if (y / S < wn[0] || y / S > wn[1] || wn[1] - wn[0] < 0.01) continue; for (let x = Math.round(cx - aw / 2); x < cx + aw / 2; x++) { const lx = (x - cx + aw / 2) / aw, ly = (y - cy + ah / 2) / ah, g = lx > 0.2 && ly < 0.8; put(x, y, g ? 28 : 247, g ? 138 : 232, g ? 100 : 22); } }
    if (op(logo, t) > 0) { const lp = ps(logo, t), ly = lineAt(t); for (let y = Math.round((lp[1] - 40) * S); y < (lp[1] + 40) * S; y++) { if (y / S > ly) continue; for (let x = Math.round((lp[0] - 300) * S); x < (lp[0] + 300) * S; x++) { const gap = Math.abs(x / S - 960) < 40; if (!gap) put(x, y, 30, 15, 70); } } }
    const lo = op(line, t) / 100; if (lo > 0 && rect(line).valueAtTime(t)[0] > 0) { const rs = rect(line).valueAtTime(t), lp = ps(line, t); for (let y = Math.round((lp[1] - rs[1] / 2) * S); y <= (lp[1] + rs[1] / 2) * S; y++) for (let x = Math.round((lp[0] - rs[0] / 2) * S); x < (lp[0] + rs[0] / 2) * S; x++) { const i = (y * W + x) * 3; if (i >= 0 && i < buf.length - 2) { buf[i] += (42 - buf[i]) * lo; buf[i + 1] += (14 - buf[i + 1]) * lo; buf[i + 2] += (122 - buf[i + 2]) * lo; } } }
    fs.writeSync(fd, buf);
  }
  fs.closeSync(fd);
  const res = require('child_process').spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + H, '-r', String(FPS), '-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', process.env.PREVIEW], { stdio: 'inherit' });
  fs.unlinkSync(raw); console.log('preview written', res.status);
}

// a rig from the first version, which squashed: one press converts it and keeps the timing
{ const rm0 = n => { const pr = ad.groups['ADBE Mask Parade']; pr.kids.splice(pr.kids.findIndex(e => e.name === n), 1); const pr2 = screen.groups['ADBE Mask Parade']; pr2.kids.splice(pr2.kids.findIndex(e => e.name === n), 1); const pr3 = ray1.groups['ADBE Mask Parade']; pr3.kids.splice(pr3.kids.findIndex(e => e.name === n), 1); }; rm0('Line close');
  const oldS = '// Studio Tools Line: scene. old\nvar r = thisComp.layer("Line");\nvalue;'; ad.P('ADBE Scale').expression = oldS; ad.P('ADBE Position').expression = oldS; screen.P('ADBE Scale').expression = oldS; ray1.P('ADBE Scale').expression = oldS;
  const lg = line.groups['ADBE Root Vectors Group'].property(1).property('ADBE Vectors Group').property('ADBE Vector Shape - Rect').property('ADBE Vector Rect Size'); line.P('ADBE Opacity').expression = line.P('ADBE Opacity').expression.split('c - 0.8').join('c - 0.1');
  const keys = c('Collapse %').keys.map(k => k.t), mC = press('Collapse to line'); console.log('convert:', mC); ok(/crops and zooms/.test(mC), 'says the rig was converted');
  ok(Math.abs(wh(ad, T - f)[1] - wh(ad, T - f)[0] - 177 * 2.83) < 1, 'converting measures only what is showing too');
  ok(/var z = /.test(ad.P('ADBE Scale').expression) && /var z = /.test(screen.P('ADBE Scale').expression), 'the squash is gone, replaced by an even zoom');
  ok(!!ad.groups['ADBE Mask Parade'].property('Line close') && !!screen.groups['ADBE Mask Parade'].property('Line close'), 'both layers get the closing mask');
  ok(screen.P('ADBE Position').expression.startsWith('// their own'), 'their own position expression is untouched');
  ok(c('Collapse %').keys[0].t === keys[0] && c('Collapse %').keys[1].t === keys[1] && c('Collapse %').keys[0].infOut === 55, 'same timing, smoother curve');
  ok(/c - 0\.8/.test(line.P('ADBE Opacity').expression) && Math.abs(rect(line).valueAtTime(E)[0] - 1920) < 1e-6, 'the line is updated too'); const wE2 = wh(ad, E); ok(Math.abs(wE2[1] - wE2[0]) < 1e-6, 'and it closes'); }
// a rig with the separate line: one press makes it one shape, keys and masks kept
{ const lg2 = rect(line), keep = lg2.expression, mk = ad.groups['ADBE Mask Parade'].property('Line close').property('ADBE Mask Shape'); line.P('ADBE Opacity').expression = line.P('ADBE Opacity').expression.split('c - 0.8').join('c - 0.1'); ad.P('ADBE Scale').expression = ''; ad.P('ADBE Position').expression = ''; mk.expression = mk.expression.replace('* (1 - c)', '* (1 - sm(c / 0.85))'); { const kz = rig.groups['ADBE Effect Parade']; kz.kids.splice(kz.kids.findIndex(e => e.name === 'Line Zoom %'), 1); } const keys2 = JSON.stringify(c('Collapse %').keys);
  const mF = press('Collapse to line'); console.log('refresh:', mF); ok(/only turns solid at the end/.test(mF), 'says what changed'); ok(/c - 0\.8/.test(line.P('ADBE Opacity').expression) && /\* \(1 - c\)/.test(mk.expression) && /var z = /.test(ad.P('ADBE Scale').expression) && c('Line Zoom %').val === 100, 'zoom, band and window updated'); ok(JSON.stringify(c('Collapse %').keys) === keys2, 'their keys are kept');
  ok(Math.abs(rect(line).valueAtTime(T + 0.5)[1] - (wh(ad, T + 0.5)[1] - wh(ad, T + 0.5)[0])) < 1e-6, 'and the edges match'); }
// Logo Rise: lower it, and the logo starts closer to its place, still landing exactly
{ const r0 = c('Logo Rise (px)'), was = r0.val; r0.val = 10; const yS = ps(logo, Rs + 1e-4)[1]; ok(Math.abs(yS - 550) < 0.01, 'at 10 px it starts 10 px below its place'); ok(Math.abs(ps(logo, Re + 0.01)[1] - 540) < 1e-6, 'and still lands where placed');
  const o1 = op(logo, Rs + 0.05), o2 = op(logo, Rs + 0.3); ok(o1 < o2, 'it fades in, so nothing pops, ' + o1.toFixed(0) + '% then ' + o2.toFixed(0) + '%'); r0.val = was; }
// a logo from before this setting, with the distance fixed inside it, in a comp-sized precomp
{ function innerComp(kids) { const q = Object.create(CompItem.prototype); q.width = 1920; q.height = 1080; q.layer = i => kids[i - 1]; Object.defineProperty(q, 'numLayers', { get: () => kids.length }); return q; }
  const par = rig.groups['ADBE Effect Parade']; par.kids.splice(par.kids.findIndex(e => e.name === 'Logo Rise (px)'), 1);
  logo.source = innerComp([new AVLayer('inner mark', 'footage', 600, 80, [960, 540]), new AVLayer('inner bg', 'footage', 1920, 1080, [960, 540])]); logo.w = 1920; logo.h = 1080; logo.anchor = [960, 540];
  const lp = logo.P('ADBE Position'), oldExpr = lp.expression; lp.expression = oldExpr.replace('k("Logo Rise (px)")', '542.0'); const keys = JSON.stringify(c('Reveal %').keys);
  comp.list.forEach(l => l.selected = false); const mR = press('Reveal logo'); console.log('rise:', mR);
  ok(/Logo Rise \(px\) is now on the Line null/.test(mR), 'pressing with nothing selected adds the setting');
  ok(Math.abs(c('Logo Rise (px)').val - 42) < 0.01, 'measured from the visible logo, not the precomp frame: ' + c('Logo Rise (px)').val + ' instead of 542');
  ok(/k\("Logo Rise \(px\)"\)/.test(lp.expression) && JSON.stringify(c('Reveal %').keys) === keys, 'the logo reads it, and their keys are kept');
  logo.source = null; logo.w = 600; logo.h = 80; logo.anchor = [300, 40]; }
// a run that stopped part way: the first layer zoomed, its masks not opened, the next layer untouched
{ dw.property('ADBE Mask Offset').expression = ''; screen.P('ADBE Scale').expression = ''; const mP = press('Collapse to line'); console.log('part way:', mP);
  ok(/only turns solid at the end/.test(mP), 'pressing again finishes the job'); ok(dw.property('ADBE Mask Offset').valueAtTime(T + 0.1) === 8000 && /var z = /.test(screen.P('ADBE Scale').expression), 'the masks are opened and every layer zooms');
  ok(ad.groups['ADBE Mask Parade'].numProperties === 2, 'with no second closing mask'); }
// easing and timing from the panel
{ function allE(u, o = []) { o.push(u); u.children.forEach(k => allE(k, o)); return o; } const drops = allE(host).filter(u => u.type === 'dropdownlist'); ok(drops.length === 2 && drops[0].items.includes('Even') && drops[0].selection.index === 0 && drops[1].selection.index === 1, 'two easing dropdowns');
  const R0 = c('Reveal %').keys.map(k => k.t), Ct = c('Collapse %').keys[0].t, Ce = c('Collapse %').keys[1].t, gapR = R0[0] - Ce, O0 = c('Line Out %').keys[0].t, gapO = O0 - R0[1];
  drops[0].selection = 2; drops[1].selection = 5; const mT = press('Apply timing'); console.log('timing:', mT);
  const K = c('Collapse %').keys, K2 = c('Reveal %').keys; ok(K[0].t === Ct && K[0].infOut === 10 && K[1].infIn === 95, 'collapse takes the easing and keeps its start'); ok(K2[0].lin && K2[1].lin, 'Even gives linear keys');
  ok(Math.abs(K2[0].t - (K[1].t + gapR)) < 1e-6 && Math.abs(c('Line Out %').keys[0].t - (K2[1].t + gapO)) < 1e-6, 'the gaps between the moves are kept');
  drops[0].selection = 0; drops[1].selection = 1; press('Apply timing'); }
// pressing it on an up-to-date rig says so, and changes nothing
{ comp.list.forEach(l => l.selected = false); rig.selected = true; const kk0 = JSON.stringify(c('Collapse %').keys), mU = press('Collapse to line'); console.log('up to date:', mU); ok(/up to date/.test(mU) && JSON.stringify(c('Collapse %').keys) === kk0, 'says it is up to date'); }
// remove
comp.list.forEach(l => l.selected = false); rig.selected = true;
console.log('remove:', press('Remove'));
ok(!comp.layer('Line') && !comp.layer('Line line'), 'null and line gone');
ok(ad.groups['ADBE Mask Parade'].numProperties === 1 && dw.property('ADBE Mask Offset').expression === '' && screen.groups['ADBE Mask Parade'].numProperties === 0 && ad.P('ADBE Scale').expression === '' && ad.P('ADBE Position').expression === '', 'the scene is back, its own masks untouched');
ok(screen.P('ADBE Position').expression.startsWith('// their own'), 'their own expression survives');
ok(logo.P('ADBE Position').expression === '' && logo.P('ADBE Opacity').expression === '' && logo.groups['ADBE Mask Parade'].numProperties === 0, 'the logo is back');
console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
`;
eval(mock + body);
