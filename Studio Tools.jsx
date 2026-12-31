/*
    Studio Tools loader
    ───────────────────
    The only file After Effects needs to have installed. It finds
    tools/StudioTools_Panel.jsx in the folder you downloaded and runs it, so
    the panel and every tool in it can be updated without reinstalling.
    The first time, it asks where that file is and remembers the answer.
*/
(function (thisObj) {

    var SETTINGS = "StudioTools";

    function locate() {
        var tries = [];
        try {
            if (app.settings.haveSetting(SETTINGS, "panel"))
                tries.push(app.settings.getSetting(SETTINGS, "panel"));
        } catch (e) {}
        try { tries.push(File($.fileName).parent.fsName + "/tools/StudioTools_Panel.jsx"); } catch (e) {}
        for (var i = 0; i < tries.length; i++) {
            var f = new File(tries[i]);
            if (f.exists) return f;
        }
        return null;
    }

    function complain(host) {
        var w = (host instanceof Panel) ? host
              : new Window("palette", "Studio Tools", undefined, { resizeable: true });
        w.alignChildren = ["fill", "top"];
        w.margins = 12;
        w.add("statictext", undefined, "Point this at StudioTools_Panel.jsx, in the tools folder of the download.",
              { multiline: true }).preferredSize = [320, 34];
        var b = w.add("button", undefined, "Locate StudioTools_Panel.jsx...");
        b.onClick = function () {
            var f = File.openDialog("Locate StudioTools_Panel.jsx");
            if (!f) return;
            try { app.settings.saveSetting(SETTINGS, "panel", f.fsName); } catch (e) {}
            alert("Saved. Restart After Effects (or reopen this panel).");
        };
        w.layout.layout(true);
        if (w instanceof Window) { w.center(); w.show(); }
    }

    var panel = locate();
    if (!panel) { complain(thisObj); return; }

    $.global.__STUDIOTOOLS_HOST = thisObj;
    try { $.evalFile(panel); }
    catch (e) { alert("Studio Tools failed to load:\n" + panel.fsName + "\n\n" + e.toString()); }
    finally { $.global.__STUDIOTOOLS_HOST = null; }

})(this);
