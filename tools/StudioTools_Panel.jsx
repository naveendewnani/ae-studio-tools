/*
    Studio Tools  --  one dockable After Effects panel for every tool we built
    Each tool is a tab. The tools themselves stay in their own folders beside
    this file and still work on their own via File > Scripts > Run Script
    File..., so editing one never touches the others.

    ADDING A TOOL
      1. In the tool's panel file, let build() accept a Group as its host
         (treat it like a Panel, but skip layout and onResize: this panel
         does those), and pass $.global.__<NAME>_HOST || this into its
         outer function.
      2. Add a line to TOOLS below. Paths are relative to this file.
      3. Close and reopen the panel (Window > Studio Tools.jsx). No reinstall,
         no restart. Reload only re-reads the tools already listed.
*/
(function (host) {

    var TITLE = "Studio Tools";
    var SETTINGS = "StudioTools";

    var TOOLS = [
        { name: "Null Parent", file: "null-parent/Null Parent.jsx", host: "__NULLPARENT_HOST" },
        { name: "Carousel",    file: "carousel/Carousel_Panel.jsx", host: "__CAROUSEL_HOST" },
        { name: "Crop",        file: "crop/Crop_Panel.jsx",         host: "__CROP_HOST" },
        { name: "Stack",       file: "stack/Stack_Panel.jsx",       host: "__STACK_HOST" },
        { name: "Dots",        file: "dots/Dots_Panel.jsx",         host: "__DOTS_HOST" },
        { name: "Line",        file: "line/Line_Panel.jsx",         host: "__LINE_HOST" },
        { name: "Match Cut",   file: "matchcut/MatchCut_Panel.jsx", host: "__MATCHCUT_HOST" },
        { name: "Drift",       file: "drift/Drift_Panel.jsx",       host: "__DRIFT_HOST" },
        { name: "Retime",      file: "retime/Retime_Panel.jsx",     host: "__RETIME_HOST" },
        { name: "AnimKit",     file: "animkit/AnimKit_Panel.jsx",   host: "__ANIMKIT_HOST" },
        { name: "SVGForge",    file: "svgforge/SVGForge_Panel.jsx", host: "__SVGFORGE_HOST" }
    ];

    function getSetting(k, dflt) {
        try {
            if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k);
        } catch (e) {}
        return dflt;
    }
    function putSetting(k, v) {
        try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {}
    }

    // read once at load: $.fileName means something else inside a later callback
    var ROOT = new File($.fileName).parent.fsName;
    function findTool(rel) {
        var f = new File(ROOT + "/" + rel);
        return f.exists ? f : null;
    }

    function note(g, text) {
        var t = g.add("statictext", undefined, text, { multiline: true });
        t.preferredSize = [300, 48];
    }

    // build one tool into its tab, replacing whatever the tab held before
    function loadTool(tab, t) {
        while (tab.children.length) tab.remove(tab.children[0]);

        var g = tab.add("group");
        g.orientation = "column";
        g.alignChildren = ["fill", "top"];

        var f = findTool(t.file);
        if (!f) { note(g, "Can't find " + ROOT + "/" + t.file); return; }

        // $.evalFile takes no arguments, so the tab goes over on $.global
        $.global[t.host] = g;
        try { $.evalFile(f); }
        catch (e) { note(g, t.name + " failed to load:\n" + e.toString() + (e.line ? " (line " + e.line + ")" : "")); }
        finally { $.global[t.host] = null; }
    }

    function selectedIndex(tabs) {
        for (var k = 0; k < tabs.children.length; k++) if (tabs.children[k] === tabs.selection) return k;
        return 0;
    }

    var win = (host instanceof Panel) ? host
            : new Window("palette", TITLE, undefined, { resizeable: true });
    win.orientation = "column";
    win.alignChildren = ["fill", "fill"];
    win.spacing = 6;
    win.margins = 6;

    // the tabs are made once and never removed: a docked panel that loses
    // and regains its whole tabbedpanel stays blank until it is reopened
    var tabs = win.add("tabbedpanel");
    tabs.alignChildren = ["fill", "fill"];
    for (var i = 0; i < TOOLS.length; i++) {
        var tab = tabs.add("tab", undefined, TOOLS[i].name);
        tab.orientation = "column";
        tab.alignChildren = ["fill", "top"];
        tab.margins = [4, 10, 4, 4];
        loadTool(tab, TOOLS[i]);
    }
    var last = parseInt(getSetting("tab", "0"), 10);
    tabs.selection = tabs.children[(last >= 0 && last < tabs.children.length) ? last : 0];
    tabs.onChange = function () { putSetting("tab", selectedIndex(tabs)); };

    // edits to any tool show up here without restarting After Effects
    var foot = win.add("group");
    foot.alignment = ["right", "bottom"];
    var reload = foot.add("button", undefined, "Reload");
    reload.helpTip = "Re-read every tool's file";
    reload.onClick = function () {
        var keep = selectedIndex(tabs);
        for (var k = 0; k < TOOLS.length; k++) loadTool(tabs.children[k], TOOLS[k]);
        win.layout.layout(true);
        win.layout.resize();
        // switching tabs is what makes After Effects repaint a docked panel
        tabs.selection = tabs.children[(keep + 1) % tabs.children.length];
        tabs.selection = tabs.children[keep];
    };

    win.onResizing = win.onResize = function () { this.layout.resize(); };
    win.layout.layout(true);
    if (win instanceof Window) { win.center(); win.show(); }

})($.global.__STUDIOTOOLS_HOST || this);
