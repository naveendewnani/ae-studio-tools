/*
    Retime  --  Studio Tools tab
    Change the timing of an animation by editing its real keyframes: how fast each move
    is, how far apart the layers start, and when it all happens. No expressions.

    USE
      Inside a scene, select the layers to change (one element, three cards, all of it).
      Or, in the edit, select a scene's precomp layer: everything inside it changes.
      Press a button, or type exact numbers and press Apply. Each press works on the
      timing as it is now, so pressing Faster twice is faster again.

    WHAT IT CHANGES
      Keyframe times only, on every keyed property of the chosen layers (transform,
      masks, effects, text animators). Values and eases stay as they are. The first
      retime of a layer saves its original key times in the layer's comment, so Reset
      puts them back however many times you have pressed things. Cmd+Z undoes one press.

      Speed     each layer's moves get shorter or longer; each still starts where it did
      Spacing   the gaps between the layers' start times grow or shrink (the first stays)
      Shift     everything moves earlier or later by whole frames
*/
(function (thisObj) {

    var TITLE = "Retime";
    var SETTINGS = "StudioRetime";
    var TAG = "[retime original] ";

    function getS(k, d) {
        try { if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k); } catch (e) {}
        return d;
    }
    function putS(k, v) { try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {} }
    function num(s, d) { var n = parseFloat(s); return isNaN(n) ? d : n; }

    // ---------- which layers ----------

    function targets(comp) {
        var sel = comp.selectedLayers, out = [], scenes = 0, i, j;
        for (i = 0; i < sel.length; i++) {
            var L = sel[i];
            if (L.source instanceof CompItem) {
                var inner = L.source;
                for (j = 1; j <= inner.numLayers; j++) out.push(inner.layer(j));
                scenes++;
            } else out.push(L);
        }
        return { layers: out, scenes: scenes };
    }

    // every keyed property on a layer, with its index path from the layer
    function keyed(L) {
        var list = [];
        (function walk(g, path) {
            for (var i = 1; i <= g.numProperties; i++) {
                var p = g.property(i);
                if (!p) continue;
                if (p.propertyType === PropertyType.PROPERTY) {
                    if (p.numKeys > 0) list.push({ prop: p, path: path.concat([i]) });
                } else walk(p, path.concat([i]));
            }
        })(L, []);
        return list;
    }

    function byPath(L, path) {
        var p = L;
        for (var i = 0; i < path.length; i++) { p = p.property(path[i]); if (!p) return null; }
        return p;
    }

    function firstKey(list) {
        var best = null;
        for (var i = 0; i < list.length; i++) {
            var t = list[i].prop.keyTime(1);
            if (best === null || t < best) best = t;
        }
        return best;
    }

    // ---------- moving keys without losing anything ----------

    function readKey(p, k) {
        var o = { v: p.keyValue(k), ii: p.keyInInterpolationType(k), oi: p.keyOutInterpolationType(k) };
        try { o.ie = p.keyInTemporalEase(k); o.oe = p.keyOutTemporalEase(k); } catch (e) {}
        try { o.tc = p.keyTemporalContinuous(k); o.ta = p.keyTemporalAutoBezier(k); } catch (e) {}
        if (p.isSpatial) {
            try { o.it = p.keyInSpatialTangent(k); o.ot = p.keyOutSpatialTangent(k); } catch (e) {}
            try { o.sc = p.keySpatialContinuous(k); o.sa = p.keySpatialAutoBezier(k); o.rv = p.keyRoving(k); } catch (e) {}
        }
        return o;
    }

    function writeKey(p, t, o) {
        var k = p.addKey(t);
        p.setValueAtKey(k, o.v);
        k = p.nearestKeyIndex(t);
        try { p.setInterpolationTypeAtKey(k, o.ii, o.oi); } catch (e) {}
        if (o.ie) try { p.setTemporalEaseAtKey(k, o.ie, o.oe); } catch (e) {}
        if (o.tc !== undefined) try { p.setTemporalContinuousAtKey(k, o.tc); p.setTemporalAutoBezierAtKey(k, o.ta); } catch (e) {}
        if (o.it) try { p.setSpatialTangentsAtKey(k, o.it, o.ot); } catch (e) {}
        if (o.sc !== undefined) try { p.setSpatialContinuousAtKey(k, o.sc); p.setSpatialAutoBezierAtKey(k, o.sa); } catch (e) {}
        if (o.rv) try { p.setRovingAtKey(k, true); } catch (e) {}
    }

    // newTimes: one time per existing key, same order
    // exact: restore times as given (Reset); otherwise snap to whole frames
    function moveKeys(p, newTimes, fd, exact) {
        var n = p.numKeys, keys = [], k;
        for (k = 1; k <= n; k++) keys.push(readKey(p, k));
        var last = -1e9;
        for (k = 0; k < n; k++) {                       // never two keys on one frame
            var t = exact ? newTimes[k] : Math.round(newTimes[k] / fd) * fd;
            if (t <= last) t = last + (exact ? fd / 10 : fd);
            newTimes[k] = last = t;
        }
        while (p.numKeys) p.removeKey(1);
        for (k = 0; k < n; k++) writeKey(p, newTimes[k], keys[k]);
    }

    // ---------- the original timing, kept in the layer comment ----------

    // stored as plain text, "1.2.3=0.5,1.17;1.4=0.2,0.9", read back without eval
    function loadOriginal(L) {
        var c = L.comment || "", i = c.indexOf(TAG);
        if (i < 0) return null;
        var body = c.substring(i + TAG.length).split("\n")[0], out = [], parts = body.split(";");
        for (var j = 0; j < parts.length; j++) {
            var kv = parts[j].split("=");
            if (kv.length !== 2) return null;
            var path = kv[0].split("."), times = kv[1].split(","), a, b;
            for (a = 0; a < path.length; a++) { path[a] = parseInt(path[a], 10); if (isNaN(path[a])) return null; }
            for (b = 0; b < times.length; b++) { times[b] = parseFloat(times[b]); if (isNaN(times[b])) return null; }
            out.push({ path: path, times: times });
        }
        return out.length ? out : null;
    }

    function saveOriginal(L, list) {
        if (loadOriginal(L)) return;
        var parts = [];
        for (var i = 0; i < list.length; i++) {
            var p = list[i].prop, times = [];
            for (var k = 1; k <= p.numKeys; k++) times.push(p.keyTime(k));
            parts.push(list[i].path.join(".") + "=" + times.join(","));
        }
        var c = L.comment || "";
        L.comment = (c ? c + "\n" : "") + TAG + parts.join(";");
    }

    function clearOriginal(L) {
        var c = L.comment || "", i = c.indexOf(TAG);
        if (i < 0) return;
        var rest = c.substring(i + TAG.length), nl = rest.indexOf("\n");
        L.comment = (c.substring(0, i) + (nl >= 0 ? rest.substring(nl + 1) : "")).replace(/\n$/, "");
    }

    // ---------- actions ----------

    function retime(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var T = targets(comp);
        if (!T.layers.length) return "Select layers, or a scene's precomp layer in the edit.";

        var sets = [], g0 = null, i, j, k;
        for (i = 0; i < T.layers.length; i++) {
            var list = keyed(T.layers[i]);
            if (!list.length) continue;
            var f = firstKey(list);
            sets.push({ layer: T.layers[i], list: list, k0: f });
            if (g0 === null || f < g0) g0 = f;
        }
        if (!sets.length) return "None of those layers has keyframes.";

        var fd = (T.layers[0].containingComp || comp).frameDuration;
        var speed = Math.max(10, o.speed) / 100, spacing = Math.max(0, o.spacing) / 100, shift = o.shift * fd;
        var moved = 0;
        app.beginUndoGroup("Retime");
        try {
            for (i = 0; i < sets.length; i++) {
                var s = sets[i];
                saveOriginal(s.layer, s.list);
                var newStart = g0 + (s.k0 - g0) * spacing + shift;
                for (j = 0; j < s.list.length; j++) {
                    var p = s.list[j].prop, times = [];
                    for (k = 1; k <= p.numKeys; k++) times.push(newStart + (p.keyTime(k) - s.k0) / speed);
                    moveKeys(p, times, fd);
                    moved++;
                }
            }
        } finally {
            app.endUndoGroup();
        }
        return "Retimed " + moved + " keyed properties on " + sets.length + " layers" +
               (T.scenes ? " inside " + T.scenes + (T.scenes > 1 ? " scenes" : " scene") : "") + ". Reset goes back to the original.";
    }

    function reset() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var T = targets(comp);
        if (!T.layers.length) return "Select layers, or a scene's precomp layer in the edit.";
        var done = 0, skipped = 0;
        app.beginUndoGroup("Retime: reset");
        try {
            for (var i = 0; i < T.layers.length; i++) {
                var L = T.layers[i], snap = loadOriginal(L);
                if (!snap) continue;
                var fd = L.containingComp.frameDuration;
                for (var j = 0; j < snap.length; j++) {
                    var p = byPath(L, snap[j].path);
                    if (!p || p.numKeys !== snap[j].times.length) { skipped++; continue; }
                    moveKeys(p, snap[j].times.slice(0), fd, true);
                }
                clearOriginal(L);
                done++;
            }
        } finally {
            app.endUndoGroup();
        }
        if (!done) return "Nothing to reset: those layers haven't been retimed.";
        return "Back to the original timing on " + done + " layers." +
               (skipped ? " " + skipped + " properties were skipped because keys were added or deleted since." : "");
    }

    // ---------- panel ----------

    function ui(host) {
        var win = (host instanceof Panel || host instanceof Group) ? host
                : new Window("palette", TITLE, undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 5;
        win.margins = 10;

        var status = win.add("statictext", undefined,
            "Select layers in a scene, or a scene's precomp layer in the edit.",
            { multiline: true });
        status.preferredSize = [260, 48];

        function say(f) {
            try { status.text = f(); }
            catch (e) {
                var msg = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : "");
                status.text = msg;
                alert("Retime could not finish.\n\n" + msg + "\n\nPress Cmd+Z once to undo it.", TITLE);
            }
        }
        function quick(label, o) {
            return function () { say(function () { return retime(o); }); };
        }
        function pair(label, a, oa, b, ob) {
            var g = win.add("group");
            g.alignChildren = ["fill", "center"];
            g.add("statictext", undefined, label).preferredSize.width = 62;
            var x = g.add("button", undefined, a), y = g.add("button", undefined, b);
            x.onClick = quick(a, oa);
            y.onClick = quick(b, ob);
        }
        pair("Speed:", "Slower", { speed: 90, spacing: 100, shift: 0 }, "Faster", { speed: 111, spacing: 100, shift: 0 });
        pair("Spacing:", "Tighter", { speed: 100, spacing: 85, shift: 0 }, "Looser", { speed: 100, spacing: 118, shift: 0 });
        pair("Shift:", "2f earlier", { speed: 100, spacing: 100, shift: -2 }, "2f later", { speed: 100, spacing: 100, shift: 2 });

        var exact = win.add("panel", undefined, "Exact");
        exact.alignChildren = ["fill", "top"];
        exact.margins = [8, 12, 8, 8];
        function field(label, key, dflt, note) {
            var g = exact.add("group");
            g.alignChildren = ["left", "center"];
            g.add("statictext", undefined, label).preferredSize.width = 54;
            var e = g.add("edittext", undefined, getS(key, dflt));
            e.characters = 4;
            g.add("statictext", undefined, note);
            return e;
        }
        var fSpeed = field("Speed:", "speed", "100", "%  (150 = faster)");
        var fSpacing = field("Spacing:", "spacing", "100", "%  (50 = half the gaps)");
        var fShift = field("Shift:", "shift", "0", "frames  (-5 = earlier)");

        var b = win.add("group");
        b.alignChildren = ["fill", "center"];
        var go = b.add("button", undefined, "Apply");
        var rs = b.add("button", undefined, "Reset to original");

        go.onClick = function () {
            var o = { speed: num(fSpeed.text, 100), spacing: num(fSpacing.text, 100), shift: Math.round(num(fShift.text, 0)) };
            putS("speed", o.speed); putS("spacing", o.spacing); putS("shift", o.shift);
            say(function () { return retime(o); });
        };
        rs.onClick = function () { say(reset); };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    if ($.global.__RETIME_TEST) { $.global.__RETIME_API = { retime: retime, reset: reset }; return; }   // headless tests
    ui(thisObj);

})($.global.__RETIME_HOST || this);
