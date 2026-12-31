/*
    Stack  --  Studio Tools tab
    Animate a pile of cards (photos, screens) that you have already laid
    out. Select them, pick a move, press Build. A "Stack" null holds every
    setting as an expression control; the cards are parented to it. Every
    move ends with each card exactly where, and at the angle, you put it.

    MOVES (they combine; the panel keyframes the intro from the playhead)
      Deal in          the cards start as one straight pile and fan out to
                       your layout, back card first. Deal % on the null.
      Drop and settle  each card falls in from above, a little big and
                       turning, and lands in place. Drop % on the null.
      Shuffle loop     the top card swings out to the side and tucks in at
                       the back; every other card moves up one place, taking
                       over that place's position, angle and size. Loops.
      Float            a gentle drift on every card, out of step.

    THE CONTROLS ON THE NULL
      Deal %, Pile Point, Pile Rotation, Pile Spread (px), Pile Scale %, Deal Arc (px)
      Drop %, Drop Height (px), Drop Scale %, Drop Turn
      Shuffle On, Shuffle Start (s), Shuffle Every (s), Shuffle Move (s),
      Shuffle Swing (px), Shuffle Side, Shuffle Tilt, Shuffle Lift %, Depth Step (px)
      Float (px), Float Rotation, Float Speed
      Stagger (s), Stagger Order

    The layout (where each card sits) is read at Build. If you move cards
    afterwards, press "Update layout" with the null or a card selected.
    Shuffle makes the cards 3D so a card can pass behind the others.
*/
(function (thisObj) {

    var TITLE = "Stack";
    var SETTINGS = "StudioStack";
    var RIG = "Studio Tools Stack";
    var WAS2D = "[stack: was 2D]";
    var MARK = "// Studio Tools Stack";

    var MOVES = ["Deal in", "Drop and settle", "No intro (shuffle / float only)"];
    var ORDERS = ["Back card first", "Top card first", "Random"];
    var SIDES = ["Right", "Left", "Alternate"];
    var EASES = [
        { name: "Smooth landing", out: 20, inn: 85, over: 0 },
        { name: "Strong ease out", out: 5, inn: 95, over: 0 },
        { name: "Ease in and out", out: 60, inn: 60, over: 0 },
        { name: "Gentle (Easy Ease)", out: 33, inn: 33, over: 0 },
        { name: "Bounce back", out: 20, inn: 60, over: 0.06 },
        { name: "Linear", linear: true, over: 0 }
    ];

    function getS(k, d) {
        try { if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k); } catch (e) {}
        return d;
    }
    function putS(k, v) { try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {} }
    function num(s, d) { var n = parseFloat(s); return isNaN(n) ? d : n; }
    function idx(s, max) { var n = parseInt(s, 10); return (n >= 0 && n < max) ? n : 0; }
    function r2(v) { return Math.round(v * 100) / 100; }
    function arr(a) { var o = []; for (var i = 0; i < a.length; i++) o.push(r2(a[i])); return "[" + o.join(", ") + "]"; }

    // ── expressions ──
    // L: the layout read at Build, one entry per place (0 = top of the stack)
    function head(i, n, L) {
        var P = [], R = [], S = [];
        for (var s = 0; s < n; s++) { P.push(arr(L.pos[s])); R.push(r2(L.rot[s])); S.push(arr(L.scl[s])); }
        return [
            MARK + ": card " + (i + 1) + " of " + n + ". The controls are on the parent null.",
            'var c = parent;',
            'function k(nm) { return c.effect(nm)(1).value; }',
            'function kt(nm, tt) { return c.effect(nm)(1).valueAtTime(tt); }',
            'var i = ' + i + ', n = ' + n + ';',
            'var POS = [' + P.join(", ") + '];',
            'var ROT = [' + R.join(", ") + '];',
            'var SCL = [' + S.join(", ") + '];',
            'function rnd(s) { var q = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return q - Math.floor(q); }',
            'function lerp(a, b, f) { return a + (b - a) * f; }',
            'function eio(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }',
            'var so = Math.round(k("Stagger Order"));',
            'var oi = so == 1 ? n - 1 - i : (so == 2 ? i : Math.floor(rnd(i + 5) * n));',
            'var t = time - oi * k("Stagger (s)");',
            'var d = kt("Deal %", t) / 100, p = kt("Drop %", t) / 100;',
            // shuffle: kk moves done so far, f = progress of the current move
            'var kk = 0, f = 0;',
            'if (k("Shuffle On") && n > 1) {',
            '  var st = k("Shuffle Start (s)"), ev = Math.max(0.1, k("Shuffle Every (s)"));',
            '  var mv = Math.max(0.05, Math.min(ev, k("Shuffle Move (s)")));',
            '  if (time > st) { var u = (time - st) / ev; kk = Math.floor(u); f = Math.min(1, (u - kk) * ev / mv); }',
            '}',
            'var fe = eio(f);',
            'var s0 = ((i - kk) % n + n) % n;',
            'var leaving = s0 == 0 && f > 0;',
            'var s1 = f > 0 ? (leaving ? n - 1 : s0 - 1) : s0;',
            'var sd = Math.round(k("Shuffle Side"));',
            'var dir = sd == 2 ? -1 : (sd == 3 ? (kk % 2 ? -1 : 1) : 1);',
            'var arcf = leaving ? Math.sin(Math.PI * fe) : 0;'
        ].join("\n") + "\n";
    }

    var TAILS = {
        position: [
            'function place(s) { var q = s == i ? value : POS[s]; return [q[0], q[1], q.length > 2 ? q[2] : 0]; }',
            'var a = place(s0), b = place(s1);',
            'var x = lerp(a[0], b[0], fe) + dir * k("Shuffle Swing (px)") * arcf;',
            'var y = lerp(a[1], b[1], fe);',
            // depth only while shuffling, so a card can pass behind the others
            'var step = (k("Shuffle On") && n > 1) ? k("Depth Step (px)") : 0;',
            'var z = lerp(a[2], b[2], fe) + (leaving ? (fe < 0.5 ? -step : n * step) : lerp(s0, s1, fe) * step);',
            // deal: from the pile to the place, on a slight arc
            'var pp = k("Pile Point"), py = pp[1] + s0 * k("Pile Spread (px)");',
            'x = pp[0] + (x - pp[0]) * d;',
            'y = py + (y - py) * d - k("Deal Arc (px)") * Math.sin(Math.PI * Math.max(0, Math.min(1, d)));',
            // drop: from above
            'y -= k("Drop Height (px)") * (1 - p);',
            'var F = k("Float (px)"), fs = k("Float Speed");',
            'x += F * Math.sin(2 * Math.PI * (fs * time + i * 0.37));',
            'y += F * Math.cos(2 * Math.PI * (fs * time * 0.8 + i * 0.61));',
            'value.length > 2 ? [x, y, z] : [x, y];'
        ],
        rotation: [
            'function ang(s) { return s == i ? value : ROT[s]; }',
            'var r = lerp(ang(s0), ang(s1), fe) + dir * k("Shuffle Tilt") * arcf;',
            'r = k("Pile Rotation") + (r - k("Pile Rotation")) * d;',
            'r += k("Drop Turn") * (1 - p);',
            'r += k("Float Rotation") * Math.sin(2 * Math.PI * (k("Float Speed") * 0.7 * time + i * 0.23));',
            'r;'
        ],
        scale: [
            'function size(s) { var q = s == i ? value : SCL[s]; return [q[0], q[1], q.length > 2 ? q[2] : 100]; }',
            'var a = size(s0), b = size(s1);',
            'var m = (1 + (k("Shuffle Lift %") / 100 - 1) * arcf);',
            'm *= lerp(k("Pile Scale %") / 100, 1, d);',
            'm *= 1 + (k("Drop Scale %") / 100 - 1) * (1 - p);',
            'var o = [lerp(a[0], b[0], fe) * m, lerp(a[1], b[1], fe) * m, lerp(a[2], b[2], fe) * m];',
            'value.length > 2 ? o : [o[0], o[1]];'
        ],
        opacity: [
            'value * Math.max(0, Math.min(1, p / 0.35));'
        ]
    };

    function expr(i, n, L, part) { return head(i, n, L) + TAILS[part].join("\n"); }

    // ── controls ──
    function controlList(d) {
        return [
            ["Deal %", "s", 100],
            ["Pile Point", "p", d.pile],
            ["Pile Rotation", "a", 0],
            ["Pile Spread (px)", "s", 4],
            ["Pile Scale %", "s", 100],
            ["Deal Arc (px)", "s", d.arc],
            ["Drop %", "s", 100],
            ["Drop Height (px)", "s", d.dropH],
            ["Drop Scale %", "s", 108],
            ["Drop Turn", "a", -10],
            ["Shuffle On", "c", d.shuffle ? 1 : 0],
            ["Shuffle Start (s)", "s", d.shuffleStart],
            ["Shuffle Every (s)", "s", d.every],
            ["Shuffle Move (s)", "s", d.move],
            ["Shuffle Swing (px)", "s", d.swing],
            ["Shuffle Side", SIDES, d.side + 1],
            ["Shuffle Tilt", "a", 12],
            ["Shuffle Lift %", "s", 104],
            ["Depth Step (px)", "s", 2],
            ["Float (px)", "s", d.drift ? d.floatPx : 0],
            ["Float Rotation", "a", d.drift ? 1 : 0],
            ["Float Speed", "s", 0.25],
            ["Stagger (s)", "s", d.stagger],
            ["Stagger Order", ORDERS, d.order + 1]
        ];
    }

    // a lookup, not a chain of ?: (ExtendScript gets long ?: chains wrong)
    var KINDS = { a: "ADBE Angle Control", c: "ADBE Checkbox Control",
                  s: "ADBE Slider Control", p: "ADBE Point Control" };

    function addControls(nul, list) {
        for (var i = 0; i < list.length; i++) {
            var name = list[i][0], kind = list[i][1], val = list[i][2];
            var mn = (typeof kind === "string" && KINDS[kind]) ? KINDS[kind] : "ADBE Dropdown Control";
            try {
                var ef = nul.property("ADBE Effect Parade").addProperty(mn);
                var prop = ef.property(1);
                if (mn === "ADBE Dropdown Control") {
                    // setting the menu items swaps in a new effect; fetch it again by position
                    var made = prop.setPropertyParameters(kind);
                    var parade = nul.property("ADBE Effect Parade");
                    ef = parade.property(parade.numProperties);
                    prop = made || ef.property(1);
                }
                ef.name = name;
                prop.setValue(val);
            } catch (e) {
                throw new Error("while adding \"" + name + "\" (value " + val + "): " + e.toString());
            }
        }
        return nul.property("ADBE Effect Parade");
    }

    function ease(prop, list, E) {
        for (var q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0], list[q][1]);
        for (q = 0; q < list.length; q++) {
            var ki = prop.nearestKeyIndex(list[q][0]);
            if (E.linear) {
                prop.setInterpolationTypeAtKey(ki, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
            } else {
                prop.setTemporalEaseAtKey(ki, [new KeyframeEase(0, q ? E.inn : 33)],
                                              [new KeyframeEase(0, q < list.length - 1 ? E.out : 33)]);
            }
        }
    }

    function isRig(l) { return !!l && l.comment === RIG; }
    function sameIdx(a, b) { return (a ? a.index : 0) === (b ? b.index : 0); }
    function tr(l) { return l.property("ADBE Transform Group"); }

    // the cards' own (pre-expression) placement, top of the stack first
    function readLayout(cards, t) {
        var L = { pos: [], rot: [], scl: [] };
        for (var i = 0; i < cards.length; i++) {
            var g = tr(cards[i]);
            L.pos.push(g.property("ADBE Position").valueAtTime(t, true));
            L.rot.push(g.property("ADBE Rotate Z").valueAtTime(t, true));
            L.scl.push(g.property("ADBE Scale").valueAtTime(t, true));
        }
        return L;
    }

    function writeExpressions(cards, L) {
        var n = cards.length;
        for (var i = 0; i < n; i++) {
            var g = tr(cards[i]);
            g.property("ADBE Position").expression = expr(i, n, L, "position");
            g.property("ADBE Rotate Z").expression = expr(i, n, L, "rotation");
            g.property("ADBE Scale").expression = expr(i, n, L, "scale");
            g.property("ADBE Opacity").expression = expr(i, n, L, "opacity");
        }
    }

    function cardsOf(comp, rig) {
        var out = [];
        for (var i = 1; i <= comp.numLayers; i++) {
            var l = comp.layer(i);
            if (l.parent && l.parent.index === rig.index &&
                tr(l).property("ADBE Position").expression.indexOf(MARK) === 0) out.push(l);
        }
        return out;   // already in layer order, top first
    }

    function findRig(comp) {
        var sel = comp.selectedLayers;
        for (var i = 0; i < sel.length; i++) {
            if (isRig(sel[i])) return sel[i];
            if (isRig(sel[i].parent)) return sel[i].parent;
        }
        return null;
    }

    // ── build ──
    function build(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers, cards = [], skipped = 0;
        for (var i = 0; i < sel.length; i++) {
            var l = sel[i];
            if (isRig(l) || isRig(l.parent)) return "\"" + l.name + "\" is already in a stack. Remove that one first.";
            if (!(l instanceof AVLayer) || l.locked || !l.hasVideo) { skipped++; continue; }
            cards.push(l);
        }
        if (!cards.length) return "Select the card layers.";
        if (o.shuffle && cards.length < 2) return "Shuffle needs at least two cards.";
        cards.sort(function (a, b) { return a.index - b.index; });
        var n = cards.length, t = comp.time;

        var start = Infinity, end = -Infinity, cw = 0;
        for (i = 0; i < n; i++) {
            start = Math.min(start, cards[i].inPoint); end = Math.max(end, cards[i].outPoint);
            try {
                var r = cards[i].sourceRectAtTime(t, false), sc = tr(cards[i]).property("ADBE Scale").value;
                cw += r.width * Math.abs(sc[0]) / 100;
            } catch (e) { cw += 300; }
        }
        cw = Math.max(60, cw / n);

        var outer = cards[0].parent;
        for (i = 1; i < n; i++) if (!sameIdx(cards[i].parent, outer)) { outer = null; break; }

        app.beginUndoGroup("Stack: build");
        try {
            var nul = comp.layers.addNull(end - start);
            nul.startTime = start; nul.inPoint = start; nul.outPoint = end;
            nul.name = "Stack";
            nul.comment = RIG;
            nul.moveBefore(cards[0]);
            nul.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width / 2, comp.height / 2]);
            if (outer) nul.parent = outer;

            for (i = 0; i < n; i++) {
                var c = cards[i];
                if (o.shuffle && !c.threeDLayer) { c.comment = (c.comment ? c.comment + " " : "") + WAS2D; c.threeDLayer = true; }
                var pos = tr(c).property("ADBE Position");
                if (pos.dimensionsSeparated) pos.dimensionsSeparated = false;
                c.parent = nul;
            }
            var L = readLayout(cards, t);

            // the pile sits at the middle of the layout
            var px = 0, py = 0;
            for (i = 0; i < n; i++) { px += L.pos[i][0]; py += L.pos[i][1]; }
            var intro = o.move === 0 || o.move === 1;
            var introEnd = t + (intro ? o.dur + o.stagger * (n - 1) : 0);
            var fxp = addControls(nul, controlList({
                pile: [px / n, py / n], arc: Math.round(cw * 0.12), dropH: Math.round(comp.height * 0.12),
                shuffle: o.shuffle, shuffleStart: r2(introEnd + 0.5), every: o.every, move: o.moveTime,
                swing: Math.round(cw * 0.85), side: o.side, drift: o.drift, floatPx: o.floatPx,
                stagger: o.stagger, order: o.order
            }));
            writeExpressions(cards, L);
            if (o.mblur) { for (i = 0; i < n; i++) cards[i].motionBlur = true; comp.motionBlur = true; }

            var E = EASES[o.ease];
            if (intro) {
                var prop = fxp.property(o.move === 0 ? "Deal %" : "Drop %").property(1);
                var list = [[t, 0]];
                if (E.over) list.push([t + o.dur * 0.7, 100 + 100 * E.over]);
                list.push([t + o.dur, 100]);
                ease(prop, list, E);
            }

            for (i = 0; i < sel.length; i++) sel[i].selected = false;
            nul.selected = true;
            return "Stack built from " + n + " card" + (n === 1 ? "" : "s") + ". " +
                   (intro ? MOVES[o.move] + " from the playhead. " : "") +
                   (o.shuffle ? "Shuffle starts at " + r2(introEnd + 0.5) + "s. " : "") +
                   "Every setting is on the \"Stack\" null." +
                   (skipped ? " Skipped " + skipped + " (locked, audio or not a picture layer)." : "");
        } finally {
            app.endUndoGroup();
        }
    }

    // re-read where the cards sit now (after moving them) and rewrite the expressions
    function updateLayout() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the Stack null or one of its cards.";
        var cards = cardsOf(comp, rig);
        if (!cards.length) return "That stack has no cards.";
        app.beginUndoGroup("Stack: update layout");
        try {
            writeExpressions(cards, readLayout(cards, comp.time));
        } finally {
            app.endUndoGroup();
        }
        return "Layout updated from where the " + cards.length + " cards sit now.";
    }

    function remove() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the Stack null or one of its cards.";
        app.beginUndoGroup("Stack: remove");
        try {
            var cards = cardsOf(comp, rig);
            for (var i = 0; i < cards.length; i++) {
                var l = cards[i], g = tr(l);
                var ps = ["ADBE Position", "ADBE Rotate Z", "ADBE Scale", "ADBE Opacity"];
                for (var j = 0; j < ps.length; j++) {
                    var p = g.property(ps[j]);
                    if (p.expression.indexOf(MARK) === 0) p.expression = "";
                }
                l.parent = rig.parent ? rig.parent : null;
                if (l.comment.indexOf(WAS2D) >= 0) {
                    l.comment = l.comment.replace(" " + WAS2D, "").replace(WAS2D, "");
                    l.threeDLayer = false;
                }
            }
            rig.remove();
            return "Removed. " + cards.length + " card" + (cards.length === 1 ? " is" : "s are") + " back where they were.";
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
            g.add("statictext", undefined, label).preferredSize.width = 78;
            return g;
        }
        function field(g, key, dflt, chars) {
            var f = g.add("edittext", undefined, getS(key, dflt));
            f.characters = chars || 4;
            return f;
        }
        function drop(label, items, key, dflt) {
            var d = row(label).add("dropdownlist", undefined, items);
            d.selection = idx(getS(key, dflt), items.length);
            return d;
        }

        var how = win.add("statictext", undefined,
            "Lay the cards out the way they should end up, select them, then Build.",
            { multiline: true });
        how.preferredSize = [260, 30];

        var move = drop("Intro:", MOVES, "move", "0");
        var dr = row("Duration:");
        var dur = field(dr, "dur", "0.7");
        dr.add("statictext", undefined, "sec per card");
        var en = [];
        for (var i = 0; i < EASES.length; i++) en.push(EASES[i].name);
        var ease = drop("Easing:", en, "ease", "4");
        var sr = row("Stagger:");
        var stagger = field(sr, "stagger", "0.15");
        sr.add("statictext", undefined, "sec between cards");
        var order = drop("Order:", ORDERS, "order", "0");

        var sh = win.add("group");
        sh.alignChildren = ["left", "center"];
        var shuffle = sh.add("checkbox", undefined, "Shuffle loop: every");
        shuffle.value = getS("shuffle", "1") === "1";
        var every = field(sh, "every", "1.8", 3);
        sh.add("statictext", undefined, "s, move");
        var moveTime = field(sh, "moveTime", "0.7", 3);
        sh.add("statictext", undefined, "s");
        var side = drop("Swing to:", SIDES, "side", "0");

        var fl = win.add("group");
        fl.alignChildren = ["left", "center"];
        var flt = fl.add("checkbox", undefined, "Float:");
        flt.value = getS("float", "1") === "1";
        var floatPx = field(fl, "floatPx", "6", 3);
        fl.add("statictext", undefined, "px drift");
        var mblur = win.add("checkbox", undefined, "Motion blur (cards and comp)");
        mblur.value = getS("mblur", "1") === "1";

        var buttons = win.add("group");
        buttons.alignChildren = ["fill", "center"];
        var go = buttons.add("button", undefined, "Build");
        var up = buttons.add("button", undefined, "Update layout");
        var rm = buttons.add("button", undefined, "Remove");
        go.helpTip = "Build a stack from the selected cards";
        up.helpTip = "After moving cards: re-read where they sit (select the null or a card)";
        rm.helpTip = "Put the cards back and delete the Stack null";
        var status = win.add("statictext", undefined,
            "Everything stays editable on the Stack null in Effect Controls.", { multiline: true });
        status.preferredSize = [260, 56];

        function sync() {
            var on = !!(move.selection && move.selection.index < 2);
            dur.enabled = ease.enabled = on;
            every.enabled = moveTime.enabled = side.enabled = shuffle.value;
            floatPx.enabled = flt.value;
        }
        move.onChange = shuffle.onClick = flt.onClick = sync;
        sync();

        function say(f) {
            try { status.text = f(); }
            catch (e) {
                var msg = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : "");
                status.text = msg;
                // the status line is easy to miss in a narrow panel
                alert("Stack could not finish.\n\n" + msg + "\n\nPress Cmd+Z once to undo the half-built stack.", TITLE);
            }
        }
        go.onClick = function () {
            var o = {
                move: move.selection ? move.selection.index : 0,
                dur: Math.max(0.1, num(dur.text, 0.7)),
                ease: ease.selection ? ease.selection.index : 0,
                stagger: Math.max(0, num(stagger.text, 0.15)),
                order: order.selection ? order.selection.index : 0,
                shuffle: shuffle.value,
                every: Math.max(0.2, num(every.text, 1.8)),
                moveTime: Math.max(0.1, num(moveTime.text, 0.7)),
                side: side.selection ? side.selection.index : 0,
                drift: flt.value,
                floatPx: Math.max(0, num(floatPx.text, 6)),
                mblur: mblur.value
            };
            putS("move", o.move); putS("dur", o.dur); putS("ease", o.ease); putS("stagger", o.stagger);
            putS("order", o.order); putS("shuffle", o.shuffle ? 1 : 0); putS("every", o.every);
            putS("moveTime", o.moveTime); putS("side", o.side); putS("float", o.drift ? 1 : 0);
            putS("floatPx", o.floatPx); putS("mblur", o.mblur ? 1 : 0);
            say(function () { return build(o); });
        };
        up.onClick = function () { say(updateLayout); };
        rm.onClick = function () { say(remove); };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    ui(thisObj);

})($.global.__STACK_HOST || this);
