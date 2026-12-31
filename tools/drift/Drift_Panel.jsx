/*
    Drift  --  Studio Tools tab
    A slow, continuous zoom over a whole scene, so it never sits still, without touching
    any of its layers, parents or nulls.

    USE
      Set the work area to the scene (B and N on the timeline), pick a direction, an
      amount and a curve, press Add drift.

    WHAT IT MAKES
      One adjustment layer on top of the comp, only as long as the work area, with a
      Transform effect keyed on it. Everything under it zooms together. Nothing else
      changes, so other scenes can't be affected. Zoom out runs from the amount down to
      100% rather than below it, so the frame's edges can never show. To change it, edit
      its keyframes; to get rid of it, select it and press Remove, or just delete it.
      Layers you want left out of the zoom (a logo, say) can go above it.
*/
(function (thisObj) {

    var TITLE = "Drift";
    var SETTINGS = "StudioDrift";
    var RIG = "Studio Tools Drift";
    var DIRECTIONS = ["Zoom in", "Zoom out"];
    var CURVES = [
        { name: "Even (linear)", linear: true },
        { name: "Soft start and end", out: 33, inn: 33 },
        { name: "Soft end", out: 10, inn: 70 }
    ];

    function getS(k, d) {
        try { if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k); } catch (e) {}
        return d;
    }
    function putS(k, v) { try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {} }
    function num(s, d) { var n = parseFloat(s); return isNaN(n) ? d : n; }
    function idx(s, max) { var n = parseInt(s, 10); return (n >= 0 && n < max) ? n : 0; }
    function r2(v) { return Math.round(v * 100) / 100; }

    function keyScale(prop, t0, t1, a, b, C) {
        prop.setValueAtTime(t0, a);
        prop.setValueAtTime(t1, b);
        var i = prop.nearestKeyIndex(t0), j = prop.nearestKeyIndex(t1);
        if (C.linear) {
            prop.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
            prop.setInterpolationTypeAtKey(j, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
            return;
        }
        prop.setTemporalEaseAtKey(i, [new KeyframeEase(0, 33)], [new KeyframeEase(0, C.out)]);
        prop.setTemporalEaseAtKey(j, [new KeyframeEase(0, C.inn)], [new KeyframeEase(0, 33)]);
    }

    function add(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var t0 = comp.workAreaStart, t1 = t0 + comp.workAreaDuration;
        if (t1 - t0 < comp.frameDuration) return "The work area is too short. Set it to the scene with B and N.";
        var whole = comp.workAreaDuration >= comp.duration - comp.frameDuration;
        app.beginUndoGroup("Drift: add");
        try {
            var word = o.direction === 0 ? "in" : "out", name = "Drift " + word + " " + o.amount + "%";
            var l = comp.layers.addSolid([1, 1, 1], name, comp.width, comp.height, comp.pixelAspect, comp.duration);
            l.adjustmentLayer = true;
            l.comment = RIG;
            l.moveToBeginning();
            l.inPoint = t0;
            l.outPoint = t1;
            var fx = l.property("ADBE Effect Parade").addProperty("ADBE Geometry2");
            fx = l.property("ADBE Effect Parade").property(1);
            fx.name = "Drift zoom";
            fx = l.property("ADBE Effect Parade").property(1);
            fx.property("Uniform Scale").setValue(1);
            var big = 100 + o.amount;
            keyScale(fx.property("Scale Height"), t0, t1, o.direction === 0 ? 100 : big, o.direction === 0 ? big : 100, CURVES[o.curve]);
            for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
            l.selected = true;
        } finally {
            app.endUndoGroup();
        }
        return DIRECTIONS[o.direction] + " " + o.amount + "% from " + r2(t0) + "s to " + r2(t1) + "s. Nothing else was changed; \"" + name + "\" is on top." +
               (whole ? " That is the whole comp: for one scene, set the work area with B and N, press Cmd+Z and add it again." : "");
    }

    function removeDrift() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers, gone = 0;
        app.beginUndoGroup("Drift: remove");
        try {
            for (var i = sel.length - 1; i >= 0; i--) {
                if (sel[i].comment !== RIG) continue;
                var src = sel[i].source;
                sel[i].remove();
                if (src && src.usedIn.length === 0) src.remove();
                gone++;
            }
        } finally {
            app.endUndoGroup();
        }
        return gone ? "Removed. Everything else is exactly as it was." : "Select a Drift layer first.";
    }

    function ui(host) {
        var win = (host instanceof Panel || host instanceof Group) ? host
                : new Window("palette", TITLE, undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 5;
        win.margins = 10;

        var status = win.add("statictext", undefined,
            "Set the work area to the scene with B and N, then press Add drift.",
            { multiline: true });
        status.preferredSize = [260, 60];

        function row(label) {
            var g = win.add("group");
            g.alignChildren = ["left", "center"];
            g.add("statictext", undefined, label).preferredSize.width = 62;
            return g;
        }
        var direction = row("Direction:").add("dropdownlist", undefined, DIRECTIONS);
        direction.selection = idx(getS("direction", "0"), DIRECTIONS.length);
        var r = row("Amount:");
        var amount = r.add("edittext", undefined, getS("amount", "6"));
        amount.characters = 3;
        r.add("statictext", undefined, "% over the scene");
        var names = [];
        for (var i = 0; i < CURVES.length; i++) names.push(CURVES[i].name);
        var curve = row("Curve:").add("dropdownlist", undefined, names);
        curve.selection = idx(getS("curve", "0"), names.length);

        var b = win.add("group");
        b.alignChildren = ["fill", "center"];
        var go = b.add("button", undefined, "Add drift");
        var rm = b.add("button", undefined, "Remove");

        function say(f) {
            try { status.text = f(); }
            catch (e) {
                var msg = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : "");
                status.text = msg;
                alert("Drift could not finish.\n\n" + msg + "\n\nPress Cmd+Z once to undo it.", TITLE);
            }
        }
        go.onClick = function () {
            var o = {
                direction: direction.selection ? direction.selection.index : 0,
                amount: Math.max(0.1, num(amount.text, 6)),
                curve: curve.selection ? curve.selection.index : 0
            };
            putS("direction", o.direction); putS("amount", o.amount); putS("curve", o.curve);
            say(function () { return add(o); });
        };
        rm.onClick = function () { say(removeDrift); };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    ui(thisObj);

})($.global.__DRIFT_HOST || this);
