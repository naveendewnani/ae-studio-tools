/*
    Carousel  --  Studio Tools tab
    Select the card layers (plus, optionally, the headline text they should
    circle), pick a style and an intro, press Build. A "Carousel" null is made
    at the centre with every setting on it as an expression control, and the
    cards are parented to it and driven by expressions. Nothing is baked:
    change any control, or keyframe it, afterwards.

    CENTRE
      If the selection has text layers as well as cards, the text is the
      centre: the null sits on it and the orbit is sized to clear it. The
      text itself is left alone. Otherwise the centre is the comp centre.

    SPACING
      The shape is sized from the real card size so there is always a gap of
      "Spacing" (% of a card) between neighbours. When the frame is too small
      for that, Card Size % shrinks the cards while they are in the carousel;
      they grow back to full size as they settle.

    STYLES (switch any time with the Style dropdown on the null)
      Orbit    cards circle the centre flat in the frame, upright, on an oval
               shaped to the comp. Add Depth for a tilted look.
      Ring     cards orbit on a flat ring seen at an angle
      Wheel    the same ring stood upright, cards roll over the top
      Sphere   cards spread over a ball that turns
      Spiral   cards on a spiral (or a helix, with Helix Height)
      Line     a strip that scrolls and loops; Bend curves it, the card
               in the middle gets bigger
      Grid     a wall of rows that scroll, alternate rows the other way

    INTROS (keyframed on the null from the playhead, over Duration)
      Pop in                  cards scale up in place and fade in
      Burst out from centre   cards fly out of the centre
      Swirl in from outside   cards spiral in from beyond the frame
      Spin in and settle      cards orbit in and land where you placed them
      Fly out from placed     the reverse: from your layout into the orbit
      Collapse into centre    an outro: cards spin into the centre and vanish
    "Keep spinning" adds a steady turn on top of any of them.
      Easing      Smooth landing, Strong ease out, Ease in and out, Gentle
                  (Easy Ease), Bounce back (swings past and settles) or Linear.
                  Leaving intros get the mirror image of the ease.
      Scale from  cards start at this % of their carousel size and grow (or
                  shrink, above 100) to it; leaving intros end there
      Card turn   cards also flip (3D, Card Spin Y) or tumble (Card Spin Z)
      Order       which card goes first: top layer, bottom layer or random
    Every intro keyframe is a normal eased key on the null, so the Graph
    Editor can reshape it.

    THE CONTROLS ON THE NULL
      Spin               the main move: 360 = one full turn / one full loop
      Auto Spin (deg/s)  keeps it turning with no keyframes
      Reverse Direction  clockwise / counter-clockwise
      Auto Spacing, Spacing %, Card Width, Card Height
                         with Auto Spacing on, the shape grows or shrinks to keep
                         Spacing % of a card between neighbours (Card Width/Height
                         are measured at Build). Off: Radius / Gap / Row Gap
                         (manual) set the size directly
      Scatter %          each card a slightly different distance and angle
      Axis Rotate X/Y/Z  turn the whole shape, so it spins around any axis
      Flat 2D            no 3D depth or perspective; cards still shrink and
                         fade at the back
      Settle %           0 = in the carousel, 100 = back where you placed each card
      Spread %           0 = every card at the centre, 100 = full size
      Visibility %       fades every card (used by the intros)
      Card Size %        card scale while in the carousel (keyframe it to grow cards)
      Card Spin Y / Z    each card turning on its own: flip / tumble
      Equal Size %       100 = every card scaled to the average card size while
                         in the carousel; they return to their own size on settle
      Arc %              Orbit/Ring/Wheel/Spiral: how much of the turn the cards use
      Radius (manual), Orbit Height %, Depth
                         across, up-and-down (Orbit) and how far back it goes
      Tilt               Ring/Spiral: viewing angle. Wheel: turn of the
                         wheel. Line: angle of the line. Grid: lean of the wall
      Spiral Turns / Inner % / Flow % / Helix Height
      Gap / Row Gap (manual), Columns, Bend, Alternate Rows, Focus Width   (Line, Grid)
      Front Boost %, Back Scale %, Back Opacity %, Back Blur     depth look
      Cards Face         Camera, Outward or Inward (Orbit: tops out or in;
                         Line/Grid: follow the line)
      Stagger (s), Stagger Order
                         each card runs this much later than the one before it
      Float (px), Float Speed   gentle drift on every card

    The cards are made 3D so they pass in front of and behind each other.
    To have them pass behind a headline, make the headline 3D too.
    Remove (with the null or a card selected) puts everything back.
*/
(function (thisObj) {

    var TITLE = "Carousel";
    var SETTINGS = "StudioCarousel";
    var RIG = "Studio Tools Carousel";          // comment on the null
    var WAS2D = "[carousel: was 2D]";           // added to a card's comment
    var MARK = "// Studio Tools Carousel";      // first line of every expression
    var BLUR = "Carousel Blur";

    // order matters: the expressions read the Style dropdown as 1..7 in this order
    var STYLES = ["Orbit", "Ring", "Wheel", "Sphere", "Spiral", "Line", "Grid"];
    var ORBIT = 0, RING = 1, WHEEL = 2, SPHERE = 3, SPIRAL = 4, LINE = 5, GRID = 6;
    var HINTS = [
        "Cards circle the centre flat in the frame, with space between them. Select the headline text too and they circle it.",
        "Cards orbit on a ring seen at an angle; the front card is biggest.",
        "An upright ring: cards roll over the top and under the bottom.",
        "Cards spread over a turning ball.",
        "Cards on a spiral. Keyframe Spiral Flow from -100 to 0 to unwind them from the centre.",
        "A looping strip; the middle card is biggest. Bend it into a curve on the null.",
        "A wall of rows that scroll, alternate rows the other way."
    ];
    var FACES = ["Camera", "Outward", "Inward"];
    var INTROS = ["None", "Pop in", "Burst out from centre", "Swirl in from outside",
                  "Spin in and settle", "Fly out from placed", "Collapse into centre"];
    var LEAVING = { 5: true, 6: true };         // intros that end away from the layout
    var TURNS = ["None", "Flip (3D)", "Tumble (flat)"];
    var ORDERS = ["Top layer first", "Bottom layer first", "Random"];
    // out = influence leaving the first key, inn = arriving at the last;
    // over = how far past the end value to swing before settling (0 = none)
    var EASES = [
        { name: "Smooth landing", out: 20, inn: 85, over: 0 },
        { name: "Strong ease out", out: 5, inn: 95, over: 0 },
        { name: "Ease in and out", out: 60, inn: 60, over: 0 },
        { name: "Gentle (Easy Ease)", out: 33, inn: 33, over: 0 },
        { name: "Bounce back", out: 20, inn: 60, over: 0.08 },
        { name: "Linear", linear: true, over: 0 }
    ];

    // ── settings ──
    function getS(k, d) {
        try { if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k); } catch (e) {}
        return d;
    }
    function putS(k, v) { try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {} }
    function num(s, d) { var n = parseFloat(s); return isNaN(n) ? d : n; }
    function idx(s, max) { var n = parseInt(s, 10); return (n >= 0 && n < max) ? n : 0; }

    // ── the expressions ──
    // own: this card's longest side in comp pixels at Build, for Equal Size
    function head(i, n, own) {
        return [
            MARK + ": card " + (i + 1) + " of " + n + ". The controls are on the parent null.",
            'var c = parent;',
            'var own = ' + Math.max(1, Math.round(own || 1)) + ';',
            'function k(nm) { return c.effect(nm)(1); }',
            'var i = ' + i + ', n = ' + n + ';',
            'function rnd(s) { var q = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return q - Math.floor(q); }',
            // Stagger Order: 1 top layer first, 2 bottom layer first, 3 random
            'var so = Math.round(k("Stagger Order").value);',
            'var oi = so == 2 ? n - 1 - i : (so == 3 ? Math.floor(rnd(i + 23) * n) : i);',
            'var t = time - oi * k("Stagger (s)").value;',
            'function at(nm) { return k(nm).valueAtTime(t); }',
            'var style = Math.round(k("Style").value);',
            'var R = k("Radius (manual)").value, D = k("Depth").value;',
            'var tl = degreesToRadians(k("Tilt").value);',
            'var spin = (at("Spin") + k("Auto Spin (deg/s)").value * t) * (k("Reverse Direction").value ? -1 : 1);',
            'var arc = at("Arc %") / 100, sp = at("Spread %") / 100;',
            'var e = Math.max(0, Math.min(1, at("Settle %") / 100));',
            'var x = 0, y = 0, z = 0, back = 0, front = 1, fade = 1, roll = 0, oa = 0, wall = false;',
            'function wrap(v, len) { return ((v + len / 2) % len + len) % len - len / 2; }',
            // Auto Spacing: size the shape from the cards so neighbours sit Spacing % of a card apart
            'var auto = k("Auto Spacing").value, cs = at("Card Size %") / 100, spc = Math.max(-0.9, k("Spacing %").value / 100);',
            'var cW = k("Card Width").value * cs, cH = k("Card Height").value * cs;',
            'var step = Math.max(cW, cH) * (1 + spc);',
            'var oq = Math.max(0.05, k("Orbit Height %").value / 100);',
            'if (auto) {',
            '  if (style == 1) R = n * step / (Math.PI * (3 * (1 + oq) - Math.sqrt((3 + oq) * (1 + 3 * oq))));',
            '  else if (style == 2 || style == 3) R = n * step / (2 * Math.PI);',
            '  else if (style == 4) R = Math.sqrt(n) * step * 0.6;',
            '  else if (style == 5) R = n * step / (2 * Math.PI * 0.6 * Math.max(0.1, k("Spiral Turns").value));',
            '}',
            'var GX = auto ? cW * (1 + spc) : k("Gap (manual)").value;',
            'var GY = auto ? cH * (1 + spc) : k("Row Gap (manual)").value;',
            // Scatter: each card its own slightly different distance and angle
            'var sc = k("Scatter %").value / 100;',
            'var rj = 1 + sc * (rnd(i + 1) - 0.5) * 0.6, aj = sc * (rnd(i + 11) - 0.5) * (360 / Math.max(1, n)) * 0.6;',
            'if (style == 1) {',
            '  oa = degreesToRadians(spin + aj + 360 * arc * (n > 0 ? i / n : 0));',
            '  x = R * rj * Math.sin(oa); y = -R * rj * oq * Math.cos(oa); roll = radiansToDegrees(oa);',
            '  z = D * Math.cos(oa);',
            '  back = D > 0 ? (1 + Math.cos(oa)) / 2 : 0; front = D > 0 ? 1 - back : 0;',
            '} else if (style == 2 || style == 3 || style == 5) {',
            '  var u = n > 1 ? i / (style == 5 ? n - 1 : n) : 0;',
            '  var r = R * rj, a;',
            '  if (style == 5) {',
            '    var w = u * arc + at("Spiral Flow %") / 100;',
            '    var inner = k("Spiral Inner %").value / 100;',
            '    r = R * rj * Math.max(0, inner + (1 - inner) * w);',
            '    a = degreesToRadians(spin + aj + k("Spiral Turns").value * 360 * w);',
            '    y = k("Helix Height").value * (w - 0.5);',
            '  } else {',
            '    a = degreesToRadians(spin + aj + 360 * arc * u);',
            '  }',
            '  var h = r * Math.sin(a), d = -(R ? D * r / R : 0) * Math.cos(a);',
            '  back = (1 - Math.cos(a)) / 2; front = 1 - back;',
            '  if (style == 3) { y = h; x = d * Math.sin(tl); z = d * Math.cos(tl); }',
            '  else { x = h; var y0 = y; y = y0 * Math.cos(tl) - d * Math.sin(tl); z = y0 * Math.sin(tl) + d * Math.cos(tl); }',
            '} else if (style == 4) {',
            '  var kk = i + 0.5, ph = Math.acos(1 - 2 * kk / n), th = Math.PI * (1 + Math.sqrt(5)) * kk;',
            '  var ux = Math.sin(ph) * Math.cos(th), uy = -Math.cos(ph), uz = Math.sin(ph) * Math.sin(th);',
            '  var s3 = degreesToRadians(spin);',
            '  var rx = ux * Math.cos(s3) + uz * Math.sin(s3), rz = -ux * Math.sin(s3) + uz * Math.cos(s3);',
            '  var ty = uy * Math.cos(tl) - rz * Math.sin(tl), tz = uy * Math.sin(tl) + rz * Math.cos(tl);',
            '  x = rx * R; y = ty * R; z = tz * D; back = (tz + 1) / 2; front = 1 - back;',
            '} else if (style == 6) {',
            '  var g = GX, len = Math.max(1, n * g), half = len / 2;',
            '  var s = wrap(i * g + spin / 360 * len, len), b = k("Bend").value;',
            '  var lx = s, ly = b * (s / half) * (s / half);',
            '  x = lx * Math.cos(tl) - ly * Math.sin(tl); y = lx * Math.sin(tl) + ly * Math.cos(tl);',
            '  front = Math.max(0, 1 - Math.abs(s) / Math.max(1, k("Focus Width").value));',
            '  back = 1 - front; z = D * back;',
            '  fade = Math.max(0, Math.min(1, (half - Math.abs(s)) / (0.5 * g)));',
            '  roll = radiansToDegrees(Math.atan(2 * b * s / (half * half))) + k("Tilt").value;',
            '} else {',
            '  var cols = Math.max(1, Math.round(k("Columns").value)), rows = Math.ceil(n / cols);',
            '  var row = Math.floor(i / cols), col = i % cols;',
            '  var g = GX, len = Math.max(1, cols * g), half = len / 2;',
            '  var dir = (k("Alternate Rows").value && row % 2) ? -1 : 1;',
            '  var s = wrap(col * g - (cols - 1) * g / 2 + dir * spin / 360 * len, len);',
            '  var yy = (row - (rows - 1) / 2) * GY;',
            '  x = s; y = yy * Math.cos(tl); z = yy * Math.sin(tl);',
            '  fade = Math.max(0, Math.min(1, (half - Math.abs(s)) / (0.5 * g)));',
            '  back = 0; front = 0; wall = true;',
            '}',
            'x *= sp; y *= sp; z *= sp;',
            // Axis Rotate X / Y / Z: turn the whole shape, so it can spin around any axis
            'var ax = degreesToRadians(k("Axis Rotate X").value), ay = degreesToRadians(k("Axis Rotate Y").value), az = degreesToRadians(k("Axis Rotate Z").value);',
            'if (ax || ay || az) {',
            '  var y1 = y * Math.cos(ax) - z * Math.sin(ax), z1 = y * Math.sin(ax) + z * Math.cos(ax);',
            '  var x2 = x * Math.cos(ay) + z1 * Math.sin(ay), z2 = -x * Math.sin(ay) + z1 * Math.cos(ay);',
            '  x = x2 * Math.cos(az) - y1 * Math.sin(az); y = x2 * Math.sin(az) + y1 * Math.cos(az); z = z2;',
            '  if ((ax || ay) && style <= 5) { back = Math.max(0, Math.min(1, 0.5 + z / (2 * Math.max(1, R * sp)))); front = 1 - back; }',
            '  roll += radiansToDegrees(az);',
            '}',
            'if (k("Flat 2D (no depth)").value) z = 0;',
            'var F = k("Float (px)").value, fs = k("Float Speed").value;',
            'x += F * Math.sin(2 * Math.PI * (fs * time + i * 0.37));',
            'y += F * Math.cos(2 * Math.PI * (fs * time * 0.8 + i * 0.61));',
            'var C = c.transform.anchorPoint.value;',
            'var P = [C[0] + x, C[1] + y, (C.length > 2 ? C[2] : 0) + z];'
        ].join("\n") + "\n";
    }

    var TAILS = {
        position: [
            'var v = value;',
            '[P[0] + (v[0] - P[0]) * e, P[1] + (v[1] - P[1]) * e, P[2] + ((v.length > 2 ? v[2] : 0) - P[2]) * e];'
        ],
        scale: [
            'var bs = k("Back Scale %").value / 100, fb = k("Front Boost %").value / 100;',
            // Equal Size: scale this card toward the average card size
            'var eq = Math.max(0, Math.min(1, at("Equal Size %") / 100));',
            'var even = 1 + (Math.max(k("Card Width").value, k("Card Height").value) / own - 1) * eq;',
            'var f = (1 + (bs - 1) * back) * (1 + fb * Math.pow(front, 3)) * at("Card Size %") / 100 * even;',
            'f = f + (1 - f) * e;',
            'var v = value;',
            '[v[0] * f, v[1] * f, (v.length > 2 ? v[2] : 100) * f];'
        ],
        opacity: [
            'var bo = k("Back Opacity %").value / 100;',
            'var o = value * (1 + (bo - 1) * back) * fade * Math.max(0, at("Visibility %")) / 100;',
            'o + (value - o) * e;'
        ],
        orientation: [
            'var m = Math.round(k("Cards Face").value), q = [0, 0, 0];',
            'if (m > 1) {',
            '  if (style == 1) q = [0, 0, roll + (m == 3 ? 180 : 0)];',
            '  else if (style == 6) q = [0, 0, roll];',
            '  else if (wall) q = lookAt([0, 0, 0], [0, -Math.sin(tl), Math.cos(tl)]);',
            '  else if (m == 2) q = lookAt([x, y, z], [0, 0, 0]);',
            '  else q = lookAt([0, 0, 0], [x, y, z]);',
            '}',
            // Card Spin Y / Z: each card turning on its own (flip or tumble)
            'q = [q[0], q[1] + at("Card Spin Y"), q[2] + at("Card Spin Z")];',
            'var v = value;',
            '[q[0] + (v[0] - q[0]) * e, q[1] + (v[1] - q[1]) * e, q[2] + (v[2] - q[2]) * e];'
        ],
        blur: [
            'k("Back Blur").value * back * (1 - e);'
        ]
    };

    function expr(i, n, part, own) { return head(i, n, own) + TAILS[part].join("\n"); }

    // ── controls on the null ──
    // [name, kind, default]; kind: s slider, a angle, c checkbox, or an array = dropdown items
    function controlList(style, d) {
        return [
            ["Style", STYLES, style + 1],
            ["Cards Face", FACES, d.face + 1],
            ["Spin", "a", 0],
            ["Auto Spin (deg/s)", "s", 0],
            ["Reverse Direction", "c", d.reverse],
            ["Settle %", "s", 0],
            ["Spread %", "s", 100],
            ["Visibility %", "s", 100],
            ["Card Size %", "s", d.size],
            ["Equal Size %", "s", d.equal],
            ["Card Spin Y", "a", 0],
            ["Card Spin Z", "a", 0],
            ["Auto Spacing", "c", 1],
            ["Spacing %", "s", d.spacing],
            ["Card Width", "s", Math.round(d.cw)],
            ["Card Height", "s", Math.round(d.ch)],
            ["Scatter %", "s", 0],
            ["Arc %", "s", 100],
            ["Radius (manual)", "s", d.radius],
            ["Orbit Height %", "s", d.orbitH],
            ["Depth", "s", d.depth],
            ["Tilt", "a", d.tilt],
            ["Axis Rotate X", "a", 0],
            ["Axis Rotate Y", "a", 0],
            ["Axis Rotate Z", "a", 0],
            ["Flat 2D (no depth)", "c", d.flat],
            ["Spiral Turns", "s", 1.25],
            ["Spiral Inner %", "s", 20],
            ["Spiral Flow %", "s", 0],
            ["Helix Height", "s", 0],
            ["Gap (manual)", "s", d.gap],
            ["Row Gap (manual)", "s", d.rowGap],
            ["Columns", "s", d.cols],
            ["Bend", "s", 0],
            ["Alternate Rows", "c", 1],
            ["Focus Width", "s", d.focus],
            ["Front Boost %", "s", d.boost],
            ["Back Scale %", "s", d.backScale],
            ["Back Opacity %", "s", d.backOpacity],
            ["Back Blur", "s", d.blur],
            ["Stagger (s)", "s", d.stagger],
            ["Stagger Order", ORDERS, d.order + 1],
            ["Float (px)", "s", 0],
            ["Float Speed", "s", 0.3]
        ];
    }

    // a lookup, not a chain of ?: (ExtendScript gets long ?: chains wrong)
    var KINDS = { a: "ADBE Angle Control", c: "ADBE Checkbox Control", s: "ADBE Slider Control" };

    function addControls(nul, list) {
        for (var i = 0; i < list.length; i++) {
            var name = list[i][0], kind = list[i][1], val = list[i][2];
            var mn = (typeof kind === "string" && KINDS[kind]) ? KINDS[kind] : "ADBE Dropdown Control";
            var fxp = nul.property("ADBE Effect Parade");
            var ef = fxp.addProperty(mn);
            var prop = ef.property(1);
            if (mn === "ADBE Dropdown Control") {
                // setting the menu items swaps in a new effect and kills every
                // old reference (even its name lookup), so fetch it again by position
                var made = prop.setPropertyParameters(kind);
                var parade = nul.property("ADBE Effect Parade");
                ef = parade.property(parade.numProperties);
                prop = made || ef.property(1);
            }
            ef.name = name;
            prop.setValue(val);
        }
        return nul.property("ADBE Effect Parade");
    }

    // starting values for each style. g: comp size, centre, headline half
    // size, average card size, card count and spacing (fraction of a card)
    function defaults(style, g, o) {
        var W = g.W, H = g.H, M = Math.min(W, H), n = g.n, cw = g.cw, ch = g.ch;
        var big = Math.max(cw, ch), step = big * (1 + g.gap), m = M * 0.04;
        var d = {
            face: o.face, size: 100, radius: Math.round(W * 0.3), orbitH: 100,
            depth: Math.round(W * 0.2), tilt: 10,
            gap: Math.round(cw * (1 + g.gap)), rowGap: Math.round(ch * (1 + g.gap)),
            cols: Math.ceil(Math.sqrt(n)), focus: Math.round(cw * 1.5),
            boost: 10, backScale: 75, backOpacity: 70, blur: o.blur ? 6 : 0, stagger: o.stagger,
            cw: cw, ch: ch, spacing: Math.round(g.gap * 100), reverse: o.reverse ? 1 : 0, flat: o.flat ? 1 : 0,
            order: o.order, equal: o.equal ? 100 : 0
        };
        function shrinkTo(room, need) { return Math.max(25, Math.min(100, Math.round(room / need * 100))); }
        // the Spacing % that makes Auto Spacing land on exactly this layout
        function spacingFor(length, perCard) {
            return Math.round(Math.max(-90, (length / (perCard * d.size / 100) - 1) * 100));
        }

        if (style === ORBIT) {
            // the biggest card size at which an oval filling the frame keeps
            // every card inside the frame, clear of the headline (corners
            // included) and Spacing % apart from its neighbours
            var FX = Math.min(g.cx, W - g.cx) - m, FY = Math.min(g.cy, H - g.cy) - m;
            var s, rx, ry, per;
            for (s = 1; s >= 0.25; s -= 0.01) {
                rx = FX - s * cw / 2; ry = FY - s * ch / 2;
                if (rx <= 0 || ry <= 0) continue;
                if (g.hx || g.hy) {
                    var X = g.hx + s * cw / 2 + m, Y = g.hy + s * ch / 2 + m;
                    if ((X / rx) * (X / rx) + (Y / ry) * (Y / ry) > 1) continue;
                }
                per = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
                if (per >= n * s * step) break;
            }
            s = Math.max(0.25, s);
            rx = Math.max(1, FX - s * cw / 2); ry = Math.max(1, FY - s * ch / 2);
            per = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
            d.size = Math.round(s * 100);
            d.radius = Math.round(rx);
            d.orbitH = Math.round(ry / rx * 100);
            d.spacing = spacingFor(per, n * big);
            d.depth = 0; d.tilt = 0; d.boost = 0; d.backScale = 100; d.backOpacity = 100; d.blur = 0;
        } else if (style === RING || style === WHEEL) {
            var span = style === RING ? W : H;
            var want = n * step / (2 * Math.PI), cap = span * 0.42;
            var r = Math.max(span * 0.28, Math.min(want, cap));
            d.size = shrinkTo(2 * Math.PI * r, n * step);
            d.radius = Math.round(r);
            d.spacing = spacingFor(2 * Math.PI * r, n * big);
            d.depth = Math.round(r * 0.7);
            d.tilt = style === RING ? 10 : 0;
        } else if (style === SPHERE) {
            var rs = Math.min(Math.sqrt(n) * step * 0.6, M * 0.42);
            d.size = shrinkTo(rs, Math.sqrt(n) * step * 0.6);
            d.radius = Math.round(Math.max(rs, M * 0.25)); d.depth = d.radius;
            d.spacing = spacingFor(d.radius, Math.sqrt(n) * big * 0.6);
            d.tilt = 15; d.backScale = 60; d.backOpacity = 50;
        } else if (style === SPIRAL) {
            d.radius = Math.round(M * 0.42); d.depth = Math.round(M * 0.15); d.tilt = 60;
            d.size = shrinkTo(2 * Math.PI * d.radius * 0.6 * 1.25, n * step);
            d.spacing = spacingFor(2 * Math.PI * d.radius * 0.6 * 1.25, n * big);
        } else if (style === LINE) {
            d.depth = 200; d.boost = 25; d.backScale = 80; d.backOpacity = 60; d.tilt = 0;
        } else {
            d.depth = 0; d.tilt = 0; d.boost = 0; d.backScale = 100; d.backOpacity = 100; d.blur = 0;
        }
        return d;
    }

    function isRig(l) { return !!l && l.comment === RIG; }
    function sameIdx(a, b) { return (a ? a.index : 0) === (b ? b.index : 0); }

    // comp-space box of a layer, read through a temporary expression on the null
    function compBox(nul, l) {
        var ctl = nul.property("ADBE Effect Parade").addProperty("ADBE Point Control");
        var probe = ctl.property(1);
        var lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
        try {
            var corners = [[0, 0], [1, 0], [0, 1], [1, 1]];
            for (var c = 0; c < 4; c++) {
                probe.expression = "var l = thisComp.layer(" + l.index + ");\n" +
                    "var r = l.sourceRectAtTime(time, false);\n" +
                    "l.toComp([r.left + r.width * " + corners[c][0] + ", r.top + r.height * " + corners[c][1] + "]);";
                probe.expressionEnabled = true;
                var p = probe.valueAtTime(l.containingComp.time, false);
                if (probe.expressionError) throw new Error(probe.expressionError);
                for (var k = 0; k < 2; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
            }
        } finally {
            ctl.remove();
        }
        return { cx: (lo[0] + hi[0]) / 2, cy: (lo[1] + hi[1]) / 2, hx: (hi[0] - lo[0]) / 2, hy: (hi[1] - lo[1]) / 2 };
    }

    // ── build ──
    function build(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers, cards = [], texts = [], skipped = 0;
        for (var i = 0; i < sel.length; i++) {
            var l = sel[i];
            if (isRig(l) || isRig(l.parent)) return "\"" + l.name + "\" is already in a carousel. Remove that one first.";
            if (l instanceof CameraLayer || l instanceof LightLayer || l.locked ||
                (l instanceof AVLayer && !l.hasVideo)) { skipped++; continue; }
            if (l instanceof TextLayer) texts.push(l); else cards.push(l);
        }
        // text is the centre only when there are other cards to circle it
        if (cards.length < 2) { cards = cards.concat(texts); texts = []; }
        if (cards.length < 2) return "Select at least two card layers.";
        cards.sort(function (a, b) { return a.index - b.index; });
        var n = cards.length, top = cards[0];

        var cw = 0, ch = 0, start = Infinity, end = -Infinity, owns = [];
        for (i = 0; i < n; i++) {
            var sc = cards[i].property("ADBE Transform Group").property("ADBE Scale").value;
            var w = 0, h = 0;
            try {
                var r = cards[i].sourceRectAtTime(comp.time, false);
                w = r.width; h = r.height;
            } catch (e) {
                try { w = cards[i].source.width; h = cards[i].source.height; } catch (e2) {}
            }
            owns.push(Math.max(w * Math.abs(sc[0]), h * Math.abs(sc[1])) / 100);
            cw += w * Math.abs(sc[0]) / 100;
            ch += h * Math.abs(sc[1]) / 100;
            start = Math.min(start, cards[i].inPoint);
            end = Math.max(end, cards[i].outPoint);
        }
        cw = Math.max(40, cw / n); ch = Math.max(40, ch / n);

        var outer = cards[0].parent;
        for (i = 1; i < n; i++) if (!sameIdx(cards[i].parent, outer)) { outer = null; break; }

        app.beginUndoGroup("Carousel: " + STYLES[o.style]);
        try {
            var nul = comp.layers.addNull(end - start);
            nul.startTime = start; nul.inPoint = start; nul.outPoint = end;
            nul.name = "Carousel";
            nul.comment = RIG;
            nul.moveBefore(top);

            var g = { W: comp.width, H: comp.height, n: n, cw: cw, ch: ch, gap: o.spacing / 100,
                      cx: comp.width / 2, cy: comp.height / 2, hx: 0, hy: 0 };
            if (texts.length) {
                var lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
                for (i = 0; i < texts.length; i++) {
                    try {
                        var b = compBox(nul, texts[i]);
                        lo[0] = Math.min(lo[0], b.cx - b.hx); hi[0] = Math.max(hi[0], b.cx + b.hx);
                        lo[1] = Math.min(lo[1], b.cy - b.hy); hi[1] = Math.max(hi[1], b.cy + b.hy);
                    } catch (e3) {}
                }
                if (lo[0] < hi[0]) {
                    g.cx = (lo[0] + hi[0]) / 2; g.cy = (lo[1] + hi[1]) / 2;
                    g.hx = (hi[0] - lo[0]) / 2; g.hy = (hi[1] - lo[1]) / 2;
                }
            }

            nul.threeDLayer = true;
            nul.property("ADBE Transform Group").property("ADBE Position").setValue([g.cx, g.cy, 0]);
            if (outer) nul.parent = outer;

            var d = defaults(o.style, g, o);
            var fxp = addControls(nul, controlList(o.style, d));

            for (i = 0; i < n; i++) {
                var c = cards[i];
                if (!c.threeDLayer) { c.comment = (c.comment ? c.comment + " " : "") + WAS2D; c.threeDLayer = true; }
                var tr = c.property("ADBE Transform Group");
                var pos = tr.property("ADBE Position");
                if (pos.dimensionsSeparated) pos.dimensionsSeparated = false;
                c.parent = nul;
                pos.expression = expr(i, n, "position", owns[i]);
                tr.property("ADBE Scale").expression = expr(i, n, "scale", owns[i]);
                tr.property("ADBE Opacity").expression = expr(i, n, "opacity", owns[i]);
                tr.property("ADBE Orientation").expression = expr(i, n, "orientation", owns[i]);
                if (o.blur) {
                    var bl = c.property("ADBE Effect Parade").addProperty("ADBE Gaussian Blur 2");
                    bl.name = BLUR;
                    bl.property(1).expression = expr(i, n, "blur", owns[i]);
                }
                if (o.mblur) c.motionBlur = true;
            }
            if (o.mblur) comp.motionBlur = true;

            // ── intro keyframes on the null, eased with the chosen preset ──
            var E = EASES[o.ease], leave = !!LEAVING[o.intro];
            var t0 = comp.time, T = o.dur;
            // animate control `nm` from v0 to v1 over the fraction a..b of the
            // intro; leaving intros get the mirror of the ease
            function anim(nm, v0, v1, a, b, noOver) {
                var prop = fxp.property(nm).property(1);
                var ta = t0 + T * (a || 0), tb = t0 + T * (b === undefined ? 1 : b);
                var list = [[ta, v0]];
                if (E.over && !noOver && !leave) list.push([ta + (tb - ta) * 0.7, v1 + (v1 - v0) * E.over]);
                list.push([tb, v1]);
                for (var q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0], list[q][1]);
                var out = leave ? E.inn : E.out, inn = leave ? E.out : E.inn;
                for (q = 0; q < list.length; q++) {
                    var ki = prop.nearestKeyIndex(list[q][0]);
                    if (E.linear) {
                        prop.setInterpolationTypeAtKey(ki, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
                    } else {
                        prop.setTemporalEaseAtKey(ki,
                            [new KeyframeEase(0, q ? inn : 33)],
                            [new KeyframeEase(0, q < list.length - 1 ? out : 33)]);
                    }
                }
            }
            var size = d.size, from = size * o.scaleFrom / 100;
            if (o.intro === 1) {            // scale up in place
                anim("Card Size %", o.scaleFrom === 100 ? 0 : from, size);
                anim("Visibility %", 0, 100, 0, 0.3, true);
                anim("Spin", -30, 0);
            } else if (o.intro === 2) {     // burst out of the centre
                anim("Spread %", 0, 100);
                anim("Visibility %", 0, 100, 0, 0.3, true);
                anim("Spin", -90, 0);
            } else if (o.intro === 3) {     // swirl in from beyond the frame
                anim("Spread %", 230, 100);
                anim("Visibility %", 0, 100, 0, 0.4, true);
                anim("Spin", -240, 0);
            } else if (o.intro === 4) {     // orbit in, land where placed
                anim("Settle %", 0, 100, 0, 1, true);
                anim("Spin", -120, 0);
            } else if (o.intro === 5) {     // leave the layout for the orbit
                anim("Settle %", 100, 0, 0, 1, true);
                anim("Spin", 0, 120);
            } else if (o.intro === 6) {     // spin into the centre and vanish
                anim("Spread %", 100, 0);
                anim("Visibility %", 100, 0, 0.6, 1, true);
                anim("Spin", 0, 120);
            }
            if (o.intro > 1 && o.scaleFrom !== 100) {
                if (leave) anim("Card Size %", size, from); else anim("Card Size %", from, size);
            }
            if (o.intro > 0 && o.turn > 0) {
                var turnProp = o.turn === 1 ? "Card Spin Y" : "Card Spin Z", amount = o.turn === 1 ? 90 : 180;
                if (leave) anim(turnProp, 0, amount); else anim(turnProp, o.turn === 1 ? amount : -amount, 0);
            }
            if (o.spin) fxp.property("Auto Spin (deg/s)").property(1).setValue(o.speed);

            for (i = 0; i < sel.length; i++) sel[i].selected = false;
            nul.selected = true;
            return STYLES[o.style] + " built from " + n + " cards" +
                   (texts.length ? ", circling \"" + texts[0].name + "\"" : "") + ". " +
                   (d.size < 100 ? "Cards shrunk to " + d.size + "% to keep gaps between them. " : "") +
                   "Every setting is on the \"Carousel\" null." +
                   (skipped ? " Skipped " + skipped + " (locked, camera, light or audio)." : "");
        } finally {
            app.endUndoGroup();
        }
    }

    // ── remove ──
    function remove() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers, rig = null;
        for (var i = 0; i < sel.length && !rig; i++) {
            if (isRig(sel[i])) rig = sel[i];
            else if (isRig(sel[i].parent)) rig = sel[i].parent;
        }
        if (!rig) return "Select the Carousel null or one of its cards.";

        app.beginUndoGroup("Carousel: remove");
        try {
            var count = 0;
            for (i = comp.numLayers; i >= 1; i--) {
                var l = comp.layer(i);
                if (!l.parent || l.parent.index !== rig.index) continue;
                var tr = l.property("ADBE Transform Group");
                var props = ["ADBE Position", "ADBE Scale", "ADBE Opacity", "ADBE Orientation"];
                for (var p = 0; p < props.length; p++) {
                    var pr = tr.property(props[p]);
                    if (pr && pr.expression.indexOf(MARK) === 0) pr.expression = "";
                }
                var bl = l.property("ADBE Effect Parade").property(BLUR);
                if (bl) bl.remove();
                l.parent = rig.parent ? rig.parent : null;   // back under any outer parent
                if (l.comment.indexOf(WAS2D) >= 0) {
                    l.comment = l.comment.replace(" " + WAS2D, "").replace(WAS2D, "");
                    l.threeDLayer = false;
                }
                count++;
            }
            rig.remove();
            return "Removed. " + count + " card" + (count === 1 ? " is" : "s are") + " back where they were.";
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
        win.spacing = 6;
        win.margins = 10;

        function row(parent, label) {
            var g = parent.add("group");
            g.alignChildren = ["left", "center"];
            g.add("statictext", undefined, label).preferredSize.width = 78;
            return g;
        }
        function field(parent, label, key, dflt, unit) {
            var g = row(parent, label);
            var f = g.add("edittext", undefined, getS(key, dflt));
            f.characters = 5;
            if (unit) g.add("statictext", undefined, unit);
            return f;
        }
        function check(parent, label, key, dflt) {
            var c = parent.add("checkbox", undefined, label);
            c.value = getS(key, dflt) === "1";
            return c;
        }

        var style = row(win, "Style:").add("dropdownlist", undefined, STYLES);
        style.selection = idx(getS("style2", "0"), STYLES.length);
        var hint = win.add("statictext", undefined, "", { multiline: true });
        hint.preferredSize = [260, 40];

        // panels in After Effects can't scroll, so the settings are split into
        // three sections that share one space; only one shows at a time
        var SECTIONS = ["Intro", "Layout", "Look"];
        var tabsRow = win.add("group");
        tabsRow.alignChildren = ["left", "center"];
        var radios = [];
        for (var si = 0; si < SECTIONS.length; si++) radios.push(tabsRow.add("radiobutton", undefined, SECTIONS[si]));
        var stack = win.add("group");
        stack.orientation = "stack";
        stack.alignChildren = ["fill", "top"];
        var pages = [];
        for (si = 0; si < SECTIONS.length; si++) {
            var pg = stack.add("group");
            pg.orientation = "column";
            pg.alignChildren = ["fill", "top"];
            pg.spacing = 5;
            pages.push(pg);
        }
        var pIntro = pages[0], pLayout = pages[1], pLook = pages[2];

        // Intro
        var intro = row(pIntro, "Intro:").add("dropdownlist", undefined, INTROS);
        intro.selection = idx(getS("intro3", "2"), INTROS.length);
        var dur = field(pIntro, "Duration:", "dur", "1.5", "sec, from the playhead");
        var easeNames = [];
        for (var en = 0; en < EASES.length; en++) easeNames.push(EASES[en].name);
        var ease = row(pIntro, "Easing:").add("dropdownlist", undefined, easeNames);
        ease.selection = idx(getS("ease", "0"), EASES.length);
        var scaleFrom = field(pIntro, "Scale from:", "scaleFrom", "100", "% (0 = grow from nothing)");
        var turn = row(pIntro, "Card turn:").add("dropdownlist", undefined, TURNS);
        turn.selection = idx(getS("turn", "0"), TURNS.length);
        var stagger = field(pIntro, "Stagger:", "stagger", "0.05", "sec per card");
        var order = row(pIntro, "Order:").add("dropdownlist", undefined, ORDERS);
        order.selection = idx(getS("order", "0"), ORDERS.length);
        var spinRow = pIntro.add("group");
        spinRow.alignChildren = ["left", "center"];
        var spin = spinRow.add("checkbox", undefined, "Keep spinning at");
        spin.value = getS("spin", "1") === "1";
        var speed = spinRow.add("edittext", undefined, getS("speed", "12"));
        speed.characters = 4;
        spinRow.add("statictext", undefined, "deg / sec");

        // Layout
        var spacing = field(pLayout, "Spacing:", "spacing", "35", "% of a card between cards");
        var direction = row(pLayout, "Direction:").add("dropdownlist", undefined, ["Clockwise", "Counter-clockwise"]);
        direction.selection = idx(getS("reverse", "0"), 2);
        var face = row(pLayout, "Cards face:").add("dropdownlist", undefined, FACES);
        face.selection = idx(getS("face", "0"), FACES.length);
        var equal = check(pLayout, "Make every card the same size", "equal", "1");
        var flat = check(pLayout, "Flat 2D (no 3D depth or perspective)", "flat", "0");
        var axisNote = pLayout.add("statictext", undefined,
            "More on the Carousel null: Card Size, Orbit Height, Scatter, Axis Rotate X / Y / Z.",
            { multiline: true });
        axisNote.preferredSize = [260, 32];

        // Look
        var blur = check(pLook, "Blur cards at the back", "blur", "1");
        var mblur = check(pLook, "Motion blur (cards and comp)", "mblur", "1");
        var lookNote = pLook.add("statictext", undefined,
            "Depth look on the null: Front Boost, Back Scale, Back Opacity, Back Blur, Float.",
            { multiline: true });
        lookNote.preferredSize = [260, 32];

        function showPage(k) {
            for (var q = 0; q < pages.length; q++) { pages[q].visible = q === k; radios[q].value = q === k; }
            putS("section", k);
        }
        for (si = 0; si < radios.length; si++) {
            (function (k) { radios[k].onClick = function () { showPage(k); }; })(si);
        }
        showPage(idx(getS("section", "0"), SECTIONS.length));

        var buttons = win.add("group");
        buttons.alignChildren = ["fill", "center"];
        var go = buttons.add("button", undefined, "Build");
        var rm = buttons.add("button", undefined, "Remove");
        go.helpTip = "Build a carousel from the selected layers";
        rm.helpTip = "Select the Carousel null or a card, then put everything back";
        var status = win.add("statictext", undefined,
            "Select the cards (and the headline to circle), then Build. Everything stays editable on the Carousel null.",
            { multiline: true });
        status.preferredSize = [260, 56];

        function sync() {
            hint.text = HINTS[style.selection ? style.selection.index : 0];
            var on = !!(intro.selection && intro.selection.index > 0);
            dur.enabled = ease.enabled = scaleFrom.enabled = turn.enabled = on;
            speed.enabled = spin.value;
        }
        style.onChange = intro.onChange = spin.onClick = sync;
        sync();

        go.onClick = function () {
            var o = {
                style: style.selection ? style.selection.index : 0,
                intro: intro.selection ? intro.selection.index : 0,
                dur: Math.max(0.1, num(dur.text, 1.5)),
                spin: spin.value,
                speed: num(speed.text, 12),
                spacing: Math.max(0, num(spacing.text, 35)),
                stagger: Math.max(0, num(stagger.text, 0.05)),
                face: face.selection ? face.selection.index : 0,
                reverse: direction.selection ? direction.selection.index === 1 : false,
                flat: flat.value,
                blur: blur.value,
                mblur: mblur.value,
                equal: equal.value,
                ease: ease.selection ? ease.selection.index : 0,
                scaleFrom: Math.max(0, num(scaleFrom.text, 100)),
                turn: turn.selection ? turn.selection.index : 0,
                order: order.selection ? order.selection.index : 0
            };
            putS("reverse", o.reverse ? 1 : 0); putS("flat", o.flat ? 1 : 0);
            putS("mblur", o.mblur ? 1 : 0); putS("equal", o.equal ? 1 : 0); putS("ease", o.ease); putS("scaleFrom", o.scaleFrom);
            putS("turn", o.turn); putS("order", o.order);
            putS("style2", o.style); putS("intro3", o.intro); putS("dur", o.dur);
            putS("spin", o.spin ? 1 : 0); putS("speed", o.speed); putS("spacing", o.spacing);
            putS("stagger", o.stagger); putS("face", o.face); putS("blur", o.blur ? 1 : 0);
            try { status.text = build(o); }
            catch (e) { status.text = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : ""); }
        };
        rm.onClick = function () {
            try { status.text = remove(); }
            catch (e) { status.text = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : ""); }
        };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    ui(thisObj);

})($.global.__CAROUSEL_HOST || this);
