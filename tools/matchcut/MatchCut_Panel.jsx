/*
    Match Cut  --  Studio Tools tab
    A zoom into one object, split by a cut: the whole scene zooms in with the object,
    the scene ends at the cut, and the object carries on and settles. No new layers and
    no parenting.

    WHEN THE SCENE ALREADY HANGS OFF THE OBJECT'S NULL
      Then it already zooms with the object and there is nothing to add. Untick Keep to
      put the 10 + 20 curve on that null. To end the first shot at the cut, click one of
      its layers first; that layer and anything parented to it end there.

    KEEP THE OBJECT'S KEYFRAMES (on by default)
      The object's own zoom stays exactly as it is. Each top null of the scene gets
      expressions that follow it frame by frame, so retiming the object's keys retimes
      the scene. The cut comes the "before" number of frames after the zoom starts; the
      "after" number and the eases aren't used. Off, it uses the keys described below.

    USE
      The object (a pill, say) must already go from small to big between two keyframes
      on its top null. Put the playhead between those two keyframes.
      1. Click the object in the viewer, press Set object.
      2. Press Build match cut. With nothing else selected it takes the whole scene
         showing when the zoom starts. To limit it, click those layers first.

    WHAT IT DOES
      Object's null   Scale and Position: small, the matching size at the cut, big.
                      Its two old keys are replaced; the others stay.
      The scene       Each top null gets Scale and Position, zooming round the object
                      at the same speed, then its layers end at the cut.
      The background  A plain layer filling the frame stays on through the cut. It gets
                      Scale only, round its own middle, so its edges can never show,
                      over the whole move. If the object has a next pair of keys (back
                      to small), the background goes back with them.
      Two moves on two different sets of layers, as a cut is normally made. The object
      and its null are split at the cut. The first set (named "... 0-10") does the first
      move and ends at the cut: almost still, then a spike (Ease in, 90). The original
      layers start at the cut and do the second move: the spike, then a long soft landing
      (Ease out, 97). The last key of one and the first key of the other share a frame
      and a place, where the two curves reach the same speed. The big size and position
      are the ones you already had. Layers you clicked that hang off the null, and any
      that already end by the cut, go with the first set and aren't split.

    Everything is ordinary keyframes: shape them in the Speed Graph afterwards.
    Cmd+Z once undoes a build.
*/
(function (thisObj) {

    var TITLE = "Match Cut";
    var SETTINGS = "StudioMatchCut";
    var object = null;
    var MARK = "// Studio Tools Match Cut";

    function getS(k, d) {
        try { if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k); } catch (e) {}
        return d;
    }
    function putS(k, v) { try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {} }
    function num(s, d) { var n = parseFloat(s); return isNaN(n) ? d : n; }
    function r2(v) { return Math.round(v * 100) / 100; }
    function tr(l) { return l.property("ADBE Transform Group"); }
    function rootOf(l) { while (l.parent) l = l.parent; return l; }
    function within(l, root) { return rootOf(l).index === root.index; }

    // the middle of a layer in comp space at a moment, through a temporary control on it
    function centreAt(l, t) {
        var wasLocked = l.locked;
        if (wasLocked) l.locked = false;
        var ctl = l.property("ADBE Effect Parade").addProperty("ADBE Point Control");
        try {
            var pr = ctl.property(1);
            pr.expression = "var b = thisLayer.sourceRectAtTime(time, false);\nthisLayer.toComp([b.left + b.width / 2, b.top + b.height / 2]);";
            pr.expressionEnabled = true;
            var p = pr.valueAtTime(t, false);
            if (pr.expressionError) throw new Error(pr.expressionError);
            return [p[0], p[1]];
        } finally {
            ctl.remove();
            if (wasLocked) l.locked = true;
        }
    }

    // the keys either side of a moment, or null
    function around(prop, t) {
        var a = 0, b = 0;
        for (var i = 1; i <= prop.numKeys; i++) {
            if (prop.keyTime(i) <= t + 0.0001) a = i;
            if (prop.keyTime(i) > t + 0.0001 && !b) b = i;
        }
        return (a && b) ? { from: prop.keyTime(a), to: prop.keyTime(b) } : null;
    }

    function dims(prop) {
        if (prop.propertyValueType === PropertyValueType.ThreeD) return 3;
        if (prop.propertyValueType === PropertyValueType.TwoD) return 2;
        return 1;
    }

    function easeList(prop, speeds, inf) {
        var out = [], n = dims(prop);
        for (var i = 0; i < n; i++) out.push(new KeyframeEase(n === 1 ? speeds[0] : speeds[i], Math.max(0.1, Math.min(100, inf))));
        return out;
    }

    function drawsAt(l, t) {
        if (l instanceof CameraLayer || l instanceof LightLayer) return false;
        if (!l.enabled || l.nullLayer || l.guideLayer || l.adjustmentLayer || !l.hasVideo) return false;
        if (!l.activeAtTime(t)) return false;
        return tr(l).property("ADBE Opacity").valueAtTime(t, false) > 0;
    }

    // a plain picture filling the frame: a precomp that size may be a whole shot, so it doesn't count
    function isBackground(comp, l, t) {
        var src = null;
        try { src = l.source; } catch (e) {}
        if (l.parent || src instanceof CompItem) return false;
        var ctl = l.property("ADBE Effect Parade").addProperty("ADBE Point Control"), q = [];
        try {
            var pr = ctl.property(1);
            pr.expression = "var b = thisLayer.sourceRectAtTime(time, false);\nthisLayer.toComp([b.left, b.top]);";
            pr.expressionEnabled = true;
            q.push(pr.valueAtTime(t, false));
            pr.expression = "var b = thisLayer.sourceRectAtTime(time, false);\nthisLayer.toComp([b.left + b.width, b.top + b.height]);";
            q.push(pr.valueAtTime(t, false));
        } finally {
            ctl.remove();
        }
        return Math.abs(q[1][0] - q[0][0]) >= comp.width * 0.95 && Math.abs(q[1][1] - q[0][1]) >= comp.height * 0.95;
    }

    function dist(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])); }

    // a run of keys joined by one curve shape: long flat handles at the still ends (ease %), and
    // next to nothing at the cut. Speed there is the average, which a 0.1% handle barely feels
    function setKeys(prop, list) {
        var q, d, n = dims(prop);
        var spatial = prop.propertyValueType === PropertyValueType.TwoD_SPATIAL || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL;
        for (q = 0; q < list.length; q++) prop.setValueAtTime(list[q].t, list[q].v);
        function avg(A, B) {
            var dt = B.t - A.t, o = [];
            if (spatial) { o.push(dist(A.v, B.v) / dt); return o; }
            for (d = 0; d < n; d++) o.push((B.v[d] - A.v[d]) / dt);
            return o;
        }
        function zeros() { var o = []; for (d = 0; d < (spatial ? 1 : n); d++) o.push(0); return o; }
        for (q = 0; q < list.length; q++) {
            var i = prop.nearestKeyIndex(list[q].t), P = q > 0 ? list[q - 1] : null, N = q < list.length - 1 ? list[q + 1] : null;
            var still = list[q].still;
            var inE = easeList(prop, (P && !still) ? avg(P, list[q]) : zeros(), still ? list[q].ease : 0.1);
            var outE = easeList(prop, (N && !still) ? avg(list[q], N) : zeros(), still ? list[q].ease : 0.1);
            prop.setTemporalEaseAtKey(i, inE, outE);
            if (spatial) {
                // straight lines between keys, so the path can't bow across the cut
                prop.setSpatialAutoBezierAtKey(i, false);
                prop.setSpatialContinuousAtKey(i, false);
                var flat = [];
                for (d = 0; d < list[q].v.length; d++) flat.push(0);
                prop.setSpatialTangentsAtKey(i, flat, flat);
            }
        }
    }

    // how many times its average speed one of these curves reaches at the cut
    function peakOf(ease) {
        var x1 = ease / 100, h = 0.001, best = 0;
        for (var i = 1; i < 2000; i++) {
            var t = i / 2000;
            var dx = 6 * (1 - t) * t * (1 - h - x1) + 3 * (1 - t) * (1 - t) * x1 + 3 * t * t * h;
            var dy = 6 * (1 - t) * t * (1 - h) + 3 * t * t * h;
            if (dx > 0 && dy / dx > best) best = dy / dx;
        }
        return best;
    }

    function clearBetween(prop, a, b) {
        for (var i = prop.numKeys; i >= 1; i--) {
            var k = prop.keyTime(i);
            if (k >= a - 0.0001 && k <= b + 0.0001) prop.removeKey(i);
        }
    }

    function quoted(name) { return '"' + name.replace(/"/g, '\\"') + '"'; }

    // the scene follows the object live: its zoom since the start key, and where its middle has gone
    function followHead(ob, nu, t0, bgAmt) {
        return [
            MARK + ": follows " + nu.name + " from " + r2(t0) + "s.",
            'var ob = thisComp.layer(' + quoted(ob.name) + '), nu = thisComp.layer(' + quoted(nu.name) + '), t0 = ' + t0 + ';',
            'var z = time <= t0 ? 1 : 1 + (nu.transform.scale.value[0] / nu.transform.scale.valueAtTime(t0)[0] - 1) * ' + bgAmt + ';'
        ].join("\n") + "\n";
    }
    function followScale(ob, nu, t0, bgAmt) {
        return followHead(ob, nu, t0, bgAmt) + 'var q = [value[0] * z, value[1] * z];\nif (value.length > 2) q.push(value[2]);\nq;';
    }
    function followPosition(ob, nu, t0) {
        return followHead(ob, nu, t0, 1) + [
            'if (time <= t0) { value; } else {',
            '  var b = ob.sourceRectAtTime(t0, false), m = [b.left + b.width / 2, b.top + b.height / 2];',
            '  var c0 = ob.toComp(m, t0), c1 = ob.toComp(m);',
            '  var q = [c1[0] + (value[0] - c0[0]) * z, c1[1] + (value[1] - c0[1]) * z];',
            '  if (value.length > 2) q.push(value[2]);',
            '  q;',
            '}'
        ].join("\n");
    }

    function setObject() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers;
        if (sel.length !== 1) return "Click just the object in the viewer, so one layer is selected.";
        var root = rootOf(sel[0]), keys = around(tr(root).property("ADBE Scale"), comp.time);
        if (!keys) return "\"" + root.name + "\" has no Scale keys either side of the playhead. Put the playhead between its small and big keys.";
        object = sel[0];
        return "Object: \"" + object.name + "\", top null \"" + root.name + "\". Now press Build match cut for the whole scene, or click the layers to limit it first.";
    }

    function build(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        if (!object) return "Click the object and press Set object first.";
        var P = rootOf(object), sP = tr(P).property("ADBE Scale"), pP = tr(P).property("ADBE Position");
        var keys = around(sP, comp.time);
        if (!keys) return "\"" + P.name + "\" has no Scale keys either side of the playhead. Put the playhead between its small and big keys.";
        if (sP.expression || pP.expression) return "\"" + P.name + "\" has an expression on Scale or Position. Clear it first.";

        var sel = comp.selectedLayers, roots = [], i, j, skipped = [], t00 = keys.from;
        function addRoot(l) {
            var r = rootOf(l), dup = r.index === P.index;
            for (var n = 0; n < roots.length; n++) if (roots[n].index === r.index) dup = true;
            for (n = 0; n < skipped.length; n++) if (skipped[n] === r.name) dup = true;
            if (dup) return;
            if (r.locked || tr(r).property("ADBE Scale").expression || tr(r).property("ADBE Position").expression) { skipped.push(r.name); return; }
            roots.push(r);
        }
        for (i = 0; i < sel.length; i++) addRoot(sel[i]);
        // nothing else selected: the whole scene that is showing when the zoom starts
        if (!roots.length) {
            for (i = 1; i <= comp.numLayers; i++) if (drawsAt(comp.layer(i), t00)) addRoot(comp.layer(i));
        }
        // layers the user clicked that hang off the object's own null: they only need to end at the cut
        var cutKids = [];
        for (i = 0; i < sel.length; i++) {
            if (sel[i].index === object.index || sel[i].index === P.index || !within(sel[i], P)) continue;
            cutKids.push(sel[i]);
        }
        function endKids(when) {
            var n = 0;
            for (var c = 1; c <= comp.numLayers; c++) {
                var L = comp.layer(c), a = L;
                while (a) {
                    var hit = false;
                    for (var d = 0; d < cutKids.length; d++) if (cutKids[d].index === a.index) hit = true;
                    if (hit) break;
                    a = a.parent;
                }
                if (a && L.outPoint > when) { L.outPoint = when; n++; }
            }
            return n;
        }
        if (o.keep && !roots.length) {
            if (!cutKids.length) return "Everything showing already hangs off \"" + P.name + "\", so it already zooms with the object and there is nothing to add. For the 10 + 20 curve, untick Keep and press Build. To end the first shot at the cut, click one of its layers first.";
            var whenK = keys.from + o.first * comp.frameDuration, nK;
            app.beginUndoGroup("Match Cut: end at the cut");
            try { nK = endKids(whenK); } finally { app.endUndoGroup(); }
            return nK + " layer" + (nK === 1 ? "" : "s") + " now end at " + r2(whenK) + "s, " + o.first + " frames in. Your zoom is untouched.";
        }

        if (o.keep) {
            var tcut = keys.from + o.first * comp.frameDuration, cutN = 0, names = [], bgNames = [];
            app.beginUndoGroup("Match Cut: scene follows");
            try {
                for (i = 0; i < roots.length; i++) {
                    var Rk = roots[i];
                    if (isBackground(comp, Rk, keys.from)) {
                        tr(Rk).property("ADBE Scale").expression = followScale(object, P, keys.from, o.bg);
                        bgNames.push(Rk.name);
                        continue;
                    }
                    if (tr(Rk).property("ADBE Position").dimensionsSeparated) tr(Rk).property("ADBE Position").dimensionsSeparated = false;
                    tr(Rk).property("ADBE Scale").expression = followScale(object, P, keys.from, 1);
                    tr(Rk).property("ADBE Position").expression = followPosition(object, P, keys.from);
                    names.push(Rk.name);
                    for (j = 1; j <= comp.numLayers; j++) {
                        if (within(comp.layer(j), Rk) && comp.layer(j).outPoint > tcut) { comp.layer(j).outPoint = tcut; cutN++; }
                    }
                }
            } finally {
                app.endUndoGroup();
            }
            return "Your zoom on \"" + P.name + "\" is kept and the scene follows it. Cut at " + r2(tcut) + "s, " + o.first + " frames in. Scene: " + (names.join(", ") || "none") + "; ending at the cut: " + cutN + ". Background: " + (bgNames.join(", ") || "none") + "." +
                   (skipped.length ? " Skipped " + skipped.join(", ") + ": locked or expressions on it." : "");
        }

        var fd = comp.frameDuration, t0 = keys.from, tc = t0 + o.first * fd, t1 = tc + o.second * fd, oldEnd = keys.to;
        var s0 = sP.valueAtTime(t0, true), s1 = sP.valueAtTime(oldEnd, true);
        var p0 = pP.valueAtTime(t0, true), p1 = pP.valueAtTime(oldEnd, true);
        if (!(s0[0] > 0) || !(s1[0] > 0)) return "\"" + P.name + "\" needs a Scale above 0 at both keys.";
        var nextA = -1, nextB = -1;
        for (i = 1; i <= sP.numKeys; i++) {
            if (sP.keyTime(i) > oldEnd + 0.0001) {
                if (nextA < 0) nextA = sP.keyTime(i);
                else if (nextB < 0) nextB = sP.keyTime(i);
            }
        }
        var Z = s1[0] / s0[0];
        if (Math.abs(Z - 1) < 0.001) return "\"" + P.name + "\" is the same size at both keys, so there is no zoom to split.";

        // the share of the move before the cut that gives both curves the same speed there
        var rateA = peakOf(o.easeA) / o.first, rateB = peakOf(o.easeB) / o.second;
        var u = rateB / (rateA + rateB), zc = 1 + (Z - 1) * u;
        var C0 = centreAt(object, t0), C1 = centreAt(object, oldEnd);
        var off = [C0[0] - p0[0], C0[1] - p0[1]];
        function vec(a, f) { var q = []; for (var n = 0; n < a.length; n++) q.push(a[n] * f); return q; }
        function centre(u0) { return [C0[0] + (C1[0] - C0[0]) * u0, C0[1] + (C1[1] - C0[1]) * u0]; }
        function nullAt(u0, z0) {
            var c = centre(u0), q = p0.slice(0);
            q[0] = c[0] - off[0] * z0;
            q[1] = c[1] - off[1] * z0;
            return q;
        }

        app.beginUndoGroup("Match Cut");
        try {
            if (pP.dimensionsSeparated) pP.dimensionsSeparated = false;
            var mid = nullAt(u, zc), scMid = vec(s0, zc);

            // split at the cut. Everything under the null is looked at before anything moves
            var under = [];
            for (i = 1; i <= comp.numLayers; i++) {
                if (comp.layer(i).index !== P.index && within(comp.layer(i), P)) under.push(comp.layer(i));
            }
            function clicked(L) {
                for (var a = L; a; a = a.parent) {
                    for (var d = 0; d < cutKids.length; d++) if (cutKids[d].index === a.index) return true;
                }
                return false;
            }
            var firstNull = P.duplicate();
            firstNull.name = P.name + " 0-" + o.first;
            var pairs = [{ from: P, to: firstNull }], copied = 0, ended = 0, q;
            for (i = 0; i < under.length; i++) {
                var U = under[i];
                if (U.inPoint >= tc) continue;
                if (clicked(U) || U.outPoint <= tc + 0.0001) { pairs.push({ from: U, to: U }); ended++; continue; }
                var dup = U.duplicate();
                dup.name = U.name + " 0-" + o.first;
                pairs.push({ from: U, to: dup });
                U.inPoint = tc;
                copied++;
            }
            for (i = 1; i < pairs.length; i++) {
                var up = pairs[i].from.parent;
                for (q = 0; up && q < pairs.length; q++) {
                    if (pairs[q].from.index === up.index) {
                        if (pairs[q].to.index !== up.index) pairs[i].to.setParentWithJump(pairs[q].to);
                        break;
                    }
                }
                if (pairs[i].to.outPoint > tc) pairs[i].to.outPoint = tc;
            }
            firstNull.outPoint = tc;
            P.inPoint = tc;

            // the first set: its keys from the start of the zoom on are replaced
            var sA = tr(firstNull).property("ADBE Scale"), pA = tr(firstNull).property("ADBE Position");
            clearBetween(sA, t0, comp.duration + 1);
            clearBetween(pA, t0, comp.duration + 1);
            setKeys(sA, [{ t: t0, v: s0, still: true, ease: o.easeA }, { t: tc, v: scMid }]);
            setKeys(pA, [{ t: t0, v: p0, still: true, ease: o.easeA }, { t: tc, v: mid }]);
            // the original layers: same frame and place, then on to the big size
            clearBetween(sP, t0, oldEnd);
            clearBetween(pP, t0, oldEnd);
            setKeys(sP, [{ t: tc, v: scMid }, { t: t1, v: s1, still: true, ease: o.easeB }]);
            setKeys(pP, [{ t: tc, v: mid }, { t: t1, v: p1, still: true, ease: o.easeB }]);

            var trimmed = 0, bgs = [], shots = [];
            for (i = 0; i < roots.length; i++) {
                var R = roots[i], sR = tr(R).property("ADBE Scale"), pR = tr(R).property("ADBE Position");
                if (isBackground(comp, R, t0)) {
                    // never cut, never moved: its edges can't come into the frame
                    var g0 = sR.valueAtTime(t0, true), Zb = 1 + (Z - 1) * o.bg, gb = vec(g0, Zb);
                    clearBetween(sR, t0, t1);
                    setKeys(sR, [{ t: t0, v: g0, still: true, ease: o.easeA }, { t: tc, v: vec(g0, 1 + (Zb - 1) * u) }, { t: t1, v: gb, still: true, ease: o.easeB }]);
                    if (nextB > 0 && nextB > t1) {
                        clearBetween(sR, Math.max(nextA, t1 + 0.001), nextB);
                        setKeys(sR, [{ t: Math.max(nextA, t1 + comp.frameDuration), v: gb, still: true, ease: 33 }, { t: nextB, v: g0, still: true, ease: 33 }]);
                    }
                    bgs.push(R.name);
                    continue;
                }
                shots.push(R.name);
                if (pR.dimensionsSeparated) pR.dimensionsSeparated = false;
                var a0 = sR.valueAtTime(t0, true), b0 = pR.valueAtTime(t0, true);
                // zooms round the object: a point on the object stays on the object
                var bc = b0.slice(0);
                var cA = centre(u);
                bc[0] = cA[0] + (b0[0] - C0[0]) * zc;
                bc[1] = cA[1] + (b0[1] - C0[1]) * zc;
                var ac = vec(a0, zc);
                clearBetween(sR, t0, tc);
                clearBetween(pR, t0, tc);
                setKeys(sR, [{ t: t0, v: a0, still: true, ease: o.easeA }, { t: tc, v: ac }]);
                setKeys(pR, [{ t: t0, v: b0, still: true, ease: o.easeA }, { t: tc, v: bc }]);
                // the first shot ends at the cut
                for (j = 1; j <= comp.numLayers; j++) {
                    var L = comp.layer(j);
                    if (within(L, R) && L.outPoint > tc) { L.outPoint = tc; trimmed++; }
                }
            }
        } finally {
            app.endUndoGroup();
        }
        return "Cut at " + r2(tc) + "s. \"" + firstNull.name + "\" does the first " + o.first + " frames with " + copied + " copied layer" + (copied === 1 ? "" : "s") + " and " + ended + " ending there; \"" + P.name + "\" does the next " + o.second + ". Zoom " + r2(Z) + "x, " + Math.round(zc * 100) + "% of the small size at the cut. Separate scene nulls: " + (shots.join(", ") || "none") + "; ending at the cut: " + trimmed + ". Background: " + (bgs.join(", ") || "none") + "." +
               (skipped.length ? " Skipped " + skipped.join(", ") + ": locked or expressions on it." : "");
    }

    // ── panel ──
    function ui(host) {
        var win = (host instanceof Panel || host instanceof Group) ? host
                : new Window("palette", TITLE, undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 5;
        win.margins = 10;

        var status = win.add("statictext", undefined,
            "Put the playhead between the object's small and big keys, click the object, press Set object.",
            { multiline: true });
        status.preferredSize = [260, 76];

        var r = win.add("group");
        r.alignChildren = ["left", "center"];
        r.add("statictext", undefined, "Frames:");
        var first = r.add("edittext", undefined, getS("first", "10"));
        first.characters = 3;
        r.add("statictext", undefined, "before the cut");
        var second = r.add("edittext", undefined, getS("second", "20"));
        second.characters = 3;
        r.add("statictext", undefined, "after");

        var r2w = win.add("group");
        r2w.alignChildren = ["left", "center"];
        r2w.add("statictext", undefined, "Background:");
        var bgAmt = r2w.add("edittext", undefined, getS("bg", "100"));
        bgAmt.characters = 3;
        r2w.add("statictext", undefined, "% of the zoom");
        var r3w = win.add("group");
        r3w.alignChildren = ["left", "center"];
        r3w.add("statictext", undefined, "Ease in:");
        var easeInF = r3w.add("edittext", undefined, getS("easeIn", "90"));
        easeInF.characters = 3;
        r3w.add("statictext", undefined, "out:");
        var easeOutF = r3w.add("edittext", undefined, getS("easeOut", "97"));
        easeOutF.characters = 3;
        easeInF.helpTip = "First half: higher stays still longer, then spikes harder into the cut";
        easeOutF.helpTip = "Second half: higher drops off the spike faster, with a longer soft landing";

        var keep = win.add("checkbox", undefined, "Keep the object's keyframes (scene follows them)");
        keep.value = getS("keep", "1") === "1";

        var goO = win.add("button", undefined, "Set object");
        var goB = win.add("button", undefined, "Build match cut");

        function say(f) {
            try { status.text = f(); }
            catch (e) {
                var msg = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : "");
                status.text = msg;
                alert("Match Cut could not finish.\n\n" + msg + "\n\nPress Cmd+Z once to undo it.", TITLE);
            }
        }
        goO.onClick = function () { say(setObject); };
        goB.onClick = function () {
            var o = { first: Math.max(1, Math.round(num(first.text, 10))), second: Math.max(1, Math.round(num(second.text, 20))), bg: Math.max(0, num(bgAmt.text, 100)) / 100,
                       easeA: Math.max(1, Math.min(99, num(easeInF.text, 90))), easeB: Math.max(1, Math.min(99, num(easeOutF.text, 97))) };
            o.keep = keep.value;
            putS("keep", o.keep ? 1 : 0);
            putS("easeIn", o.easeA); putS("easeOut", o.easeB); putS("first", o.first); putS("second", o.second); putS("bg", o.bg * 100);
            say(function () { return build(o); });
        };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    ui(thisObj);

})($.global.__MATCHCUT_HOST || this);
