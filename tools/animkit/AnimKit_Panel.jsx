/*
    AnimKit  --  dockable After Effects panel
    One-click builds for animations that are tedious to rig by hand.
    Everything it makes is ordinary keyframes + expressions, so you can
    retime and re-ease in the graph editor afterwards.

    USE
      1. Select the text layer that holds the number (e.g. "+50%").
      2. Park the playhead where the animation should start.
      3. Pick an animation, press Apply.

    ANIMATIONS
      Count Up        The text itself ticks from Start to End. Keyframes are
                      on the "Count Value" slider on that layer.
      Rolling Digits  Each digit becomes a masked column that scrolls, like
                      an odometer or a slot machine. The original layer is
                      hidden and kept as the controller: its "Roll Value" /
                      "Roll Progress" slider holds the keyframes, and every
                      generated layer is parented to it.
      Applying again to the same layer replaces what was built before.

    INSTALL
      Opens as a tab in Studio Tools, or on its own with File > Scripts >
      Run Script File... on this file.

    ADDING AN ANIMATION
      Push another entry onto PRESETS (see the two at the bottom): a name, a
      hint, ui() to build its options, read() to collect them and apply() to
      do the work on one layer.
*/
(function (thisObj) {

    var NAME = "AnimKit";
    var TAG = "AnimKit roll";   // comment stamped on generated layers so a re-apply can replace them

    // cubic-bezier handles per ease; null = linear
    var EASES = [
        { name: "Ease out (fast start, soft landing)", bez: [0.16, 1, 0.3, 1] },
        { name: "Soft start, long landing", bez: [0.4, 0, 0.1, 1] },
        { name: "Ease in and out", bez: [0.65, 0, 0.35, 1] },
        { name: "Linear", bez: null }
    ];

    // ── pure helpers (no After Effects objects) ──
    function num(s, dflt) {
        var n = parseFloat(String(s).replace(/,/g, ""));
        return isNaN(n) ? dflt : n;
    }

    function pow10(n) {
        var r = 1;
        for (var i = 0; i < n; i++) r *= 10;
        return r;
    }

    // a string literal that is safe to paste into an expression
    function jsStr(s) {
        var out = "";
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i), ch = s.charAt(i);
            if (ch === "\\" || ch === "\"") out += "\\" + ch;
            else if (c < 32 || c > 126) {
                var h = c.toString(16);
                while (h.length < 4) h = "0" + h;
                out += "\\u" + h;
            } else out += ch;
        }
        return "\"" + out + "\"";
    }

    // "+1,250.5%" -> { pre: "+", raw: "1,250.5", suf: "%" }
    function parseText(str) {
        var m = /\d+(,\d{3})*(\.\d+)?/.exec(str);
        if (!m) return null;
        return { pre: str.substring(0, m.index), raw: m[0], suf: str.substring(m.index + m[0].length) };
    }

    function parseNumber(raw) {
        var clean = raw.replace(/,/g, "");
        var dot = clean.indexOf(".");
        return {
            value: parseFloat(clean),
            dec: dot < 0 ? 0 : clean.length - dot - 1,
            commas: raw.indexOf(",") >= 0
        };
    }

    // layer text + the Start/End fields -> everything the builders need
    function resolve(str, o) {
        var t = parseText(str);
        if (!t) return null;
        var inText = parseNumber(t.raw);
        var typed = parseText(String(o.to));
        var end = typed ? parseNumber(typed.raw) : inText;
        var start = parseText(String(o.from));
        var startN = start ? parseNumber(start.raw) : { value: 0, dec: 0, commas: false };
        return {
            pre: t.pre, suf: t.suf,
            from: startN.value, to: end.value,
            dec: Math.max(end.dec, startN.dec),
            commas: end.commas || inText.commas
        };
    }

    // slider controls clamp at +/-1,000,000, so big numbers are stored scaled down
    function sliderMult(r) {
        var m = 1;
        while (Math.max(r.from, r.to) / m > 1000000) m *= 1000;
        return m;
    }

    // one cell per glyph of the number, left to right. P is the digit's place
    // value counted in units of the smallest digit shown.
    function planCells(r, hide) {
        var S = pow10(r.dec);
        var toI = Math.round(r.to * S), fromI = Math.round(r.from * S);
        var nInt = String(Math.floor(Math.max(toI, fromI) / S)).length;
        var cells = [], P;
        for (var e = nInt - 1; e >= 0; e--) {
            P = pow10(e + r.dec);
            cells.push({ kind: "digit", P: P, a: Math.floor(fromI / P) % 10, b: Math.floor(toI / P) % 10,
                         hideable: hide && e >= 1 });
            if (r.commas && e > 0 && e % 3 === 0)
                cells.push({ kind: "sep", ch: ",", P: P, hideable: hide });
        }
        if (r.dec > 0) {
            cells.push({ kind: "sep", ch: ".", P: 0, hideable: false });
            for (var j = r.dec - 1; j >= 0; j--) {
                P = pow10(j);
                cells.push({ kind: "digit", P: P, a: Math.floor(fromI / P) % 10, b: Math.floor(toI / P) % 10,
                             hideable: false });
            }
        }
        return cells;
    }

    // how far one slot column travels (in digits) between its start and end digit
    function slotTravel(a, b, up, spins) {
        var d = b - a;
        if (up) { if (d < 0) d += 10; return d + 10 * spins; }
        if (d > 0) d -= 10;
        return d - 10 * spins;
    }

    // ── expression text ──
    // The stack a rolling column scrolls through is one digit per line:
    //   odometer  [first, 1..9, 0, 1]   (12 lines; "first" is 0, or blank to hide a leading zero)
    //   slot      [0..9, 0]             (11 lines)
    // "line" is the (fractional) line currently sitting in the window.
    var ODO_LINES = 12, SLOT_LINES = 11;

    function stackText(n, first, down) {
        var lines = [];
        if (n === ODO_LINES) lines = [first, "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "1"];
        else lines = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
        if (down) lines.reverse();
        return lines.join("\r");
    }

    // shared head: v = the counter in smallest-digit units, pos(P) = how far the
    // column for place P has turned. A column only moves while the one to its
    // right goes 9 -> 0, which is what makes it read as an odometer.
    function odoHead(scale) {
        return "var v = Math.max(0, parent.effect(\"Roll Value\")(1).value) * " + scale + ";\n" +
               "v = Math.round(v * 1000) / 1000;\n" +
               "function pos(P) { var w = Math.floor(v / P); return w + Math.max(0, v - w * P - (P - 1)); }\n";
    }

    function odoDigitExpr(scale, P, blank, down, lead) {
        return "// AnimKit rolling digit - keyframes are on the parent's \"Roll Value\" slider\n" +
               odoHead(scale) +
               "var p = pos(" + P + "), d = p % 10;\n" +
               "var line = (" + (blank ? "true" : "false") + " && p < 1) ? p : (d < 1 ? d + 10 : d);\n" +
               (down ? "line = " + (ODO_LINES - 1) + " - line;\n" : "") +
               "[0, -line * " + lead + ", 0]";
    }

    function slotDigitExpr(a, travel, delay, down, lead) {
        return "// AnimKit slot digit - keyframes are on the parent's \"Roll Progress\" slider\n" +
               "var t = parent.effect(\"Roll Progress\")(1).valueAtTime(time - " + delay + ") / 100;\n" +
               "var line = (((" + a + " + t * " + travel + ") % 10) + 10) % 10;\n" +
               (down ? "line = " + (SLOT_LINES - 1) + " - line;\n" : "") +
               "[0, -line * " + lead + ", 0]";
    }

    // closes the gap left by hidden leading zeros. items = [[P, width], ...]
    function shiftExpr(scale, items, factor, is3D) {
        var list = [];
        for (var i = 0; i < items.length; i++) list.push("[" + items[i][0] + "," + items[i][1] + "]");
        return "// AnimKit - slides over while leading zeros are hidden\n" +
               odoHead(scale) +
               "var items = [" + list.join(",") + "], gap = 0;\n" +
               "for (var i = 0; i < items.length; i++) gap += items[i][1] * (1 - Math.min(1, pos(items[i][0])));\n" +
               "var dx = gap * " + factor + ";\n" +
               (is3D ? "[value[0] + dx, value[1], value[2]]" : "[value[0] + dx, value[1]]");
    }

    function sepOpacityExpr(scale, P) {
        return odoHead(scale) + "parent.transform.opacity * Math.min(1, pos(" + P + "))";
    }

    function countExpr(r, mult) {
        return "// AnimKit count up - keyframes are on the \"Count Value\" slider\n" +
               "var v = effect(\"Count Value\")(1).value * " + mult + ";\n" +
               "var dec = Math.max(0, Math.round(effect(\"Count Decimals\")(1).value));\n" +
               "var s = Math.abs(v).toFixed(dec);\n" +
               "if (effect(\"Count Commas\")(1).value == 1) {\n" +
               "    var parts = s.split(\".\"), n = parts[0], out = \"\";\n" +
               "    while (n.length > 3) { out = \",\" + n.substr(n.length - 3) + out; n = n.substr(0, n.length - 3); }\n" +
               "    parts[0] = n + out;\n" +
               "    s = parts.join(\".\");\n" +
               "}\n" +
               jsStr(r.pre) + " + s + " + jsStr(r.suf);
    }

    // unit-test hook: lets the maths above be exercised outside After Effects
    if ($.global.__ANIMKIT_TEST) {
        $.global.__ANIMKIT_TEST.api = {
            parseText: parseText, parseNumber: parseNumber, resolve: resolve, planCells: planCells,
            slotTravel: slotTravel, sliderMult: sliderMult, stackText: stackText, jsStr: jsStr,
            odoDigitExpr: odoDigitExpr, slotDigitExpr: slotDigitExpr, shiftExpr: shiftExpr,
            sepOpacityExpr: sepOpacityExpr, countExpr: countExpr, EASES: EASES,
            applyCount: applyCount, applyRoll: applyRoll, TAG: TAG
        };
        return;
    }

    // ── After Effects helpers ──
    function textProp(layer) {
        return layer.property("ADBE Text Properties").property("ADBE Text Document");
    }

    function fx(layer) { return layer.property("ADBE Effect Parade"); }

    // (re)creates an expression control and returns its value property.
    // Always re-fetched by name: adding an effect invalidates older references.
    function setControl(layer, name, matchName, value) {
        var old = fx(layer).property(name);
        if (old) old.remove();
        fx(layer).addProperty(matchName).name = name;
        var p = fx(layer).property(name).property(1);
        p.setValue(value);
        return p;
    }

    function dropControl(layer, name) {
        var old = fx(layer).property(name);
        if (old) old.remove();
    }

    // two keyframes with the chosen ease
    function keySlider(prop, t0, t1, v0, v1, easeIdx) {
        while (prop.numKeys) prop.removeKey(1);
        prop.setValueAtTime(t0, v0);
        prop.setValueAtTime(t1, v1);
        var k1 = prop.nearestKeyIndex(t0), k2 = prop.nearestKeyIndex(t1);
        var bz = EASES[easeIdx] ? EASES[easeIdx].bez : null;
        if (!bz || v0 === v1 || k1 === k2) {
            prop.setInterpolationTypeAtKey(k1, KeyframeInterpolationType.LINEAR);
            if (k2 !== k1) prop.setInterpolationTypeAtKey(k2, KeyframeInterpolationType.LINEAR);
            return;
        }
        var dv = v1 - v0, dt = t1 - t0;
        var outE = new KeyframeEase((bz[1] * dv) / (bz[0] * dt), bz[0] * 100);
        var inE = new KeyframeEase(((1 - bz[3]) * dv) / ((1 - bz[2]) * dt), (1 - bz[2]) * 100);
        prop.setTemporalEaseAtKey(k1, [prop.keyInTemporalEase(k1)[0]], [outE]);
        prop.setTemporalEaseAtKey(k2, [inE], [prop.keyOutTemporalEase(k2)[0]]);
    }

    // gives `layer` the string `str` in the look of the source TextDocument
    function styleText(layer, src, str, just, lead) {
        var st = textProp(layer);
        var d = st.value;
        d.text = str;
        d.font = src.font;
        d.fontSize = src.fontSize;
        d.applyFill = src.applyFill;
        if (src.applyFill) d.fillColor = src.fillColor;
        d.applyStroke = src.applyStroke;
        if (src.applyStroke) {
            d.strokeColor = src.strokeColor;
            d.strokeWidth = src.strokeWidth;
            d.strokeOverFill = src.strokeOverFill;
        }
        d.tracking = src.tracking;
        d.justification = just;
        var extra = ["fauxBold", "fauxItalic", "allCaps", "smallCaps", "horizontalScale", "verticalScale",
                     "baselineShift", "tsume"];
        for (var i = 0; i < extra.length; i++) {
            try { d[extra[i]] = src[extra[i]]; } catch (e) {}
        }
        if (lead) { try { d.leading = lead; } catch (e2) {} }
        st.setValue(d);
    }

    // a new text layer parented to `ref`, positioned in ref's own layer space
    function addChild(comp, ref, src, str, just, lead, x, y, name) {
        var nl = comp.layers.addText(str);
        styleText(nl, src, str, just, lead);
        nl.name = name;
        nl.comment = TAG;
        nl.label = ref.label;
        nl.moveBefore(ref);
        if (ref.threeDLayer) nl.threeDLayer = true;
        nl.setParentWithJump(ref);
        try { nl.inPoint = ref.inPoint; nl.outPoint = ref.outPoint; } catch (e) {}
        var tr = nl.property("ADBE Transform Group");
        tr.property("ADBE Position").setValue(ref.threeDLayer ? [x, y, 0] : [x, y]);
        tr.property("ADBE Opacity").expression = "parent.transform.opacity";
        return nl;
    }

    function removeGenerated(comp, ref) {
        for (var i = comp.numLayers; i >= 1; i--) {
            var l = comp.layer(i);
            if (l.comment === TAG && l.parent && l.parent.index === ref.index) l.remove();
        }
    }

    // ── Count Up ──
    function applyCount(comp, layer, o) {
        var st = textProp(layer);
        var src = st.valueAtTime(comp.time, true);
        var r = resolve(String(src.text), o);
        if (!r) throw new Error("no number found in the text");
        var mult = sliderMult(r);

        setControl(layer, "Count Decimals", "ADBE Slider Control", r.dec);
        setControl(layer, "Count Commas", "ADBE Checkbox Control", r.commas ? 1 : 0);
        var val = setControl(layer, "Count Value", "ADBE Slider Control", r.from / mult);
        keySlider(val, comp.time, comp.time + o.dur, r.from / mult, r.to / mult, o.ease);
        st.expression = countExpr(r, mult);
    }

    // ── Rolling Digits ──
    function applyRoll(comp, layer, o) {
        var st = textProp(layer);
        var src = st.valueAtTime(comp.time, true);
        var str = String(src.text);
        if (/[\r\n\x03]/.test(str))
            throw new Error("the text has more than one line - put the number on its own text layer");
        var r = resolve(str, o);
        if (!r) throw new Error("no number found in the text");

        var slot = o.style === 1;
        var hide = !slot && o.hideZeros;
        var cells = planCells(r, hide);
        var S = pow10(r.dec), mult = sliderMult(r), scale = mult * S;
        var LEFT = ParagraphJustification.LEFT_JUSTIFY, CENTER = ParagraphJustification.CENTER_JUSTIFY;
        var i, c;

        removeGenerated(comp, layer);
        dropControl(layer, "Roll Value");
        dropControl(layer, "Roll Progress");

        // the glyph each cell lands on, and the finished line as AE would set it
        var glyphs = [];
        for (i = 0; i < cells.length; i++) glyphs.push(cells[i].kind === "digit" ? String(cells[i].b) : cells[i].ch);
        var full = r.pre + glyphs.join("") + r.suf;

        // measure the font on a throwaway layer
        var wantLead = Math.round(src.fontSize * 1.25);
        var probe = comp.layers.addText("0");
        var colW = 0, sufX = 0, dx = 0, dy = 0, capTop, capH, lead;
        try {
            var box = function (s, just) {
                styleText(probe, src, s, just || LEFT, wantLead);
                return probe.sourceRectAtTime(comp.time, false);
            };
            var right = function (s) { var b = box(s); return b.left + b.width; };
            // advance width of s = how far it pushes a following "0"
            var r0 = right("0");
            var adv = function (s) { return right(s + "0") - r0; };
            for (i = 0; i < 10; i++) colW = Math.max(colW, adv(String(i)));

            // Put every cell exactly where its glyph sits in the finished line, so
            // the animation lands on the layout that was designed. Kerning only
            // moves what follows a glyph, so the right ink edge of the line up to
            // a glyph is that glyph's right edge in the whole line.
            var run = r.pre, own;
            for (i = 0; i < cells.length; i++) {
                run += glyphs[i];
                var edge = right(run);
                own = box(glyphs[i], cells[i].kind === "digit" ? CENTER : LEFT);
                cells[i].x = edge - (own.left + own.width);
                cells[i].w = adv(glyphs[i]);
            }
            if (r.suf) {
                var end = right(full);
                own = box(r.suf);
                sufX = end - (own.left + own.width);
            }

            // all of the above is measured left-aligned from the origin; shift it
            // to where the original's alignment (or text box) actually puts the line
            var flat = box(full);
            if (src.boxText) {
                var orig = layer.sourceRectAtTime(comp.time, false);
                dx = orig.left - flat.left;
                dy = orig.top - flat.top;
            } else {
                dx = box(full, src.justification).left - flat.left;
            }

            var all = box("0123456789");
            capTop = all.top;
            capH = all.height;
            lead = box("0\r0").height - box("0").height;   // the line pitch AE really used
        } finally {
            probe.remove();
        }
        if (!(lead > 0)) lead = wantLead;

        // window each column shows through: the digit height plus a little air,
        // never so tall that the neighbouring line peeks in
        var pad = Math.max(0, Math.min(capH * 0.12, lead - capH));
        var winTop = capTop - pad, winBot = capTop + capH + pad;

        // which way the line grows, for closing the gap left by hidden zeros
        var a = 0;
        if (src.justification === ParagraphJustification.CENTER_JUSTIFY) a = 0.5;
        else if (src.justification === ParagraphJustification.RIGHT_JUSTIFY) a = 1;

        var items = [];
        for (i = 0; i < cells.length; i++) if (cells[i].hideable) items.push([cells[i].P, cells[i].w]);
        var is3D = layer.threeDLayer;
        var slide = function (nl, factor) {
            if (!items.length || factor === 0) return;
            nl.property("ADBE Transform Group").property("ADBE Position").expression =
                shiftExpr(scale, items, factor, is3D);
        };

        var made = [], nl;
        if (r.pre) {
            nl = addChild(comp, layer, src, r.pre, LEFT, 0, dx, dy, "Roll prefix");
            slide(nl, a);
            made.push(nl);
        }

        var up = r.to >= r.from, digitIdx = 0;
        for (i = 0; i < cells.length; i++) {
            c = cells[i];
            if (c.kind === "sep") {
                nl = addChild(comp, layer, src, c.ch, LEFT, 0, c.x + dx, dy, "Roll separator");
                if (c.hideable)
                    nl.property("ADBE Transform Group").property("ADBE Opacity").expression =
                        sepOpacityExpr(scale, c.P);
            } else {
                var expr, text;
                if (slot) {
                    text = stackText(SLOT_LINES, "0", o.down);
                    expr = slotDigitExpr(c.a, slotTravel(c.a, c.b, up, o.spins),
                                         digitIdx * o.stagger * comp.frameDuration, o.down, lead);
                } else {
                    text = stackText(ODO_LINES, c.hideable ? " " : "0", o.down);
                    expr = odoDigitExpr(scale, c.P, c.hideable, o.down, lead);
                }
                digitIdx++;
                nl = addChild(comp, layer, src, text, CENTER, wantLead, c.x + dx, dy, "Roll digit " + digitIdx);

                var mask = nl.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
                var shape = new Shape();
                shape.vertices = [[-colW, winTop], [colW, winTop], [colW, winBot], [-colW, winBot]];
                shape.closed = true;
                mask.property("ADBE Mask Shape").setValue(shape);

                var anim = nl.property("ADBE Text Properties").property("ADBE Text Animators")
                             .addProperty("ADBE Text Animator");
                anim.name = "Roll";
                nl.property("ADBE Text Properties").property("ADBE Text Animators").property("Roll")
                  .property("ADBE Text Animator Properties").addProperty("ADBE Text Position 3D")
                  .expression = expr;

                if (o.blur) nl.motionBlur = true;
            }
            slide(nl, -(1 - a));
            made.push(nl);
        }

        if (r.suf) {
            nl = addChild(comp, layer, src, r.suf, LEFT, 0, sufX + dx, dy, "Roll suffix");
            slide(nl, -(1 - a));
            made.push(nl);
        }

        // the original becomes the hidden controller
        var t0 = comp.time, t1 = comp.time + o.dur;
        if (slot) {
            keySlider(setControl(layer, "Roll Progress", "ADBE Slider Control", 0), t0, t1, 0, 100, o.ease);
        } else {
            keySlider(setControl(layer, "Roll Value", "ADBE Slider Control", r.from / mult),
                      t0, t1, r.from / mult, r.to / mult, o.ease);
        }
        layer.enabled = false;
        if (o.blur) comp.motionBlur = true;
        for (i = 0; i < made.length; i++) made[i].selected = false;
        layer.selected = true;
    }

    // ── panel ──
    var LABEL_W = 92;

    function row(parent, label) {
        var g = parent.add("group");
        g.alignChildren = ["left", "center"];
        g.add("statictext", undefined, label).preferredSize.width = LABEL_W;
        return g;
    }

    function field(parent, label, val, note) {
        var g = row(parent, label);
        var e = g.add("edittext", undefined, val);
        e.characters = 7;
        if (note) g.add("statictext", undefined, note);
        return e;
    }

    function drop(parent, label, items) {
        var d = row(parent, label).add("dropdownlist", undefined, items);
        d.selection = 0;
        return d;
    }

    function numberFields(g, easeIdx) {
        var names = [];
        for (var i = 0; i < EASES.length; i++) names.push(EASES[i].name);
        var f = {
            from: field(g, "Start at:", "0"),
            to: field(g, "End at:", "", "blank = the number in the text"),
            dur: field(g, "Duration (s):", "1.5"),
            ease: drop(g, "Ease:", names)
        };
        f.ease.selection = easeIdx;
        return f;
    }

    function readNumber(f) {
        return {
            from: f.from.text, to: f.to.text,
            dur: Math.max(0.05, num(f.dur.text, 1.5)),
            ease: f.ease.selection ? f.ease.selection.index : 0
        };
    }

    var PRESETS = [];

    PRESETS.push({
        name: "Count Up",
        hint: "The text itself ticks from Start to End. Keeps the layer as it is.",
        done: "Keyframes are on the \"Count Value\" slider - select the layer and press U.",
        ui: function (g) { this.f = numberFields(g, 0); },
        read: function () { return readNumber(this.f); },
        apply: applyCount
    });

    PRESETS.push({
        name: "Rolling Digits",
        hint: "Each digit scrolls in its own masked column. Single-line text only.",
        done: "The original layer is hidden and holds the keyframes - it is selected, press U.",
        ui: function (g) {
            // a fast-start ease smears the first frame once motion blur is on
            var f = numberFields(g, 1);
            f.style = drop(g, "Style:", ["Odometer (counts through every number)",
                                         "Slot (each digit spins to its own)"]);
            f.dir = drop(g, "Scroll:", ["Up", "Down"]);
            f.stagger = field(g, "Stagger (frames):", "3", "slot only");
            f.spins = field(g, "Extra spins:", "1", "slot only");
            f.hide = g.add("checkbox", undefined, "Hide leading zeros (odometer)");
            f.hide.value = true;
            f.blur = g.add("checkbox", undefined, "Motion blur");
            f.blur.value = true;
            var sync = function () {
                var slot = f.style.selection && f.style.selection.index === 1;
                f.stagger.enabled = f.spins.enabled = slot;
                f.hide.enabled = !slot;
            };
            f.style.onChange = sync;
            sync();
            this.f = f;
        },
        read: function () {
            var f = this.f, o = readNumber(f);
            o.style = f.style.selection ? f.style.selection.index : 0;
            o.down = f.dir.selection ? f.dir.selection.index === 1 : false;
            o.stagger = Math.max(0, num(f.stagger.text, 3));
            o.spins = Math.max(0, Math.round(num(f.spins.text, 1)));
            o.hideZeros = f.hide.value;
            o.blur = f.blur.value;
            return o;
        },
        apply: applyRoll
    });

    function build(host) {
        // a Group host is a tab inside Studio Tools, which handles layout itself
        var win = (host instanceof Panel || host instanceof Group) ? host
                : new Window("palette", NAME, undefined, { resizeable: true });
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 8;
        win.margins = 12;

        var names = [];
        for (var i = 0; i < PRESETS.length; i++) names.push(PRESETS[i].name);
        var pick = row(win, "Animation:").add("dropdownlist", undefined, names);
        pick.selection = 0;

        var hint = win.add("statictext", undefined, PRESETS[0].hint, { multiline: true });
        hint.preferredSize = [330, 32];

        var stack = win.add("group");
        stack.orientation = "stack";
        stack.alignChildren = ["fill", "top"];
        var groups = [];
        for (i = 0; i < PRESETS.length; i++) {
            var g = stack.add("group");
            g.orientation = "column";
            g.alignChildren = ["fill", "top"];
            g.spacing = 6;
            PRESETS[i].ui(g);
            g.visible = i === 0;
            groups.push(g);
        }

        var go = win.add("button", undefined, "Apply to selected text");
        var status = win.add("statictext", undefined,
            "Select the text layer with the number and park the playhead where it should start.",
            { multiline: true });
        status.preferredSize = [330, 62];

        function say(msg) { status.text = msg; }

        pick.onChange = function () {
            var idx = pick.selection ? pick.selection.index : 0;
            for (var k = 0; k < groups.length; k++) groups[k].visible = k === idx;
            hint.text = PRESETS[idx].hint;
        };

        go.onClick = function () {
            var comp = app.project ? app.project.activeItem : null;
            if (!(comp && comp instanceof CompItem)) { say("Open a comp first."); return; }
            var sel = comp.selectedLayers, layers = [];
            for (var k = 0; k < sel.length; k++) if (sel[k] instanceof TextLayer) layers.push(sel[k]);
            if (!layers.length) { say("Select the text layer that holds the number."); return; }

            var p = PRESETS[pick.selection ? pick.selection.index : 0];
            var o = p.read();
            var done = 0, errs = [];
            app.beginUndoGroup(NAME + ": " + p.name);
            try {
                for (k = 0; k < layers.length; k++) {
                    try { p.apply(comp, layers[k], o); done++; }
                    catch (e) {
                        errs.push(layers[k].name + ": " + (e.message || e.toString()) +
                                  (e.line ? " (line " + e.line + ")" : ""));
                    }
                }
            } finally {
                app.endUndoGroup();
            }
            say((done ? p.name + " applied to " + done + (done > 1 ? " layers. " : " layer. ") + p.done : "") +
                (errs.length ? (done ? "\n" : "") + "Skipped - " + errs.join("; ") : ""));
        };

        if (win instanceof Group) return win;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        if (win instanceof Window) { win.center(); }
        win.layout.layout(true);
        return win;
    }

    var p = build(thisObj);
    if (p instanceof Window) { p.show(); }

})($.global.__ANIMKIT_HOST || this);
