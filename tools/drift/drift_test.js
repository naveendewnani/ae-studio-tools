// Runs the real Drift panel against the mock After Effects from ../dots/dots_test.js.
const fs = require('fs'), path = require('path');
global.require = require;
let mock = fs.readFileSync(path.join(__dirname, '../dots/dots_test.js'), 'utf8');
mock = mock.slice(0, mock.indexOf('// ---------- scene'));
mock = mock.replace("String(text).startsWith('Select the screens')", "String(text).startsWith('Set the work area')");
const body = String.raw`
EFFECTS['ADBE Geometry2'] = l => gr('Transform', 'ADBE Geometry2', l, [new Prop('Uniform Scale', 'u', 0, l), new Prop('Scale Height', 'h', 100, l)]);
Prop.prototype.setInterpolationTypeAtKey = function (i, a, b) { this.keys[i - 1].lin = a === 'linear' && b === 'linear'; };
global.KeyframeInterpolationType = { LINEAR: 'linear' };
Prop.prototype.setTemporalEaseAtKey = function (i, inn, out) { this.keys[i - 1].infIn = inn[0].b; this.keys[i - 1].infOut = out[0].b; };
Layer.prototype.moveToBeginning = function () { comp.list.splice(comp.list.indexOf(this), 1); comp.list.unshift(this); };
comp.layers.addSolid = (col, name, w, h, par, d) => { const l = new AVLayer(name, 'footage', w, h, [960, 540]); l.source = { usedIn: [], remove() { l.sourceGone = true; } }; comp.list.push(l); return l; };
comp.pixelAspect = 1; comp.frameDuration = 1 / 30;
$.global.__DRIFT_HOST = host;
(0, eval)(fs.readFileSync(path.join(__dirname, 'Drift_Panel.jsx'), 'utf8'));
function press(n) { buttons[n].onClick(); return statusBox.text; }
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function allU(u, o = []) { o.push(u); u.children.forEach(c => allU(c, o)); return o; }
const drops = allU(host).filter(u => u.type === 'dropdownlist');
// a tangled scene
const nul0 = new AVLayer('Null', 'null', 100, 100, [500, 500]), kid = new AVLayer('Kid', 'footage', 100, 100, [10, 10]); kid.parent = nul0; kid.P('ADBE Scale').keys = [{ t: 1, v: [100, 100] }];
comp.list.push(kid, nul0); const snap = JSON.stringify(comp.list.map(l => [l.name, l.P('ADBE Position').val, l.P('ADBE Scale').keys, l.inPoint, l.outPoint, l.P('ADBE Scale').expression]));
comp.workAreaStart = 4; comp.workAreaDuration = 3;
const m1 = press('Add drift'); console.log('add:', m1);
const d = comp.list[0], h = d.groups['ADBE Effect Parade'].property(1).property('Scale Height');
ok(d.adjustmentLayer === true, 'an adjustment layer'); ok(comp.list.indexOf(d) === 0, 'on top of the comp, so everything is under it');
ok(d.inPoint === 4 && d.outPoint === 7, 'only as long as the work area, so other scenes are safe');
ok(h.keys.length === 2 && h.keys[0].t === 4 && h.keys[1].t === 7 && h.keys[0].v === 100 && h.keys[1].v === 106, 'zoom in: 100% to 106%');
ok(h.keys[0].lin && h.keys[1].lin, 'even speed by default'); ok(d.groups['ADBE Effect Parade'].property(1).property('Uniform Scale').val === 1, 'uniform, so nothing stretches');
ok(JSON.stringify(comp.list.slice(1).map(l => [l.name, l.P('ADBE Position').val, l.P('ADBE Scale').keys, l.inPoint, l.outPoint, l.P('ADBE Scale').expression])) === snap, 'no other layer, key, parent or timing changed'); ok(kid.parent === nul0, 'parenting untouched');
ok(!/whole comp/.test(m1), 'no warning for a scene');
comp.list.forEach(l => l.selected = false); drops[0].selection = 1; drops[1].selection = 1; comp.workAreaStart = 10; comp.workAreaDuration = 2;
press('Add drift'); const d2 = comp.list[0], h2 = d2.groups['ADBE Effect Parade'].property(1).property('Scale Height');
ok(h2.keys[0].v === 106 && h2.keys[1].v === 100 && h2.keys[0].infOut === 33, 'zoom out: 106% down to 100%, never below, so the edges cannot show; soft curve applies');
ok(comp.list.filter(l => l.comment === 'Studio Tools Drift').length === 2, 'each scene gets its own');
comp.workAreaStart = 0; comp.workAreaDuration = 30; ok(/whole comp/.test(press('Add drift')), 'warns when it covers the whole comp');
comp.list.forEach(l => l.selected = false); comp.list[0].selected = true; const m3 = press('Remove'); console.log('remove:', m3); ok(/Removed/.test(m3), 'removes the selected one'); ok(comp.list.filter(l => l.comment === 'Studio Tools Drift').length === 2, 'and only it');
comp.list.forEach(l => l.selected = false); kid.selected = true; ok(/Select a Drift layer/.test(press('Remove')) && comp.list.includes(kid), 'will not remove anything else');
console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed'); process.exit(fails ? 1 : 0);
`;
eval(mock + body);
