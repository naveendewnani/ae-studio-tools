/*
    Line  --  Studio Tools tab
    A scene closes into a thin line: the picture is cropped from the top and bottom
    while it zooms evenly until it fills the frame's width, so it is never stretched.
    Only when it is nearly a line does it turn solid. The line then travels down and a
    logo rises from behind it.

    COLLAPSE TO LINE
      Select every layer of the scene, put the playhead where it should start,
      press Collapse to line. Each layer gets a mask that closes on the middle of the
      scene and an even zoom, and a solid band with the same edges fades in at the end.
      A "Line" null holds the settings. Other masks on those layers are opened up as it
      starts, so they can't cut the zoom. On a rig from an earlier version, pressing it
      updates the rig.

    REVEAL LOGO
      Select the logo, placed where it should end up, press Reveal logo. Several
      layers or a precomp are fine. The line travels down while the logo rises from
      behind it, cut off along the line, then the line closes up and goes.

    TIMING AND EASING
      Pick the easing and lengths in the panel and press Apply timing, or leave it all
      to the keyframes: there is no easing built in, so their Speed Graphs are exactly
      how it moves. Apply timing replaces the curves, so shape them by hand after it.

    THE CONTROLS ON THE NULL
      Collapse %             the crop closing and the zoom widening
      Line Zoom %            100 fills the frame's width; 0 stays the picture's width
      Reveal %               the line travelling and the logo rising
      Line Out %             the line closing up
      Line Y                 where the scene closes to and the line starts
      Line Travel (px)       how far down the line goes
      Line Thickness (px), Line Color
      Logo Rise (px)         how far below its place the logo starts. It starts from what
                             hides it fully behind the line; lower it for a shorter, slower
                             rise, and whatever the line doesn't hide fades in instead

    Remove puts every layer back as it was and deletes the line and the null.
*/
(function (thisObj) {

    var TITLE = "Line";
    var SETTINGS = "StudioLine";
    var RIG = "Studio Tools Line";
    var SCENEMARK = "// Studio Tools Line: scene";
    var LINEMARK = "// Studio Tools Line: line";
    var LOGOMARK = "// Studio Tools Line: logo";
    var CLIP = "Line clip";
    var CLOSE = "Line close";

    var EASES = [
        { name: "Smooth in and out", out: 55, inn: 60 },
        { name: "Soft landing", out: 30, inn: 85 },
        { name: "Strong ease out", out: 10, inn: 95 },
        { name: "Strong ease in", out: 85, inn: 15 },
        { name: "Gentle (Easy Ease)", out: 33, inn: 33 },
        { name: "Even", linear: true }
    ];
    var OUT_EASE = { out: 33, inn: 33 };

    function getS(k, d) {
        try { if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k); } catch (e) {}
        return d;
    }
    function putS(k, v) { try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {} }
    function num(s, d) { var n = parseFloat(s); return isNaN(n) ? d : n; }
    function idx(s, max) { var n = parseInt(s, 10); return (n >= 0 && n < max) ? n : 0; }
    function r2(v) { return Math.round(v * 100) / 100; }
    function hex(s) {
        return [parseInt(s.substr(0, 2), 16) / 255, parseInt(s.substr(2, 2), 16) / 255,
                parseInt(s.substr(4, 2), 16) / 255, 1];
    }
    function tr(l) { return l.property("ADBE Transform Group"); }
    function ref(name) { return 'thisComp.layer("' + name.replace(/"/g, '\\"') + '")'; }
    // anything that draws: text and shape layers may not count as AVLayer, so rule out the rest instead
    function shows(l) { return !(l instanceof CameraLayer) && !(l instanceof LightLayer); }

    // ── expressions ──
    function head(mark, rigName) {
        return [
            mark + ". The controls are on the null.",
            'var r = ' + ref(rigName) + ';',
            'function k(nm) { return r.effect(nm)(1).value; }',
            'function lerp(a, b, f) { return a + (b - a) * f; }',
            'function cl(x) { return Math.max(0, Math.min(1, x)); }',
            'function sm(x) { x = cl(x); return x * x * (3 - 2 * x); }',
            'var c = cl(k("Collapse %") / 100);',
            'var v = cl(k("Reveal %") / 100), o = cl(k("Line Out %") / 100);',
            'var LY = k("Line Y"), lineY = LY + k("Line Travel (px)") * v;'
        ].join("\n") + "\n";
    }

    var TAILS = {
        // the window is fixed in the comp, so it closes the same whatever the zoom does
        sceneClose: [
            'var hw = SCENEH * (1 - c), B = thisComp.width + thisComp.height;',
            'function p(x, y) { return thisLayer.fromComp([x, y]); }',
            'createPath([p(-B, LY - hw / 2), p(B, LY - hw / 2), p(B, LY + hw / 2), p(-B, LY + hw / 2)], [], [], true);'
        ],
        // even in both directions, so the picture is never stretched
        sceneScale: [
            'var z = 1 + (thisComp.width / SW - 1) * c * Math.max(0, k("Line Zoom %") / 100);',
            'var q = [value[0] * z, value[1] * z];',
            'if (value.length > 2) q.push(value[2]);',
            'q;'
        ],
        scenePosition: [
            'var z = 1 + (thisComp.width / SW - 1) * c * Math.max(0, k("Line Zoom %") / 100);',
            'var q = [SX + (value[0] - SX) * z, LY + (value[1] - LY) * z];',
            'if (value.length > 2) q.push(value[2]);',
            'q;'
        ],
        sceneMaskOpen: ['c > 0 ? 8000 : 0;'],
        logoPosition: [
            'var q = [value[0], value[1] + k("Logo Rise (px)") * (1 - v)];',
            'if (value.length > 2) q.push(value[2]);',
            'q;'
        ],
        logoOpacity: ['value * sm(v / 0.2);'],
        logoClip: [
            'var B = thisComp.width + thisComp.height;',
            'function p(x, y) { return thisLayer.fromComp([x, y]); }',
            'createPath([p(-B, -B), p(B, -B), p(B, lineY), p(-B, lineY)], [], [], true);'
        ]
    };

    function expr(mark, rigName, part) { return head(mark, rigName) + TAILS[part].join("\n"); }

    // one shape with the scene: the same top and bottom edges as its closing window, widening as
    // they close. Collapse % drives both directly, so its Speed Graph is exactly how this moves
    function lineExpr(rigName, part, g) {
        var tails = {
            position: '[lerp(' + r2(g.x) + ', thisComp.width / 2, c), lineY];',
            size: 'var hb = Math.max(k("Line Thickness (px)"), ' + r2(g.h) + ' * (1 - c)), fw = lerp(' + r2(g.w) + ', thisComp.width, c);\n[lerp(fw, thisComp.width, cl(v * 20)) * (1 - o), hb];',
            // the picture carries the move; the solid takes over only as it is nearly a line
            opacity: 'c <= 0 ? 0 : 100 * sm((c - 0.8) / 0.18);',
            color: 'k("Line Color");'
        };
        return head(LINEMARK, rigName) + tails[part];
    }

    // ── helpers ──
    var KINDS = { c: "ADBE Color Control", s: "ADBE Slider Control" };

    function addControls(l, list) {
        for (var i = 0; i < list.length; i++) {
            var ef = l.property("ADBE Effect Parade").addProperty(KINDS[list[i][1]]);
            ef.name = list[i][0];
            ef.property(1).setValue(list[i][2]);
        }
    }

    function ease(prop, list, E) {
        while (prop.numKeys) prop.removeKey(1);
        for (var q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0], list[q][1]);
        for (q = 0; q < list.length; q++) {
            var ki = prop.nearestKeyIndex(list[q][0]);
            if (E.linear) {
                prop.setInterpolationTypeAtKey(ki, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
                continue;
            }
            prop.setTemporalEaseAtKey(ki, [new KeyframeEase(0, q ? E.inn : 33)],
                                          [new KeyframeEase(0, q < list.length - 1 ? E.out : 33)]);
        }
    }

    function posExpr(l) { try { return tr(l).property("ADBE Position").expression; } catch (e) { return ""; } }
    function sclExpr(l) { try { return tr(l).property("ADBE Scale").expression; } catch (e) { return ""; } }
    function opaExpr(l) { try { return tr(l).property("ADBE Opacity").expression; } catch (e) { return ""; } }
    function isRig(l) { return !!l && l.comment === RIG; }
    function isLine(l) { return posExpr(l).indexOf(LINEMARK) === 0; }
    function closeExpr(l) {
        try {
            var m = l.property("ADBE Mask Parade").property(CLOSE);
            return m ? m.property("ADBE Mask Shape").expression : "";
        } catch (e) { return ""; }
    }
    function sceneText(l) {
        var ce = closeExpr(l);
        if (ce.indexOf(SCENEMARK) === 0) return ce;
        return sclExpr(l).indexOf(SCENEMARK) === 0 ? sclExpr(l) : "";
    }
    function isScene(l) { return sceneText(l) !== ""; }
    function isSquashed(l) { return sclExpr(l).indexOf(SCENEMARK) === 0 && closeExpr(l) === ""; }
    function isLogo(l) { return opaExpr(l).indexOf(LOGOMARK) === 0; }

    function findRig(comp) {
        var sel = comp.selectedLayers, i, only = null, f;
        for (i = 0; i < sel.length; i++) {
            if (isRig(sel[i])) return sel[i];
            f = null;
            if (isLine(sel[i])) f = posExpr(sel[i]);
            if (isScene(sel[i])) f = sceneText(sel[i]);
            if (isLogo(sel[i])) f = opaExpr(sel[i]);
            if (f) {
                var m = f.match(/thisComp\.layer\("([^"]+)"\)/);
                if (m) for (var j = 1; j <= comp.numLayers; j++) if (comp.layer(j).name === m[1]) return comp.layer(j);
            }
        }
        for (i = 1; i <= comp.numLayers; i++) {
            if (!isRig(comp.layer(i))) continue;
            if (only) return null;
            only = comp.layer(i);
        }
        return only;
    }

    function parts(comp, rig) {
        var key = ref(rig.name), o = { scenes: [], lines: [], logos: [] };
        for (var i = 1; i <= comp.numLayers; i++) {
            var l = comp.layer(i);
            if (posExpr(l).indexOf(LINEMARK) === 0 && posExpr(l).indexOf(key) > 0) o.lines.push(l);
            if (sceneText(l).indexOf(key) > 0) o.scenes.push(l);
            if (opaExpr(l).indexOf(LOGOMARK) === 0 && opaExpr(l).indexOf(key) > 0) o.logos.push(l);
        }
        return o;
    }

    function freeName(comp) {
        var name = "Line", k = 1, taken;
        do {
            taken = false;
            for (var i = 1; i <= comp.numLayers; i++) if (comp.layer(i).name === name) taken = true;
            if (taken) { k++; name = "Line " + k; }
        } while (taken);
        return name;
    }

    // a layer's box in comp space, worked out by a temporary control on the layer itself
    function boxOf(l, t) {
        var ctl = l.property("ADBE Effect Parade").addProperty("ADBE Point Control"), out = [];
        try {
            var pr = ctl.property(1), corners = [[0, 0], [1, 0], [0, 1], [1, 1]];
            for (var c = 0; c < 4; c++) {
                pr.expression = "var b = thisLayer.sourceRectAtTime(time, false);\n" +
                    "thisLayer.toComp([b.left + b.width * " + corners[c][0] + ", b.top + b.height * " + corners[c][1] + "]);";
                pr.expressionEnabled = true;
                out.push(pr.valueAtTime(t, false));
                if (pr.expressionError) throw new Error(pr.expressionError);
            }
        } finally {
            ctl.remove();
        }
        var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (c = 0; c < 4; c++) {
            x0 = Math.min(x0, out[c][0]); y0 = Math.min(y0, out[c][1]);
            x1 = Math.max(x1, out[c][0]); y1 = Math.max(y1, out[c][1]);
        }
        return { x0: x0, y0: y0, x1: x1, y1: y1 };
    }

    // the part of the frame the scene fills right now. Layers that aren't showing don't count,
    // and nothing counts beyond the frame: a long diagonal ray can be thousands of pixels tall
    function sceneBox(comp, layers, t) {
        var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, i, list = [];
        for (i = 0; i < layers.length; i++) {
            if (tr(layers[i]).property("ADBE Opacity").valueAtTime(t, false) > 0) list.push(layers[i]);
        }
        if (!list.length) list = layers;
        for (i = 0; i < list.length; i++) {
            var b = boxOf(list[i], t);
            x0 = Math.min(x0, Math.max(0, b.x0)); y0 = Math.min(y0, Math.max(0, b.y0));
            x1 = Math.max(x1, Math.min(comp.width, b.x1)); y1 = Math.max(y1, Math.min(comp.height, b.y1));
        }
        return { x0: x0, y0: y0, x1: x1, y1: y1 };
    }

    function zoomLayer(l, rigName, g) {
        function own(part) { return expr(SCENEMARK, rigName, part).split("SW").join(r2(g.w)).split("SX").join(r2(g.x)); }
        if (!sclExpr(l) || sclExpr(l).indexOf(SCENEMARK) === 0) tr(l).property("ADBE Scale").expression = own("sceneScale");
        // a layer with its own position expression or a parent zooms round its own anchor
        if ((!posExpr(l) || posExpr(l).indexOf(SCENEMARK) === 0) && !l.parent) tr(l).property("ADBE Position").expression = own("scenePosition");
        var mp = l.property("ADBE Mask Parade");
        for (var i = 1; i <= mp.numProperties; i++) {
            var m = mp.property(i);
            if (m.name !== CLOSE) m.property("ADBE Mask Offset").expression = expr(SCENEMARK, rigName, "sceneMaskOpen");
        }
    }

    function closeMask(l, rigName, h) {
        var mp = l.property("ADBE Mask Parade");
        var m = mp.addProperty("ADBE Mask Atom");
        m.name = CLOSE;
        m.maskMode = l.property("ADBE Mask Parade").numProperties > 1 ? MaskMode.INTERSECT : MaskMode.ADD;
        m.property("ADBE Mask Shape").expression = expr(SCENEMARK, rigName, "sceneClose").replace("SCENEH", r2(h));
    }

    // a rig from the first version squashed the layers: take that off and close them instead
    function convert(comp, rig, p) {
        var kc = rig.property("ADBE Effect Parade").property("Collapse %").property(1);
        var t = kc.numKeys ? kc.keyTime(1) : comp.time, y0 = Infinity, y1 = -Infinity, i;
        app.beginUndoGroup("Line: close instead of squash");
        try {
            for (i = 0; i < p.scenes.length; i++) {
                tr(p.scenes[i]).property("ADBE Scale").expression = "";
                if (posExpr(p.scenes[i]).indexOf(SCENEMARK) === 0) tr(p.scenes[i]).property("ADBE Position").expression = "";
            }
            var sb = sceneBox(comp, p.scenes, t);
            y0 = sb.y0; y1 = sb.y1;
            if (!rig.property("ADBE Effect Parade").property("Line Zoom %")) addControls(rig, [["Line Zoom %", "s", 100]]);
            for (i = 0; i < p.scenes.length; i++) closeMask(p.scenes[i], rig.name, y1 - y0);
            // same timing, smoother curve
            if (kc.numKeys > 1) {
                var at = kc.keyTime(1), to = kc.keyTime(2);
                ease(rig.property("ADBE Effect Parade").property("Collapse %").property(1), [[at, 0], [to, 100]], EASES[0]);
            }
            var wg = writeLines(comp, rig, p, y1 - y0);
            for (i = 0; i < p.scenes.length; i++) zoomLayer(p.scenes[i], rig.name, wg);
        } finally {
            app.endUndoGroup();
        }
        return "Now the picture crops and zooms, then turns solid at the end. Your Collapse % timing is kept, on a smoother curve.";
    }

    function writeLines(comp, rig, p, h) {
        for (var i = 0; i < p.lines.length; i++) {
            var gr = p.lines[i].property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
            var sz = gr.property("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size");
            var ox = posExpr(p.lines[i]).match(/\[lerp\(([-\d.]+), thisComp\.width/), ow = sz.expression.match(/lerp\(([-\d.]+), thisComp\.width/);
            var g = { x: ox ? parseFloat(ox[1]) : comp.width / 2, w: ow ? parseFloat(ow[1]) : comp.width / 2, h: h };
            sz.expression = lineExpr(rig.name, "size", g);
            tr(p.lines[i]).property("ADBE Position").expression = lineExpr(rig.name, "position", g);
            tr(p.lines[i]).property("ADBE Opacity").expression = lineExpr(rig.name, "opacity", g);
        }
        return g;
    }

    // a rig from the version with a separate line: same layers and keys, new expressions
    function refresh(comp, rig, p) {
        var hm = closeExpr(p.scenes[0]).match(/var hw = ([-\d.]+) \*/);
        if (!hm) return "That rig can't be updated. Press Remove, then Collapse to line.";
        var h = parseFloat(hm[1]);
        app.beginUndoGroup("Line: one shape");
        try {
            for (var i = 0; i < p.scenes.length; i++) {
                p.scenes[i].property("ADBE Mask Parade").property(CLOSE).property("ADBE Mask Shape").expression = expr(SCENEMARK, rig.name, "sceneClose").replace("SCENEH", r2(h));
            }
            if (!rig.property("ADBE Effect Parade").property("Line Zoom %")) addControls(rig, [["Line Zoom %", "s", 100]]);
            var wg = writeLines(comp, rig, p, h);
            for (i = 0; i < p.scenes.length; i++) zoomLayer(p.scenes[i], rig.name, wg);
        } finally {
            app.endUndoGroup();
        }
        return "Now the picture crops and zooms to the frame's width, and only turns solid at the end. Your keyframes are kept.";
    }

    // a layer that has its closing mask but not all of the zoom, as a run stopped part way would leave it
    function zoomMissing(l) {
        if (!sclExpr(l)) return true;
        var mp = l.property("ADBE Mask Parade");
        for (var i = 1; i <= mp.numProperties; i++) {
            var m = mp.property(i);
            if (m.name !== CLOSE && m.property("ADBE Mask Offset").expression.indexOf(SCENEMARK) !== 0) return true;
        }
        return false;
    }

    function lineIsOld(l) {
        var gr = l.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
        return tr(l).property("ADBE Opacity").expression.indexOf("c - 0.8") < 0;
    }

    // the lengths and easing from the panel, keeping where each move starts and the gaps between them
    function retime(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Press Collapse to line first.";
        var fx = function (n) { return rig.property("ADBE Effect Parade").property(n).property(1); };
        var kc = fx("Collapse %"), kr = fx("Reveal %"), ko = fx("Line Out %");
        if (kc.numKeys < 2) return "There are no Collapse % keys yet.";
        var at = kc.keyTime(1), oldEnd = kc.keyTime(2);
        var gapR = kr.numKeys > 1 ? kr.keyTime(1) - oldEnd : 0, oldR = kr.numKeys > 1 ? kr.keyTime(2) : 0;
        var gapO = ko.numKeys > 1 ? ko.keyTime(1) - oldR : 0;
        app.beginUndoGroup("Line: apply timing");
        try {
            ease(fx("Collapse %"), [[at, 0], [at + o.dur, 100]], EASES[o.easeC]);
            if (oldR) {
                var rs = at + o.dur + gapR;
                ease(fx("Reveal %"), [[rs, 0], [rs + o.reveal, 100]], EASES[o.easeR]);
                ease(fx("Line Out %"), [[rs + o.reveal + gapO, 0], [rs + o.reveal + gapO + o.out, 100]], OUT_EASE);
            }
        } finally {
            app.endUndoGroup();
        }
        return "Applied: collapse " + r2(o.dur) + "s, " + EASES[o.easeC].name + (oldR ? "; reveal " + r2(o.reveal) + "s, " + EASES[o.easeR].name + "." : ".");
    }

    // a point worked out by a temporary control on the layer itself, in that layer's comp
    function probeOn(host, exprs, t) {
        var wasLocked = host.locked, out = [];
        if (wasLocked) host.locked = false;
        var ctl = host.property("ADBE Effect Parade").addProperty("ADBE Point Control");
        try {
            var pr = ctl.property(1);
            for (var i = 0; i < exprs.length; i++) {
                pr.expression = exprs[i];
                pr.expressionEnabled = true;
                out.push(pr.valueAtTime(t, false));
                if (pr.expressionError) throw new Error(pr.expressionError);
            }
        } finally {
            ctl.remove();
            if (wasLocked) host.locked = true;
        }
        return out;
    }

    // the top of what a layer actually shows, in its own coordinates. A precomp's rectangle is its
    // whole frame, so look inside it; a layer filling the frame is a background and doesn't count
    function shownTop(l, t, depth) {
        var src = null;
        try { src = l.source; } catch (e) {}
        if (src instanceof CompItem && depth < 4) {
            var tt = (t - l.startTime) * 100 / (l.stretch || 100), top = Infinity;
            for (var pass = 0; pass < 2 && top === Infinity; pass++) {
                for (var i = 1; i <= src.numLayers; i++) {
                    var ch = src.layer(i);
                    if (!shows(ch) || !ch.enabled || ch.nullLayer || ch.guideLayer || ch.adjustmentLayer) continue;
                    if (pass === 0 && !ch.activeAtTime(tt)) continue;
                    var yt = shownTop(ch, tt, depth + 1);
                    var pts = probeOn(ch, ["var r = thisLayer.sourceRectAtTime(time, false); thisLayer.toComp([r.left + r.width / 2, " + yt + "]);",
                                           "var r = thisLayer.sourceRectAtTime(time, false); thisLayer.toComp([r.left, r.top]);",
                                           "var r = thisLayer.sourceRectAtTime(time, false); thisLayer.toComp([r.left + r.width, r.top + r.height]);"], tt);
                    if (Math.abs(pts[2][0] - pts[1][0]) > src.width * 0.9 && Math.abs(pts[2][1] - pts[1][1]) > src.height * 0.9) continue;
                    top = Math.min(top, pts[0][1]);
                }
            }
            if (top !== Infinity) return top;
        }
        return probeOn(l, ["var r = thisLayer.sourceRectAtTime(time, false); [r.left, r.top];"], t)[0][1];
    }

    // how far below its place a logo must start to be fully behind the line
    function riseFor(l, t, LY) {
        var yt = shownTop(l, t, 0);
        var q = probeOn(l, ["var r = thisLayer.sourceRectAtTime(time, false); thisLayer.toComp([r.left, " + yt + "]);"], t);
        return Math.max(0, LY - q[0][1]) + 2;
    }

    // ── collapse to line ──
    function collapse(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var old = findRig(comp);
        if (old) {
            var op = parts(comp, old);
            if (op.scenes.length && isSquashed(op.scenes[0])) return convert(comp, old, op);
            var stale = op.scenes.length && op.lines.length && lineIsOld(op.lines[0]);
            for (var si = 0; !stale && si < op.scenes.length; si++) stale = zoomMissing(op.scenes[si]);
            if (stale) return refresh(comp, old, op);
        }
        var sel = comp.selectedLayers, scenes = [], skipped = 0, i;
        for (i = 0; i < sel.length; i++) {
            var l = sel[i];
            if (isRig(l) || isLine(l) || isScene(l) || isLogo(l)) return "\"" + l.name + "\" is already part of a Line rig, and it is up to date. To collapse different layers, press Remove first.";
            if (!shows(l) || l.locked || !l.hasVideo) { skipped++; continue; }
            scenes.push(l);
        }
        if (!scenes.length) return "Select every layer of the scene.";
        var t = comp.time, top = scenes[0], x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (i = 0; i < scenes.length; i++) if (scenes[i].index < top.index) top = scenes[i];

        app.beginUndoGroup("Line: collapse");
        try {
            var sb = sceneBox(comp, scenes, t);
            x0 = sb.x0; y0 = sb.y0; x1 = sb.x1; y1 = sb.y1;
            var g = { x: (x0 + x1) / 2, w: x1 - x0, h: y1 - y0 }, name = freeName(comp);
            var nul = comp.layers.addNull(comp.duration);
            nul.name = name;
            nul.comment = RIG;
            nul.moveBefore(top);
            addControls(nul, [
                ["Collapse %", "s", 0], ["Reveal %", "s", 0], ["Line Out %", "s", 0],
                ["Line Y", "s", r2((y0 + y1) / 2)], ["Line Travel (px)", "s", Math.round(comp.height * o.travel / 100)],
                ["Line Thickness (px)", "s", o.thick], ["Line Color", "c", hex("2A0E7A")], ["Line Zoom %", "s", 100]
            ]);
            ease(nul.property("ADBE Effect Parade").property("Collapse %").property(1), [[t, 0], [t + o.dur, 100]], EASES[o.easeC]);

            var ln = comp.layers.addShape();
            ln.name = name + " line";
            ln.moveBefore(top);
            var v = ln.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
            v.addProperty("ADBE Vector Shape - Rect");
            v.addProperty("ADBE Vector Graphic - Fill");
            var gr = ln.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
            gr.property("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").expression = lineExpr(name, "size", g);
            gr.property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").expression = lineExpr(name, "color", g);
            tr(ln).property("ADBE Position").expression = lineExpr(name, "position", g);
            tr(ln).property("ADBE Opacity").expression = lineExpr(name, "opacity", g);

            for (i = 0; i < scenes.length; i++) {
                closeMask(scenes[i], name, y1 - y0);
                zoomLayer(scenes[i], name, g);
            }
            for (i = 0; i < sel.length; i++) sel[i].selected = false;
            nul.selected = true;
            return scenes.length + " layer" + (scenes.length === 1 ? "" : "s") + " collapse to a line over " + r2(o.dur) + "s. Now select the logo and press Reveal logo." +
                   (skipped ? " Skipped " + skipped + " (locked, audio or not a picture layer)." : "");
        } finally {
            app.endUndoGroup();
        }
    }

    // ── reveal logo ──
    function reveal(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Press Collapse to line first (or this comp has more than one Line rig: select its null too).";
        var p = parts(comp, rig), sel = comp.selectedLayers, logos = [], i, skipped = 0;
        if (!p.lines.length) return "That rig has no line.";
        for (i = 0; i < sel.length; i++) {
            var l = sel[i];
            if (isRig(l) || isLine(l) || isScene(l) || isLogo(l)) continue;
            if (!shows(l) || l.locked || opaExpr(l) || posExpr(l)) { skipped++; continue; }
            logos.push(l);
        }
        // logos from before Logo Rise had the distance fixed inside them: move it onto the null
        var addRise = !rig.property("ADBE Effect Parade").property("Logo Rise (px)");
        if (!logos.length && !(addRise && p.logos.length)) return "Select the logo, placed where it should end up." + (skipped ? " Skipped " + skipped + " (locked or already has expressions)." : "");
        var fx = rig.property("ADBE Effect Parade"), kc = fx.property("Collapse %").property(1), kr = fx.property("Reveal %").property(1);
        var at = kc.numKeys ? kc.keyTime(kc.numKeys) + 0.1 : comp.time, LY = fx.property("Line Y").property(1).value;
        app.beginUndoGroup("Line: reveal logo");
        try {
            // keys only the first time: after that the timing is yours
            if (!kr.numKeys) {
                ease(kr, [[at, 0], [at + o.reveal, 100]], EASES[o.easeR]);
                var ko = rig.property("ADBE Effect Parade").property("Line Out %").property(1);
                ease(ko, [[at + o.reveal + 0.25, 0], [at + o.reveal + 0.25 + o.out, 100]], OUT_EASE);
            }
            var measureAt = rig.property("ADBE Effect Parade").property("Reveal %").property(1);
            measureAt = measureAt.numKeys ? measureAt.keyTime(measureAt.numKeys) : comp.time;
            if (addRise) {
                // measured where they end up, where the rise has run out
                var need = 0, all = p.logos.concat(logos);
                for (i = 0; i < all.length; i++) need = Math.max(need, riseFor(all[i], measureAt, LY));
                addControls(rig, [["Logo Rise (px)", "s", r2(need)]]);
                for (i = 0; i < p.logos.length; i++) {
                    tr(p.logos[i]).property("ADBE Position").expression = expr(LOGOMARK, rig.name, "logoPosition");
                    tr(p.logos[i]).property("ADBE Opacity").expression = expr(LOGOMARK, rig.name, "logoOpacity");
                }
            }
            for (i = 0; i < logos.length; i++) {
                var c = logos[i];
                var mk = c.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
                mk.name = CLIP;
                mk.maskMode = c.property("ADBE Mask Parade").numProperties > 1 ? MaskMode.INTERSECT : MaskMode.ADD;
                mk.property("ADBE Mask Shape").expression = expr(LOGOMARK, rig.name, "logoClip");
                var g = tr(c), pos = g.property("ADBE Position");
                if (pos.dimensionsSeparated) pos.dimensionsSeparated = false;
                pos.expression = expr(LOGOMARK, rig.name, "logoPosition");
                g.property("ADBE Opacity").expression = expr(LOGOMARK, rig.name, "logoOpacity");
                // above the scene and under the line, so the line cuts across it
                c.moveAfter(p.lines[0]);
            }
        } finally {
            app.endUndoGroup();
        }
        var riseNow = rig.property("ADBE Effect Parade").property("Logo Rise (px)").property(1).value;
        if (!logos.length) return "Logo Rise (px) is now on the Line null, at " + Math.round(riseNow) + " px, measured from the visible logo. Lower it for a shorter, slower rise.";
        return (logos.length === 1 ? "The logo rises" : logos.length + " logo layers rise") + " from behind the line. Reveal % and Line Out % on the null hold the keys." +
               (skipped ? " Skipped " + skipped + " (locked or already has expressions)." : "");
    }

    function remove() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the Line null, or one of its layers.";
        var p = parts(comp, rig), i;
        app.beginUndoGroup("Line: remove");
        try {
            for (i = 0; i < p.scenes.length; i++) {
                if (sclExpr(p.scenes[i]).indexOf(SCENEMARK) === 0) tr(p.scenes[i]).property("ADBE Scale").expression = "";
                if (posExpr(p.scenes[i]).indexOf(SCENEMARK) === 0) tr(p.scenes[i]).property("ADBE Position").expression = "";
                var cm = p.scenes[i].property("ADBE Mask Parade").property(CLOSE);
                if (cm) cm.remove();
                var mpr = p.scenes[i].property("ADBE Mask Parade");
                for (var mi = 1; mi <= mpr.numProperties; mi++) {
                    var ex = mpr.property(mi).property("ADBE Mask Offset");
                    if (ex.expression.indexOf(SCENEMARK) === 0) ex.expression = "";
                }
            }
            for (i = 0; i < p.logos.length; i++) {
                tr(p.logos[i]).property("ADBE Position").expression = "";
                tr(p.logos[i]).property("ADBE Opacity").expression = "";
                var m = p.logos[i].property("ADBE Mask Parade").property(CLIP);
                if (m) m.remove();
            }
            for (i = 0; i < p.lines.length; i++) p.lines[i].remove();
            rig.remove();
            return "Removed. The layers are back as they were.";
        } finally {
            app.endUndoGroup();
        }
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
            g.add("statictext", undefined, label).preferredSize.width = 62;
            return g;
        }
        function field(g, key, dflt) {
            var f = g.add("edittext", undefined, getS(key, dflt));
            f.characters = 3;
            return f;
        }

        // messages go at the top: the bottom of a docked panel can be cut off
        var status = win.add("statictext", undefined,
            "Select every layer of the scene, put the playhead where it should start, then Collapse to line.",
            { multiline: true });
        status.preferredSize = [260, 46];

        var r1 = row("Collapse:");
        var dur = field(r1, "dur2", "1");
        r1.add("statictext", undefined, "sec  Thickness");
        var thick = field(r1, "thick", "4");
        r1.add("statictext", undefined, "px");
        var names = [];
        for (var ni = 0; ni < EASES.length; ni++) names.push(EASES[ni].name);
        var easeC = row("Easing:").add("dropdownlist", undefined, names);
        easeC.selection = idx(getS("easeC", "0"), names.length);
        var goC = win.add("button", undefined, "Collapse to line");

        var r2w = row("Reveal:");
        var rev = field(r2w, "rev", "1");
        r2w.add("statictext", undefined, "sec  Travel");
        var travel = field(r2w, "travel", "28");
        r2w.add("statictext", undefined, "%  Out");
        var out = field(r2w, "out", "0.5");
        var easeR = row("Easing:").add("dropdownlist", undefined, names);
        easeR.selection = idx(getS("easeR", "1"), names.length);
        var goR = win.add("button", undefined, "Reveal logo");
        var foot = win.add("group");
        foot.alignChildren = ["fill", "center"];
        var goT = foot.add("button", undefined, "Apply timing");
        goT.helpTip = "Put these lengths and easing on the rig, keeping where each move starts. Replaces the curves, so shape them by hand after this";
        var rm = foot.add("button", undefined, "Remove");

        function say(f) {
            try { status.text = f(); }
            catch (e) {
                var msg = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : "");
                status.text = msg;
                alert("Line could not finish.\n\n" + msg + "\n\nPress Cmd+Z once to undo it.", TITLE);
            }
        }
        function read() {
            var o = {
                dur: Math.max(0.1, num(dur.text, 1)), thick: Math.max(0.5, num(thick.text, 4)), travel: num(travel.text, 28),
                reveal: Math.max(0.1, num(rev.text, 1)), out: Math.max(0.1, num(out.text, 0.5)),
                easeC: easeC.selection ? easeC.selection.index : 0, easeR: easeR.selection ? easeR.selection.index : 1
            };
            putS("dur2", o.dur); putS("thick", o.thick); putS("travel", o.travel); putS("rev", o.reveal); putS("out", o.out);
            putS("easeC", o.easeC); putS("easeR", o.easeR);
            return o;
        }
        goC.onClick = function () { var o = read(); say(function () { return collapse(o); }); };
        goR.onClick = function () { var o = read(); say(function () { return reveal(o); }); };
        goT.onClick = function () { var o = read(); say(function () { return retime(o); }); };
        rm.onClick = function () { say(remove); };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    ui(thisObj);

})($.global.__LINE_HOST || this);
