/*
    Null Parent
    ───────────
    Select layers, press the button: a null appears just above them, starting
    at the earliest in point and ending at the latest out point of the
    selection, with every selected layer already parented to it.

    Where the null sits is a setting ("Place null at", remembered):
      Centre of the comp            the default
      Centre of the selected layers middle of the box around all of them
      Top layer's anchor point      the pivot of the highest selected layer

    - Layers already parented to another selected layer keep that link; only
      the top of each chain goes under the null, so rigs inside the
      selection survive.
    - If the selected layers all share one parent outside the selection, the
      null is slotted in between: it becomes a child of that parent.
    - Nothing moves on screen. Parenting keeps every layer where it was.
    - The null turns 3D if any selected layer is 3D.

    Docked:   lives as a tab in Studio Tools.
    One-shot: File > Scripts > Run Script File... runs it straight away on
              the current selection.
*/
(function (thisObj) {

    var TITLE = "Null Parent";
    var SETTINGS = "NullParent";
    var PLACES = ["Centre of the comp", "Centre of the selected layers", "Top layer's anchor point"];
    var COMP = 0, LAYERS = 1, ANCHOR = 2;

    function savedPlace() {
        try {
            if (app.settings.haveSetting(SETTINGS, "place")) {
                var n = parseInt(app.settings.getSetting(SETTINGS, "place"), 10);
                if (n >= 0 && n < PLACES.length) return n;
            }
        } catch (e) {}
        return COMP;
    }

    function sameParent(a, b) {
        return (a.parent ? a.parent.index : 0) === (b.parent ? b.parent.index : 0);
    }

    function isCamOrLight(l) { return l instanceof CameraLayer || l instanceof LightLayer; }

    // world-space point of `l`, read through a temporary expression on `probe`;
    // fx, fy pick a spot on the layer's content box, or null for its anchor point
    function worldPoint(probe, l, fx, fy) {
        var body;
        if (isCamOrLight(l)) {
            body = "var p = l.toWorld([0, 0, 0]);";
        } else if (fx === null) {
            body = "var p = l.toWorld(l.transform.anchorPoint);";
        } else {
            body = "var r = l.sourceRectAtTime(time, false);\n" +
                   "var p = l.toWorld([r.left + r.width * " + fx + ", r.top + r.height * " + fy + ", 0]);";
        }
        probe.expression = "var l = thisComp.layer(" + l.index + ");\n" + body + "\n" +
                           "[p[0], p[1], p.length > 2 ? p[2] : 0];";
        probe.expressionEnabled = true;
        var v = probe.valueAtTime(l.containingComp.time, false);
        // a failed expression falls back to [0,0,0] silently, which would drag
        // the centre to the comp corner
        if (probe.expressionError) throw new Error(probe.expressionError);
        return v;
    }

    // centre of the bounding box around every selected layer, in world space
    function centreOf(comp, nul, layers) {
        var ctl = nul.property("ADBE Effect Parade").addProperty("ADBE Point3D Control");
        var probe = ctl.property(1);
        var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        var corners = [[0, 0], [1, 0], [0, 1], [1, 1]];
        var found = false;
        try {
            for (var i = 0; i < layers.length; i++) {
                var l = layers[i];
                if (l instanceof AVLayer && !l.hasVideo) continue;   // audio only
                var pts = (l instanceof CameraLayer || l instanceof LightLayer) ? [[0, 0]] : corners;
                for (var c = 0; c < pts.length; c++) {
                    var p;
                    try { p = worldPoint(probe, l, pts[c][0], pts[c][1]); } catch (e) { continue; }
                    for (var k = 0; k < 3; k++) {
                        if (p[k] < lo[k]) lo[k] = p[k];
                        if (p[k] > hi[k]) hi[k] = p[k];
                    }
                    found = true;
                }
            }
        } finally {
            ctl.remove();
        }
        if (!found) return [comp.width / 2, comp.height / 2, 0];
        return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    }

    // world-space anchor point of one layer
    function anchorOf(comp, nul, l) {
        var ctl = nul.property("ADBE Effect Parade").addProperty("ADBE Point3D Control");
        try { return worldPoint(ctl.property(1), l, null, null); }
        catch (e) { return [comp.width / 2, comp.height / 2, 0]; }
        finally { ctl.remove(); }
    }

    function run(place) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers;
        if (!sel.length) return "Select some layers first.";

        var inSel = {};
        for (var i = 0; i < sel.length; i++) inSel[sel[i].index] = true;

        var start = Infinity, end = -Infinity, top = sel[0], is3D = false;
        var roots = [], locked = 0;
        for (i = 0; i < sel.length; i++) {
            var l = sel[i];
            start = Math.min(start, l.inPoint, l.outPoint);
            end = Math.max(end, l.inPoint, l.outPoint);
            if (l.index < top.index) top = l;
            if (l.threeDLayer || l instanceof CameraLayer || l instanceof LightLayer) is3D = true;
            if (l.parent && inSel[l.parent.index]) continue;
            if (l.locked) { locked++; continue; }
            roots.push(l);
        }
        if (!roots.length) return "Every selected layer is locked.";
        if (end - start <= 0) end = start + comp.frameDuration;

        // one shared parent outside the selection: keep it, above the null
        var outer = roots[0].parent;
        for (i = 1; i < roots.length; i++) {
            if (!sameParent(roots[i], roots[0])) { outer = null; break; }
        }

        app.beginUndoGroup(TITLE);
        try {
            var nul = comp.layers.addNull(end - start);
            nul.startTime = start;
            nul.inPoint = start;
            nul.outPoint = end;
            nul.name = (sel.length === 1 ? top.name : top.name + " +" + (sel.length - 1)) + " Null";
            nul.moveBefore(top);
            if (is3D) nul.threeDLayer = true;

            // if/else, not a ?: chain (ExtendScript gets long ?: chains wrong)
            var c;
            if (place === LAYERS) c = centreOf(comp, nul, sel);
            else if (place === ANCHOR) c = anchorOf(comp, nul, top);
            else c = [comp.width / 2, comp.height / 2, 0];
            nul.property("ADBE Transform Group").property("ADBE Position")
               .setValue(is3D ? c : [c[0], c[1]]);
            if (outer) nul.parent = outer;

            var failed = 0;
            for (i = 0; i < roots.length; i++) {
                try { roots[i].parent = nul; } catch (e) { failed++; }
            }

            nul.selected = true;
            for (i = 0; i < sel.length; i++) sel[i].selected = false;

            var msg = "Parented " + (roots.length - failed) + " layer" +
                      (roots.length - failed === 1 ? "" : "s") + " to \"" + nul.name + "\".";
            if (locked) msg += " Skipped " + locked + " locked.";
            if (failed) msg += " " + failed + " could not be parented.";
            return msg;
        } finally {
            app.endUndoGroup();
        }
    }

    function build(host) {
        // a Group host is a tab inside Studio Tools, which handles layout itself
        var win = (host instanceof Panel || host instanceof Group) ? host
                : new Window("palette", TITLE, undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 6;
        win.margins = 10;

        var row = win.add("group");
        row.add("statictext", undefined, "Place null at:");
        var place = row.add("dropdownlist", undefined, PLACES);
        place.selection = savedPlace();
        place.onChange = function () {
            if (!place.selection) return;
            try { app.settings.saveSetting(SETTINGS, "place", String(place.selection.index)); } catch (e) {}
        };

        var go = win.add("button", undefined, "Null for selected layers");
        var status = win.add("statictext", undefined,
                             "Select layers, then press the button.", { multiline: true });
        status.preferredSize = [220, 32];

        go.onClick = function () {
            try { status.text = run(place.selection ? place.selection.index : COMP); }
            catch (e) { status.text = "Error: " + e.toString(); }
        };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    if (thisObj instanceof Panel || thisObj instanceof Group) {
        build(thisObj);
    } else {
        // run from File > Scripts: act immediately, speak up only on trouble
        try {
            var msg = run(savedPlace());
            if (msg.indexOf("Parented") !== 0 || msg.indexOf("Skipped") > 0 ||
                msg.indexOf("could not") > 0) alert(msg, TITLE);
        } catch (e) {
            alert("Null Parent failed:\n" + e.toString(), TITLE);
        }
    }

})($.global.__NULLPARENT_HOST || this);
