/*
    Crop  --  Studio Tools tab
    Crop any layer with rounded corners, as settings rather than a mask you
    have to edit. Everything is live on the layer as expression controls
    (Crop Left / Top / Right / Bottom %, Crop Radius, one % per corner,
    Crop Feather, Crop Zoom %, Crop Pan X / Y), so it keyframes like any
    other property.

    USE
      1. Optional: with the layer selected, draw a rectangle with the
         Rectangle tool (Q). That rectangle becomes the crop. Draw again any
         time to re-crop; if the crop is keyframed, a key is set at the
         playhead, so you can animate a crop just by drawing.
      2. Optional: pick an aspect (9:16, 1:1, 16:9 ...). The crop becomes the
         biggest window of that shape that fits inside the drawn rectangle
         (or the whole layer), around the same centre.
      3. Press Crop. Several layers at once is fine.

    WHAT IT MAKES
      A mask named "Crop" whose path is drawn by an expression from the
      controls: rounded corners stay the same on screen whatever the layer's
      scale. Crop Zoom % and Crop Pan X / Y move the picture inside the
      window while the window stays put (2D rotation is taken into account).
      Optional "Crop Border" (Stroke) and "Crop Shadow" (Drop Shadow) make it
      a card. Remove takes all of it off again.

    If Position or Scale already has someone else's expression (a Carousel
    card, say), zoom and pan are left off for that layer and the rest works.
*/
(function (thisObj) {

    var TITLE = "Crop";
    var SETTINGS = "StudioCrop";
    var MARK = "// Studio Tools Crop";
    var MASK = "Crop";
    var BORDER = "Crop Border", SHADOW = "Crop Shadow";

    var ASPECTS = [
        { name: "Keep (as drawn)", r: 0 },
        { name: "9:16 Vertical", r: 9 / 16 },
        { name: "4:5 Portrait", r: 4 / 5 },
        { name: "1:1 Square", r: 1 },
        { name: "4:3", r: 4 / 3 },
        { name: "16:9 Horizontal", r: 16 / 9 },
        { name: "21:9 Wide", r: 21 / 9 }
    ];
    var INTROS = ["None", "Grow from centre", "Wipe from left", "Wipe from right",
                  "Wipe up", "Wipe down", "Full frame to card", "Card to full frame"];
    var EASES = [
        { name: "Smooth landing", out: 20, inn: 85, over: 0 },
        { name: "Strong ease out", out: 5, inn: 95, over: 0 },
        { name: "Ease in and out", out: 60, inn: 60, over: 0 },
        { name: "Gentle (Easy Ease)", out: 33, inn: 33, over: 0 },
        { name: "Bounce back", out: 20, inn: 60, over: 0.06 },
        { name: "Linear", linear: true, over: 0 }
    ];

    // [name, default]; all sliders
    var CONTROLS = [
        ["Crop Left %", 0], ["Crop Top %", 0], ["Crop Right %", 0], ["Crop Bottom %", 0],
        ["Crop Radius", 40],
        ["Crop Corner TL %", 100], ["Crop Corner TR %", 100], ["Crop Corner BR %", 100], ["Crop Corner BL %", 100],
        ["Crop Feather", 0], ["Crop Zoom %", 100], ["Crop Pan X", 0], ["Crop Pan Y", 0]
    ];

    function getS(k, d) {
        try { if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k); } catch (e) {}
        return d;
    }
    function putS(k, v) { try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {} }
    function num(s, d) { var n = parseFloat(s); return isNaN(n) ? d : n; }
    function idx(s, max) { var n = parseInt(s, 10); return (n >= 0 && n < max) ? n : 0; }

    // ── expressions ──
    var K = 'function k(n) { return effect(n)(1).value; }';
    var EXPR = {
        path: [
            MARK + ': the window comes from the Crop controls in Effect Controls.',
            K,
            'var r = sourceRectAtTime(time, false);',
            'var L = r.left + r.width * k("Crop Left %") / 100, Rr = r.left + r.width * (1 - k("Crop Right %") / 100);',
            'var T = r.top + r.height * k("Crop Top %") / 100, B = r.top + r.height * (1 - k("Crop Bottom %") / 100);',
            'var z = Math.max(0.01, k("Crop Zoom %") / 100);',
            'var s = transform.scale.value, sx = Math.max(0.0001, Math.abs(s[0]) / 100), sy = Math.max(0.0001, Math.abs(s[1]) / 100);',
            'var a = 0; try { a = degreesToRadians(transform.rotation.value); } catch (err) {}',
            'var px = k("Crop Pan X"), py = k("Crop Pan Y");',
            // pan is in comp pixels; turn it into this layer's pixels
            'var lx = (px * Math.cos(a) + py * Math.sin(a)) / sx, ly = (-px * Math.sin(a) + py * Math.cos(a)) / sy;',
            'var cx = (L + Rr) / 2 - lx, cy = (T + B) / 2 - ly;',
            'var hx = Math.abs(Rr - L) / 2 / z, hy = Math.abs(B - T) / 2 / z;',
            'var rad = Math.max(0, k("Crop Radius")), avg = (sx + sy) / 2;',
            'function cr(nm) { return Math.min(hx, hy, rad * Math.max(0, k(nm)) / 100 / avg); }',
            'var tl = cr("Crop Corner TL %"), tr = cr("Crop Corner TR %"), br = cr("Crop Corner BR %"), bl = cr("Crop Corner BL %");',
            'var x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy, q = 0.5523;',
            'createPath(',
            '  [[x0 + tl, y0], [x1 - tr, y0], [x1, y0 + tr], [x1, y1 - br], [x1 - br, y1], [x0 + bl, y1], [x0, y1 - bl], [x0, y0 + tl]],',
            '  [[-tl * q, 0], [0, 0], [0, -tr * q], [0, 0], [br * q, 0], [0, 0], [0, bl * q], [0, 0]],',
            '  [[0, 0], [tr * q, 0], [0, 0], [0, br * q], [0, 0], [-bl * q, 0], [0, 0], [0, -tl * q]],',
            '  true);'
        ],
        feather: [
            MARK + ': Crop Feather, in comp pixels.',
            'var s = transform.scale.value;',
            'var f = Math.max(0, effect("Crop Feather")(1).value) / Math.max(0.0001, Math.abs(s[0]) / 100);',
            '[f, f];'
        ],
        position: [
            MARK + ': moves the layer so Crop Zoom / Pan change the picture, not the window.',
            K,
            'var z = Math.max(0.01, k("Crop Zoom %") / 100), px = k("Crop Pan X"), py = k("Crop Pan Y");',
            'var v = value, o = v;',
            'if (z != 1 || px != 0 || py != 0) {',
            '  var r = sourceRectAtTime(time, false);',
            '  var cx = r.left + r.width * (k("Crop Left %") + 100 - k("Crop Right %")) / 200;',
            '  var cy = r.top + r.height * (k("Crop Top %") + 100 - k("Crop Bottom %")) / 200;',
            '  var s = transform.scale.value, Sx = s[0] / 100 / z, Sy = s[1] / 100 / z;',
            '  var A = transform.anchorPoint.value;',
            '  var a = 0; try { a = degreesToRadians(transform.rotation.value); } catch (err) {}',
            '  var dx = Sx * (cx - A[0]), dy = Sy * (cy - A[1]);',
            '  var vx = dx * Math.cos(a) - dy * Math.sin(a), vy = dx * Math.sin(a) + dy * Math.cos(a);',
            '  o = [v[0] + (1 - z) * vx + px, v[1] + (1 - z) * vy + py];',
            '  if (v.length > 2) o.push(v[2]);',
            '}',
            'o;'
        ],
        scale: [
            MARK + ': Crop Zoom %.',
            'var z = Math.max(0.01, effect("Crop Zoom %")(1).value / 100), v = value;',
            'v.length > 2 ? [v[0] * z, v[1] * z, v[2] * z] : [v[0] * z, v[1] * z];'
        ]
    };
    function ex(part) { return EXPR[part].join("\n"); }

    // ── helpers ──
    function fxOf(l) { return l.property("ADBE Effect Parade"); }
    function masksOf(l) { return l.property("ADBE Mask Parade"); }
    function ctl(l, name) { var e = fxOf(l).property(name); return e ? e.property(1) : null; }
    function hasCrop(l) { return !!ctl(l, "Crop Left %"); }

    // set now, or key at the playhead if the property is already animated
    function put(prop, v, t) {
        if (prop.numKeys > 0) prop.setValueAtTime(t, v); else prop.setValue(v);
    }

    function rectOf(l, t) {
        try { var r = l.sourceRectAtTime(t, false); if (r.width > 0 && r.height > 0) return r; } catch (e) {}
        return { left: 0, top: 0, width: l.width || l.containingComp.width, height: l.height || l.containingComp.height };
    }

    // the most recently drawn mask that isn't ours: its box in layer pixels
    function takeDrawn(l) {
        var mp = masksOf(l);
        for (var i = mp.numProperties; i >= 1; i--) {
            var m = mp.property(i);
            if (m.name === MASK) continue;
            var sh = m.property("ADBE Mask Shape");
            if (sh.expressionEnabled && sh.expression) continue;
            var v = sh.value.vertices;
            if (!v || v.length < 3) continue;
            var lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
            for (var j = 0; j < v.length; j++) {
                lo[0] = Math.min(lo[0], v[j][0]); hi[0] = Math.max(hi[0], v[j][0]);
                lo[1] = Math.min(lo[1], v[j][1]); hi[1] = Math.max(hi[1], v[j][1]);
            }
            m.remove();
            return { L: lo[0], T: lo[1], R: hi[0], B: hi[1] };
        }
        return null;
    }

    // biggest window of display aspect `ar` inside box b (layer px), same centre
    function fitAspect(b, ar, sx, sy) {
        var w = b.R - b.L, h = b.B - b.T, cx = (b.L + b.R) / 2, cy = (b.T + b.B) / 2;
        var W = w * sx, H = h * sy;
        if (W / H > ar) W = H * ar; else H = W / ar;
        w = W / sx; h = H / sy;
        return { L: cx - w / 2, T: cy - h / 2, R: cx + w / 2, B: cy + h / 2 };
    }

    function ease(prop, list, E, leave) {
        for (var q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0], list[q][1]);
        var out = leave ? E.inn : E.out, inn = leave ? E.out : E.inn;
        for (q = 0; q < list.length; q++) {
            var ki = prop.nearestKeyIndex(list[q][0]);
            if (E.linear) {
                prop.setInterpolationTypeAtKey(ki, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
            } else {
                prop.setTemporalEaseAtKey(ki, [new KeyframeEase(0, q ? inn : 33)],
                                              [new KeyframeEase(0, q < list.length - 1 ? out : 33)]);
            }
        }
    }

    // ── crop one layer ──
    function cropLayer(l, comp, o) {
        var t = comp.time;
        var tr = l.property("ADBE Transform Group");
        var sc = tr.property("ADBE Scale").value;
        var sx = Math.max(0.0001, Math.abs(sc[0]) / 100), sy = Math.max(0.0001, Math.abs(sc[1]) / 100);
        var r = rectOf(l, t);
        var fresh = !hasCrop(l);
        var notes = [];

        if (fresh) {
            var fxp = fxOf(l);
            for (var i = 0; i < CONTROLS.length; i++) {
                var e = fxp.addProperty("ADBE Slider Control");
                e.name = CONTROLS[i][0];
                e.property(1).setValue(CONTROLS[i][1]);
            }
        }

        // the window: drawn rectangle, else the current crop, else the whole layer
        var b = takeDrawn(l);
        if (!b) {
            var cL = ctl(l, "Crop Left %").value, cT = ctl(l, "Crop Top %").value;
            var cR = ctl(l, "Crop Right %").value, cB = ctl(l, "Crop Bottom %").value;
            b = { L: r.left + r.width * cL / 100, T: r.top + r.height * cT / 100,
                  R: r.left + r.width * (1 - cR / 100), B: r.top + r.height * (1 - cB / 100) };
        }
        if (o.aspect > 0) b = fitAspect(b, ASPECTS[o.aspect].r, sx, sy);
        var edges = [
            (b.L - r.left) / r.width * 100, (b.T - r.top) / r.height * 100,
            (r.left + r.width - b.R) / r.width * 100, (r.top + r.height - b.B) / r.height * 100
        ];
        var names = ["Crop Left %", "Crop Top %", "Crop Right %", "Crop Bottom %"];
        for (i = 0; i < 4; i++) put(ctl(l, names[i]), Math.round(edges[i] * 100) / 100, t);
        put(ctl(l, "Crop Radius"), o.radius, t);
        put(ctl(l, "Crop Feather"), o.feather, t);

        // the mask, drawn by expression
        var mp = masksOf(l), m = mp.property(MASK);
        if (!m) {
            m = mp.addProperty("ADBE Mask Atom");
            m.name = MASK;
            m.maskMode = mp.numProperties > 1 ? MaskMode.INTERSECT : MaskMode.ADD;
        }
        m.property("ADBE Mask Shape").expression = ex("path");
        m.property("ADBE Mask Feather").expression = ex("feather");

        // zoom and pan need Position and Scale; leave them alone if taken
        var pos = tr.property("ADBE Position"), scl = tr.property("ADBE Scale");
        function free(p) { return !p.expression || p.expression.indexOf(MARK) === 0; }
        if (pos.dimensionsSeparated) {
            notes.push("zoom/pan off (Position is split into X/Y)");
        } else if (free(pos) && free(scl)) {
            pos.expression = ex("position");
            scl.expression = ex("scale");
        } else {
            notes.push("zoom/pan off (Position or Scale already has an expression)");
        }

        // card look
        var fxq = fxOf(l);
        if (o.border && !fxq.property(BORDER)) {
            try {
                var st = fxq.addProperty("ADBE Stroke");
                st.name = BORDER;
                st.property("Path").setValue(m.propertyIndex);
                st.property("Color").setValue(o.borderColor);
                st.property("Brush Size").setValue(o.borderWidth / ((sx + sy) / 2));
                st.property("Paint Style").setValue(1);   // on original image
            } catch (e1) { notes.push("border: " + e1.toString()); }
        }
        if (o.shadow && !fxq.property(SHADOW)) {
            try {
                var sh = fxq.addProperty("ADBE Drop Shadow");
                sh.name = SHADOW;
                sh.property("Distance").setValue(18);
                sh.property("Softness").setValue(50);
                sh.property("Direction").setValue(180);
            } catch (e2) { notes.push("shadow: " + e2.toString()); }
        }

        // intro keyframes, from the playhead
        if (o.intro > 0) {
            var E = EASES[o.ease], T0 = t, T1 = t + o.dur;
            var fin = edges, cxp = (fin[0] + 100 - fin[2]) / 2, cyp = (fin[1] + 100 - fin[3]) / 2;
            var from = fin.slice(0), leave = false;
            if (o.intro === 1) from = [cxp, cyp, 100 - cxp, 100 - cyp];
            if (o.intro === 2) from[2] = 100 - fin[0];
            if (o.intro === 3) from[0] = 100 - fin[2];
            if (o.intro === 4) from[1] = 100 - fin[3];
            if (o.intro === 5) from[3] = 100 - fin[1];
            if (o.intro === 6) from = [0, 0, 0, 0];
            var a = from, z = fin;
            if (o.intro === 7) { a = fin; z = [0, 0, 0, 0]; leave = true; }
            for (i = 0; i < 4; i++) {
                if (a[i] === z[i]) continue;
                var p = ctl(l, names[i]), list = [[T0, a[i]]];
                if (E.over && !leave) list.push([T0 + o.dur * 0.7, z[i] + (z[i] - a[i]) * E.over]);
                list.push([T1, z[i]]);
                ease(p, list, E, leave);
            }
            if (o.intro >= 6) {
                ease(ctl(l, "Crop Radius"), o.intro === 6 ? [[T0, 0], [T1, o.radius]] : [[T0, o.radius], [T1, 0]], E, leave);
            }
            if (o.zoomSettle) ease(ctl(l, "Crop Zoom %"), [[T0, 115], [T1 + o.dur * 0.5, 100]], E, false);
        }
        return { fresh: fresh, notes: notes };
    }

    function run(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers, done = 0, skipped = [], notes = [];
        if (!sel.length) return "Select the layer(s) to crop. To crop by drawing, draw a rectangle on the layer with the Rectangle tool first.";
        app.beginUndoGroup("Crop");
        try {
            for (var i = 0; i < sel.length; i++) {
                var l = sel[i];
                if (!(l instanceof AVLayer) || l.locked) { skipped.push(l.name); continue; }
                try {
                    var res = cropLayer(l, comp, o);
                    done++;
                    for (var j = 0; j < res.notes.length; j++) notes.push(l.name + ": " + res.notes[j]);
                } catch (e) { skipped.push(l.name + " (" + e.toString() + (e.line ? ", line " + e.line : "") + ")"); }
            }
        } finally {
            app.endUndoGroup();
        }
        return (done ? "Cropped " + done + " layer" + (done === 1 ? "" : "s") + ". Fine-tune in Effect Controls (the Crop sliders). " : "") +
               (notes.length ? notes.join("; ") + ". " : "") +
               (skipped.length ? "Skipped: " + skipped.join(", ") + "." : "");
    }

    function remove() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers, done = 0;
        app.beginUndoGroup("Crop: remove");
        try {
            for (var i = 0; i < sel.length; i++) {
                var l = sel[i];
                if (!(l instanceof AVLayer)) continue;
                var touched = false;
                var m = masksOf(l).property(MASK);
                if (m) { m.remove(); touched = true; }
                var fxp = fxOf(l);
                for (var j = fxp.numProperties; j >= 1; j--) {
                    var nm = fxp.property(j).name;
                    if (nm.indexOf("Crop ") === 0) { fxp.property(j).remove(); touched = true; }
                }
                var tr = l.property("ADBE Transform Group");
                var ps = [tr.property("ADBE Position"), tr.property("ADBE Scale")];
                for (j = 0; j < ps.length; j++) {
                    if (ps[j].expression && ps[j].expression.indexOf(MARK) === 0) { ps[j].expression = ""; touched = true; }
                }
                if (touched) done++;
            }
        } finally {
            app.endUndoGroup();
        }
        return done ? "Crop removed from " + done + " layer" + (done === 1 ? "." : "s.") : "No cropped layer selected.";
    }

    // ── panel ──
    function ui(host) {
        var win = (host instanceof Panel || host instanceof Group) ? host
                : new Window("palette", TITLE, undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 5;
        win.margins = 10;

        function row(label) {
            var g = win.add("group");
            g.alignChildren = ["left", "center"];
            g.add("statictext", undefined, label).preferredSize.width = 78;
            return g;
        }
        function field(g, key, dflt, chars) {
            var f = g.add("edittext", undefined, getS(key, dflt));
            f.characters = chars || 4;
            return f;
        }

        var how = win.add("statictext", undefined,
            "To crop by drawing: select the layer, draw a rectangle with the Rectangle tool (Q), then press Crop.",
            { multiline: true });
        how.preferredSize = [260, 32];

        var names = [];
        for (var i = 0; i < ASPECTS.length; i++) names.push(ASPECTS[i].name);
        var aspect = row("Aspect:").add("dropdownlist", undefined, names);
        aspect.selection = idx(getS("aspect", "0"), ASPECTS.length);

        var rr = row("Corners:");
        var radius = field(rr, "radius", "40");
        rr.add("statictext", undefined, "px   Feather");
        var feather = field(rr, "feather", "0");
        rr.add("statictext", undefined, "px");

        var br = win.add("group");
        br.alignChildren = ["left", "center"];
        var border = br.add("checkbox", undefined, "Border");
        border.value = getS("border", "0") === "1";
        var bw = field(br, "borderWidth", "4", 3);
        br.add("statictext", undefined, "px");
        var swatch = br.add("button", undefined, "Colour...");
        swatch.preferredSize = [72, 22];
        var shadow = br.add("checkbox", undefined, "Shadow");
        shadow.value = getS("shadow", "0") === "1";

        var color = (function () {
            var s = getS("borderColor", "1,1,1").split(",");
            return [num(s[0], 1), num(s[1], 1), num(s[2], 1)];
        })();
        swatch.onClick = function () {
            var start = (Math.round(color[0] * 255) << 16) + (Math.round(color[1] * 255) << 8) + Math.round(color[2] * 255);
            var c = $.colorPicker(start);
            if (c < 0) return;
            color = [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
            putS("borderColor", color.join(","));
        };

        var intro = row("Intro:").add("dropdownlist", undefined, INTROS);
        intro.selection = idx(getS("intro", "0"), INTROS.length);
        var dr = row("Duration:");
        var dur = field(dr, "dur", "0.8");
        dr.add("statictext", undefined, "sec, from the playhead");
        var en = [];
        for (i = 0; i < EASES.length; i++) en.push(EASES[i].name);
        var ease = row("Easing:").add("dropdownlist", undefined, en);
        ease.selection = idx(getS("ease", "0"), EASES.length);
        var zoomSettle = win.add("checkbox", undefined, "Slow push: picture zooms 115% to 100% inside the card");
        zoomSettle.value = getS("zoomSettle", "0") === "1";

        var buttons = win.add("group");
        buttons.alignChildren = ["fill", "center"];
        var go = buttons.add("button", undefined, "Crop");
        var rm = buttons.add("button", undefined, "Remove");
        go.helpTip = "Crop the selected layers (uses a rectangle you drew, if any)";
        rm.helpTip = "Take the crop, its controls, border and shadow off the selected layers";
        var status = win.add("statictext", undefined,
            "Everything stays editable in Effect Controls: Crop Left/Top/Right/Bottom, Radius, each corner, Feather, Zoom, Pan.",
            { multiline: true });
        status.preferredSize = [260, 60];

        function sync() {
            var on = !!(intro.selection && intro.selection.index > 0);
            dur.enabled = ease.enabled = zoomSettle.enabled = on;
            bw.enabled = swatch.enabled = border.value;
        }
        intro.onChange = border.onClick = sync;
        sync();

        go.onClick = function () {
            var o = {
                aspect: aspect.selection ? aspect.selection.index : 0,
                radius: Math.max(0, num(radius.text, 40)),
                feather: Math.max(0, num(feather.text, 0)),
                border: border.value, borderWidth: Math.max(0.5, num(bw.text, 4)), borderColor: color,
                shadow: shadow.value,
                intro: intro.selection ? intro.selection.index : 0,
                dur: Math.max(0.1, num(dur.text, 0.8)),
                ease: ease.selection ? ease.selection.index : 0,
                zoomSettle: zoomSettle.value
            };
            putS("aspect", o.aspect); putS("radius", o.radius); putS("feather", o.feather);
            putS("border", o.border ? 1 : 0); putS("borderWidth", o.borderWidth); putS("shadow", o.shadow ? 1 : 0);
            putS("intro", o.intro); putS("dur", o.dur); putS("ease", o.ease); putS("zoomSettle", o.zoomSettle ? 1 : 0);
            try { status.text = run(o); }
            catch (e) { status.text = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : ""); }
        };
        rm.onClick = function () {
            try { status.text = remove(); }
            catch (e) { status.text = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : ""); }
        };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    ui(thisObj);

})($.global.__CROP_HOST || this);
