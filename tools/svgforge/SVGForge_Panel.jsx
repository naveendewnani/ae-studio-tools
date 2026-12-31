/*
    SVGForge  —  dockable After Effects panel
    Pick an SVG, press Build, get a comp of native Text + Shape layers.

    INSTALL
      Opens as a tab in Studio Tools, or on its own with File > Scripts >
      Run Script File... on this file. Keep svgforge.py next to it. If it has
      moved, press "Converter..." and point at svgforge.py; the path is
      remembered.

    REQUIRES
      Python 3, and "Allow Scripts to Write Files and Access Network"
      enabled in Preferences > Scripting & Expressions.
*/
(function (thisObj) {

    var SETTINGS = "SVGForge";

    function getSetting(k, dflt) {
        try {
            if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k);
        } catch (e) {}
        return dflt;
    }
    function putSetting(k, v) {
        try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {}
    }

    function panelFolder() {
        try { return new File($.fileName).parent; } catch (e) { return null; }
    }

    // ── locate svgforge.py ──
    function isPyFile(f) {
        return f && f.exists && !(f instanceof Folder) && /\.py$/i.test(f.fsName);
    }

    function findConverter() {
        var saved = getSetting("converter", "");
        if (saved) { var f = new File(saved); if (isPyFile(f)) return f; }
        var here = panelFolder();
        var tries = [];
        if (here) tries.push(here.fsName + "/svgforge.py");
        for (var i = 0; i < tries.length; i++) {
            var c = new File(tries[i]);
            if (isPyFile(c)) return c;
        }
        return null;
    }

    // ── locate python3 ──
    function findPython() {
        var saved = getSetting("python", "");
        if (saved) { var sf = new File(saved); if (sf.exists) return saved; }
        var guesses = ["/opt/homebrew/bin/python3", "/usr/local/bin/python3",
                       "/usr/bin/python3", "/opt/local/bin/python3"];
        for (var i = 0; i < guesses.length; i++) {
            if (new File(guesses[i]).exists) { putSetting("python", guesses[i]); return guesses[i]; }
        }
        // last resort: ask the shell
        try {
            var which = system.callSystem("/bin/sh -lc \"command -v python3 || command -v python\"");
            if (which) {
                which = which.replace(/[\r\n]+$/, "");
                if (which && new File(which).exists) { putSetting("python", which); return which; }
            }
        } catch (e) {}
        return null;
    }

    function q(s) { return '"' + String(s).replace(/"/g, '\\"') + '"'; }

    function build(thisObj) {
        // a Group host is a tab inside Studio Tools, which handles layout itself
        var win = (thisObj instanceof Panel || thisObj instanceof Group)
                ? thisObj
                : new Window("palette", "SVGForge", undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 8;
        win.margins = 12;

        // file row
        var g1 = win.add("group");
        g1.orientation = "row";
        g1.alignChildren = ["fill", "center"];
        var svgField = g1.add("edittext", undefined, "");
        svgField.preferredSize.width = 240;
        svgField.helpTip = "Path to the .svg you want to import";
        var browse = g1.add("button", undefined, "Choose SVG...");
        browse.preferredSize.width = 100;

        // comp settings
        var g2 = win.add("panel", undefined, "Comp");
        g2.orientation = "column";
        g2.alignChildren = ["fill", "top"];
        g2.margins = 10;
        g2.spacing = 6;

        var r1 = g2.add("group");
        r1.add("statictext", undefined, "Name:").preferredSize.width = 46;
        var nameField = r1.add("edittext", undefined, "");
        nameField.preferredSize.width = 200;

        var r2 = g2.add("group");
        r2.add("statictext", undefined, "FPS:").preferredSize.width = 46;
        var fpsField = r2.add("edittext", undefined, getSetting("fps", "30"));
        fpsField.preferredSize.width = 54;
        r2.add("statictext", undefined, "Duration (s):");
        var durField = r2.add("edittext", undefined, getSetting("dur", "10"));
        durField.preferredSize.width = 54;

        var textOnly = g2.add("checkbox", undefined,
            "Text layers only (pair with AE's own SVG import)");
        textOnly.helpTip = "AE 26+ imports SVG shapes natively but DROPS all text. "
                         + "Tick this to generate only the text layers to sit on top.";
        textOnly.value = (getSetting("textonly", "false") === "true");

        var mergeBox = g2.add("checkbox", undefined,
            "Merge same-paint shapes into one layer (big layer-count cut)");
        mergeBox.helpTip = "Neighbouring paths sharing a fill and stroke become ONE "
                         + "shape layer holding many editable paths. Merged paths share "
                         + "a transform, so use it for static detail, not for artwork "
                         + "you need to animate piece by piece. Named artwork is never "
                         + "merged.";
        mergeBox.value = (getSetting("merge", "false") === "true");

        var framesBox = g2.add("checkbox", undefined,
            "One comp per screen (split a multi-screen canvas)");
        framesBox.helpTip = "Illustrator often lays several screens across one canvas. "
                          + "This builds a separate, correctly-sized comp for each "
                          + "instead of one comp with everything parked offscreen.";
        framesBox.value = (getSetting("frames", "false") === "true");

        var unoutBox = g2.add("checkbox", undefined,
            "Read outlined type back into Text layers");
        unoutBox.helpTip = "If the artwork was exported with the type outlined, the "
                         + "characters are gone and only vector remains. This matches "
                         + "each glyph against the installed font to rebuild real, "
                         + "editable Text layers. Only confident runs are converted; "
                         + "the rest stay as shapes. PROOFREAD the result. "
                         + "Needs: pip3 install --user fonttools";
        unoutBox.value = (getSetting("unoutline", "false") === "true");

        // actions
        var g3 = win.add("group");
        g3.orientation = "row";
        g3.alignChildren = ["fill", "center"];
        var buildBtn = g3.add("button", undefined, "Build Comp");
        buildBtn.preferredSize.height = 30;
        var splitBtn = g3.add("button", undefined, "Split Selected");
        splitBtn.preferredSize.width = 108;
        splitBtn.helpTip = "Merged layers are named \u2026_xN, where N is how many paths "
                         + "they hold. Select one in the timeline and press this to give "
                         + "every path its own shape layer again \u2014 same look, same "
                         + "paint, now animatable piece by piece.";
        var convBtn = g3.add("button", undefined, "Converter...");
        convBtn.preferredSize.width = 92;
        convBtn.helpTip = "Point at svgforge.py if it isn't next to this panel";

        var status = win.add("statictext", undefined, "Ready.", { multiline: true });
        status.preferredSize.height = 46;

        function say(msg) { status.text = msg; win.update && win.update(); }

        browse.onClick = function () {
            var f = File.openDialog("Choose an SVG", function (fl) {
                return (fl instanceof Folder) || /\.svg$/i.test(fl.name);
            });
            if (!f) return;
            svgField.text = f.fsName;
            if (!nameField.text) nameField.text = decodeURI(f.name).replace(/\.svg$/i, "");
            say("Selected: " + f.name);
        };

        convBtn.onClick = function () {
            var f = File.openDialog("Locate svgforge.py");
            if (!f) return;
            if (!isPyFile(f)) {
                say("That is not the converter.\nPick svgforge.py \u2014 not your artwork.\n\nGot: " + f.name);
                return;
            }
            putSetting("converter", f.fsName);
            say("Converter set:\n" + f.fsName);
        };

        // Merged layers keep every path as its own Path group, so unmerging is just
        // "duplicate the layer, throw away all but one group". Paint, transform, masks
        // and blend mode ride along on the duplicate for free.
        function splitLayer(l) {
            var root;
            try { root = l.property("ADBE Root Vectors Group"); } catch (e) { return 0; }
            if (!root) return 0;

            var idx = [];
            for (var i = 1; i <= root.numProperties; i++) {
                if (root.property(i).matchName === "ADBE Vector Shape - Group") idx.push(i);
            }
            if (idx.length < 2) return 0;          // nothing merged into this one

            var stem = l.name.replace(/_x\d+$/, "");
            for (var k = idx.length - 1; k >= 0; k--) {
                var dup = l.duplicate();           // lands directly above l
                var dr = dup.property("ADBE Root Vectors Group");
                // drop every other path group, highest index first so the
                // lower indices stay valid as we go
                for (var j = idx.length - 1; j >= 0; j--) {
                    if (j !== k) dr.property(idx[j]).remove();
                }
                dup.name = stem + "_" + (k + 1);
            }
            var n = idx.length;
            l.remove();
            return n;
        }

        splitBtn.onClick = function () {
            var comp = app.project.activeItem;
            if (!(comp && comp instanceof CompItem)) {
                say("Open the comp first, then select the merged layer(s) to split.");
                return;
            }
            var sel = comp.selectedLayers;
            if (!sel.length) {
                say("Select the layer(s) you want to split.\n\n"
                  + "Merged layers are the ones named \u2026_xN.");
                return;
            }
            // snapshot the selection: splitting mutates the layer collection
            var targets = [], i;
            for (i = 0; i < sel.length; i++) targets.push(sel[i]);

            app.beginUndoGroup("SVGForge: split merged layers");
            var made = 0, touched = 0, skipped = 0;
            try {
                for (i = 0; i < targets.length; i++) {
                    var n = splitLayer(targets[i]);
                    if (n) { made += n; touched++; } else { skipped++; }
                }
            } catch (e) {
                app.endUndoGroup();
                say("Split failed:\n" + e.toString());
                return;
            }
            app.endUndoGroup();

            if (!touched) {
                say("Nothing to split \u2014 those layers hold a single path each.\n\n"
                  + "Merged layers are named \u2026_xN.");
            } else {
                say("Split " + touched + (touched > 1 ? " layers" : " layer")
                  + " into " + made + " layers."
                  + (skipped ? "\n" + skipped + " already had one path each." : ""));
            }
        };

        buildBtn.onClick = function () {
            var svgPath = svgField.text;
            if (!svgPath) { say("Pick an SVG first."); return; }
            var svg = new File(svgPath);
            if (!svg.exists) { say("That SVG does not exist:\n" + svgPath); return; }

            var conv = findConverter();
            if (!conv) {
                say("Can't find svgforge.py.\nPress \"Converter...\" and point at it.");
                return;
            }
            var py = findPython();
            if (!py) {
                say("Can't find python3.\nInstall it, or press Converter... after setting it up.");
                return;
            }

            var name = nameField.text || decodeURI(svg.name).replace(/\.svg$/i, "");
            var fps = parseFloat(fpsField.text) || 30;
            var dur = parseFloat(durField.text) || 10;
            putSetting("fps", fps); putSetting("dur", dur);
            putSetting("textonly", textOnly.value ? "true" : "false");
            putSetting("merge", mergeBox.value ? "true" : "false");
            putSetting("frames", framesBox.value ? "true" : "false");
            putSetting("unoutline", unoutBox.value ? "true" : "false");

            // emit the .jsx beside the SVG so extracted image assets sit with it
            var stem = svg.parent.fsName + "/Build_"
                     + decodeURI(svg.name).replace(/\.svg$/i, "").replace(/[^A-Za-z0-9_.-]+/g, "_");
            var outPath = svg.parent.fsName + "/Build_" + name.replace(/[^A-Za-z0-9_.-]+/g, "_")
                        + (textOnly.value ? "_text" : "") + ".jsx";

            // in frames mode the converter names the files itself, one per screen
            var cmd = q(py) + " " + q(conv.fsName) + " " + q(svg.fsName)
                    + (framesBox.value ? "" : " -o " + q(outPath) + " --name " + q(name))
                    + " --fps " + fps + " --dur " + dur
                    + (textOnly.value ? " --text-only" : "")
                    + (mergeBox.value ? " --merge" : "")
                    + (framesBox.value ? " --frames" : "")
                    + (unoutBox.value ? " --unoutline" : "")
                    + " 2>&1";

            say("Converting...");
            var outText = "";
            try { outText = system.callSystem(cmd); } catch (e) {
                say("Failed to run python:\n" + e.toString()); return;
            }

            // collect what the converter actually wrote
            var scripts = [];
            if (framesBox.value) {
                var sibs = svg.parent.getFiles(function (f) {
                    return (f instanceof File)
                        && f.fsName.indexOf(stem + "_Scene") === 0
                        && /\.jsx$/i.test(f.fsName);
                });
                sibs.sort(function (x, y) { return x.fsName < y.fsName ? -1 : 1; });
                scripts = sibs;
            } else {
                var one = new File(outPath);
                if (one.exists) scripts.push(one);
            }
            if (!scripts.length) {
                say("Converter did not produce a script.\n\nConverter: " + conv.fsName + "\n\n" + outText);
                return;
            }

            say("Building " + scripts.length + (scripts.length > 1 ? " comps..." : " comp..."));
            var built = 0, failed = [];
            for (var i = 0; i < scripts.length; i++) {
                try { $.evalFile(scripts[i]); built++; }
                catch (e) { failed.push(scripts[i].name + " -> " + e.toString()); }
            }
            say("Done - " + built + " of " + scripts.length + " built.\n"
                + (failed.length ? failed.join("\n") + "\n" : "") + outText);
        };

        if (win instanceof Group) return win;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        if (win instanceof Window) { win.center(); }
        win.layout.layout(true);
        return win;
    }

    var p = build(thisObj);
    if (p instanceof Window) { p.show(); }

})($.global.__SVGFORGE_HOST || this);
