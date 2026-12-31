/*
    Dots  --  Studio Tools tab
    Select the screens (ads, cards, any picture layers), put the playhead where
    the overlay should start, press Build. A gradient overlay fades in over each
    screen, the overlays shrink down into dots, and the dots land on a ring
    that keeps turning. It is one continuous move: each dot is one shape layer
    that starts out as the overlay.

    MOVES (the Move dropdown on the null switches them any time; Move Amount %
    turns each one up or down)
      Curl               a screen shrinks to a dot, its dots curl round in a
                         smooth loop and land in their places, the next screen
                         a few frames behind. Amount: the size of the loop.
      Follow the leader  a screen shrinks to a dot, its dots run onto the ring
                         in a line and chase round to their places. Amount:
                         200 adds a lap.
      Swirl              curving round the centre into the ring. Amount: how
                         much it curves, 0 is a straight line.
      Orbit and merge    the dots circle each other where the screen was, then
                         that little ring drifts in and opens into the big
                         one. Amount: the size of the little ring.
      Black hole         everything falls into the centre, then bursts out on a
                         spiral and overshoots the ring. Amount: the twist.
      Slingshot          whips round the centre and overshoots. Laps sets how far
                         round. Amount: the overshoot.
      Hop                each dot jumps in an arc. Amount: the height.
      Snake              a wavy line of dots. Amount: the size of the wave.
      Sling: Glide       Slingshot with a hard launch and a long glide, driven
                         directly by the Morph % keys: reshape their speed graph
                         and the whole move follows.
      Sling: Wind-up     pulls back as it shrinks, then whips.
      Sling: Spring      swings past its place and back.
      Sling: Wide swing  a big arc out, then falls in. Amount: how wide.
      On all five, Laps is how many turns round before landing: 0 is the short way
      round, 0.5 a half turn, 1 a full lap. Any value lands each dot in its place,
      give or take the under half a turn it needs to get there.
      Original           the first version: each dot shrinks and leaves in turn,
                         curving to the nearest place, the ring already at full
                         speed. Picking it also loads its Easing and Landing.
    To try one on a rig that is already built, pick it and press Apply: it sets
    the Move, Order, Landing, Stagger and Morph length without rebuilding.

    LANDING (where each dot ends up, also on the null)
      Top, then round to the left   the first screen's first dot takes the top,
                                    the second screen's the next place to the
                                    left, the third's the next, and round again
      Top, then round to the right  the same the other way
      Nearest to each screen        each screen takes the places closest to it

    HOW 3 SCREENS BECOME 8 DOTS
      Every dot of a screen starts exactly on top of that screen, the same size
      and colour, and they all shrink together, so it looks like one overlay
      becoming one dot. Only then do they separate. Screens furthest from the
      ring get the spare dots (3 + 2 + 3 for a row of three).

    THE SCREENS THEMSELVES
      Each screen gets an expression on Opacity that hides it the moment its
      overlay is fully on, so nothing is left behind when the dots leave. The
      screen's own placement is never changed, and Remove clears the expression.

    THE CONTROLS ON THE "Dots" NULL
      Move the null to move the ring. The overlays stay on the screens.
      Overlay %, Morph %     the two keyframed moves; retime them in the Graph Editor
      Move, Move Amount %    which move, and how much of it
      Laps                   the Slingshot moves: turns round before landing
      Landing                which ring place each dot takes
      Screen Order           Left to right, Right to left, Middle out, Outside in
      Screen Stagger (s)     each screen starts this much after the one before it
                             (the panel takes frames and sets this in seconds)
      Overlay Stagger (s)    the same for the overlay fading in
      Dot Stagger (s)        each dot leaves this much after the one before it
      Gradient Start, Gradient End, Gradient Angle, Dot Color
      Ring Radius (px), Dot Size (px), Dot Opacity %
      Dot Round %            0 = square dots, 100 = circles
      Screen Round (px)      the overlay's corners, to match a rounded screen
      Morph Round %          how pill-shaped it gets on the way down
      Spin, Auto Spin (deg/s), Spin Start (s), Spin Ramp (s)
                             the ring starts slowly as the first dots leave and
                             reaches full speed Spin Ramp seconds later, as the
                             last ones land; negative Auto Spin turns it the other way
      Dots Turn              square dots turn with the ring, so they read as
                             squares and diamonds; off keeps them upright

    POP FROM DOTS
      Select other layers (car, price, dealer card) placed where they should
      end up, put the playhead where they should appear, press Pop from dots.
      Each one comes out of the nearest dot and lands exactly where you placed it.
      A precomp counts from what is visible inside it, not its whole frame, and
      grows from that spot. To choose the dot yourself, select it along with the
      layers.
      Pop % on the layer holds the keyframes. Follow Ring on the layer makes it
      keep orbiting with the ring afterwards, staying upright.

    DOTS TO SCREEN
      The way back: put the playhead where it should start and press Dots to
      screen. The dots swirl into one at Screen Centre, four dots come out of it
      to the corners, and a gradient screen opens between them as they go. Nothing
      changes before its keyframes, To Screen % on the null. Popped layers shrink
      back into their own dots as the merge starts. Pressing it again never touches
      the keys or the size; it only brings newly popped layers along.
      To Screen %            the merge, keyframed
      Screen Open %          the screen opening, keyframed separately and used
                             directly: move its keys to change the length, and its
                             Speed Graph or Easy Ease is exactly how the screen moves
      Screen Centre, Screen Width (px), Screen Height (px), Screen Corner (px)
      Screen Start, Screen End   the gradient; it shares Gradient Angle
      Merge Swirl            how far the dots turn as they merge
      Corner Dots Stay       keep the four dots on the corners instead of fading
      Popped Go With Dots    off leaves popped layers where they are

    REVEAL AD
      Place the ad where it should end up, select it, press Reveal ad. The screen
      takes the ad's exact size and place. Switch any time with Reveal on the null:
      Gradient only          the screen stays gradient, the ad is hidden
      Ad opens straight away the ad shows through the opening screen, no gradient
      Glow ray wipe          the gradient screen opens, then a soft band of light
                             crosses it and the ad fades in behind it
      Loading rays, then reveal
                             rays drift across the dark screen as if it were loading,
                             then they fade as one brighter ray crosses it, leaving
                             the ad behind it with a clean edge
      Wipe %                 the reveal's keyframes; retime and shape them like any other
      Load Rays %            the loading rays fading in and out, keyframed
      Load Speed (s)         how long one ray takes to cross; they are always evenly spaced
      Load Strength %, Load Ray Width (px), Load Ray Blur (px)
      Ray Angle, Ray Width (px), Ray Color, Ray Strength %, Ray Softness (px)
      Reveal Feather (px)    the ad's edge in Loading rays; Glow ray wipe uses Ray Softness

    Where each screen sits is read at Build, at the playhead. If you move a
    screen afterwards, press "Update layout". A gradient fill's colours can't
    be set from a script, so the fill stays white to black and a Tint effect
    on each dot colours it from the null.
*/
(function (thisObj) {

    var TITLE = "Dots";
    var SETTINGS = "StudioDots";
    var RIG = "Studio Tools Dots";
    var DOTMARK = "// Studio Tools Dots: dot";
    var SCREENMARK = "// Studio Tools Dots: screen";
    var POPMARK = "// Studio Tools Dots: pop";
    var RECTMARK = "// Studio Tools Dots: rect";
    var REVEALMARK = "// Studio Tools Dots: reveal";
    var RAYMARK = "// Studio Tools Dots: ray";
    var LOADMARK = "// Studio Tools Dots: load";
    var WINDOW_MASK = "Dots window";
    var SWEEP_MASK = "Dots sweep";
    var TINT = "Dots Tint";

    var EASES = [
        { name: "Smooth landing", out: 20, inn: 85 },
        { name: "Strong ease out", out: 5, inn: 95 },
        { name: "Ease in and out", out: 60, inn: 60 },
        { name: "Gentle (Easy Ease)", out: 33, inn: 33 },
        { name: "Even (smoothest)", linear: true },
        { name: "Launch and glide", out: 45, inn: 80 }
    ];
    var POP_EASE = { out: 20, inn: 85 };
    var WIPE_EASE = { out: 45, inn: 75 };

    // the order is the Move dropdown's, and the expression's lookups below follow it;
    // morph is in seconds, the two staggers in frames
    var MOVES = [
        { name: "Curl", morph: 2.6, screens: 3, dots: 3,
          hint: "Each screen shrinks to a dot and its dots curl round in a smooth loop into their places, the screens a few frames apart." },
        { name: "Follow the leader", morph: 3.2, screens: 3, dots: 4,
          hint: "Each screen shrinks to a dot and its dots chase onto the ring and round it, the screens a few frames apart." },
        { name: "Swirl", morph: 2, screens: 3, dots: 2,
          hint: "The dots curve round the centre into the ring, close together." },
        { name: "Orbit and merge", morph: 3, screens: 3, dots: 0,
          hint: "The dots circle each other where the screen was, then that little ring opens into the big one." },
        { name: "Black hole", morph: 2.6, screens: 2, dots: 0,
          hint: "Everything falls into the centre, then bursts out on a spiral and overshoots the ring." },
        { name: "Slingshot", morph: 3, screens: 3, dots: 2, laps: 1,
          hint: "The dots whip round the centre and overshoot the ring. Laps sets how far round they go." },
        { name: "Hop", morph: 1.8, screens: 3, dots: 3,
          hint: "Each dot jumps in an arc onto the ring." },
        { name: "Snake", morph: 2.6, screens: 3, dots: 4,
          hint: "Each screen sends out a wavy line of dots." },
        { name: "Original", morph: 1.4, screens: 3, dots: 2, ease: 2, landing: 2, noRamp: true,
          hint: "The first version: the dots shrink and leave one after another, curving to the nearest places on a ring already turning." },
        { name: "Sling: Glide", morph: 3.6, screens: 3, dots: 3, laps: 0.5, ease: 5,
          hint: "A hard launch and a long glide into place. It runs straight off the Morph % speed graph, so reshape that to change it." },
        { name: "Sling: Wind-up", morph: 3.4, screens: 3, dots: 3, laps: 0.5,
          hint: "Pulls back while it shrinks, then whips round and settles." },
        { name: "Sling: Spring", morph: 3.6, screens: 3, dots: 2, laps: 0.5,
          hint: "Whips round, swings past its place and back, and settles." },
        { name: "Sling: Wide swing", morph: 3.6, screens: 3, dots: 3, laps: 0.5,
          hint: "Swings out wide on a big arc, then falls into the ring." }
    ];
    var ORDERS = ["Left to right", "Right to left", "Middle out", "Outside in"];
    var REVEALS = ["Gradient only", "Ad opens straight away", "Glow ray wipe", "Loading rays, then reveal"];
    var LOAD_RAY_COUNT = 3;
    var LANDINGS = ["Top, then round to the left", "Top, then round to the right", "Nearest to each screen"];

    function getS(k, d) {
        try { if (app.settings.haveSetting(SETTINGS, k)) return app.settings.getSetting(SETTINGS, k); } catch (e) {}
        return d;
    }
    function putS(k, v) { try { app.settings.saveSetting(SETTINGS, k, String(v)); } catch (e) {} }
    function num(s, d) { var n = parseFloat(s); return isNaN(n) ? d : n; }
    function idx(s, max) { var n = parseInt(s, 10); return (n >= 0 && n < max) ? n : 0; }
    function r2(v) { return Math.round(v * 100) / 100; }
    function hex(s) {
        return [parseInt(s.substr(0, 2), 16) / 255, parseInt(s.substr(2, 2), 16) / 255,
                parseInt(s.substr(4, 2), 16) / 255, 1];
    }
    function tr(l) { return l.property("ADBE Transform Group"); }
    function ref(name) { return 'thisComp.layer("' + name.replace(/"/g, '\\"') + '")'; }

    // ── expressions ──
    // m: where this dot belongs, b: the box of the screen it starts on
    function head(m, b, rigName) {
        return [
            DOTMARK + " " + (m.turn + 1) + " of " + m.n + ", screen " + (m.screen + 1) + " of " + m.screens +
                ", order " + m.order + " of " + m.count + ", slot " + m.slot + ", turn " + m.turn + ". The controls are on the null.",
            'var r = ' + ref(rigName) + ';',
            'function k(nm) { return r.effect(nm)(1).value; }',
            'function kt(nm, tt) { return r.effect(nm)(1).valueAtTime(tt); }',
            'var sx = ' + r2(b.x) + ', sy = ' + r2(b.y) + ', sw = ' + r2(b.w) + ', sh = ' + r2(b.h) + ', sa = ' + r2(b.a) + ';',
            'var mgd = ' + r2(0.15 * m.turn / m.n) + ', cr = ' + cornerOf(m) + ';',
            'var B = [' + r2(-90 - m.turn * 360 / m.n) + ', ' + r2(-90 + m.turn * 360 / m.n) + ', ' + r2(-90 + m.slot * 360 / m.n) + '][Math.round(k("Landing")) - 1];',
            'var si = ' + m.screen + ', mc = ' + m.screens + ', dj = ' + m.order + ', dc = ' + m.count + ';',
            'function lerp(a, b, f) { return a + (b - a) * f; }',
            'function cl(x) { return Math.max(0, Math.min(1, x)); }',
            'function sm(x) { x = cl(x); return x * x * (3 - 2 * x); }',
            'var so = Math.round(k("Screen Order")), mid = (mc - 1) / 2, sq = si;',
            'if (so == 2) sq = mc - 1 - si;',
            'if (so == 3) sq = Math.abs(si - mid);',
            'if (so == 4) sq = mid - Math.abs(si - mid);',
            'var sd = sq * k("Screen Stagger (s)");',
            'var ov = cl(kt("Overlay %", time - sq * k("Overlay Stagger (s)")) / 100);',
            // the whole screen shrinks as one shape and only the moving part is staggered per
            // dot, except in Original, where each dot shrinks in its own turn too
            'var mov = Math.round(k("Move"));',
            'var SE = [0.4, 0.35, 0.55, 0.3, 0.45, 0.5, 0.4, 0.35, 0.8, 0.16, 0.2, 0.35, 0.35][mov - 1], TS = [0.2, 0.25, 0.2, 0.2, 0.15, 0.15, 0.25, 0.25, 0.1, 0.12, 0.3, 0.2, 0.2][mov - 1];',
            'var m = cl(kt("Morph %", time - sd - dj * k("Dot Stagger (s)")) / 100);',
            'var ma = mov == 9 ? m : cl(kt("Morph %", time - sd) / 100);',
            // the Sling variants shape their own speed, so they take the plain progress
            'var xv = cl((m - TS) / (1 - TS)), sz = sm(ma / SE), mv = mov >= 10 ? xv : sm(xv);',
            'var rp = Math.max(0, k("Spin Ramp (s)")), dt = Math.max(0, time - k("Spin Start (s)"));',
            // speed builds evenly over the ramp, so there is no jolt when the ring starts
            'var spin = k("Spin") + k("Auto Spin (deg/s)") * (dt < rp ? dt * dt / (2 * rp) : dt - rp / 2);',
            'var d = Math.max(0.5, k("Dot Size (px)"));',
            // shrink at a steady zoom, not a steady number of pixels
            'var w = sw * Math.pow(d / sw, sz), h = sh * Math.pow(d / sh, sz);',
            // the way back to a screen: each dot merges in turn, then the corners open out
            'var tq = cl(k("To Screen %") / 100), e1 = sm((0.4 * tq - mgd) / 0.25), e2 = cl(k("Screen Open %") / 100);'
        ].join("\n") + "\n";
    }

    var TAILS = {
        position: [
            'var c = r.transform.position.value, R = k("Ring Radius (px)"), D = Math.PI / 180;',
            'var A = Math.max(0, k("Move Amount %") / 100);',
            'var a0 = Math.atan2(sy - c[1], sx - c[0]) / D;',
            'var r0 = Math.sqrt((sx - c[0]) * (sx - c[0]) + (sy - c[1]) * (sy - c[1]));',
            'function pol(px, py, rr, an) { return [px + rr * Math.cos(an * D), py + rr * Math.sin(an * D)]; }',
            // every angle below is B, a fixed turn and spin all scaled by the move's
            // progress, never a wrapped angle, so nothing jumps as the ring turns
            'function near(q) { return ((q + 180) % 360 + 360) % 360 - 180; }',
            'function back(f) { var g = f - 1; return 1 + 2.70158 * g * g * g + 1.70158 * g * g; }',
            'var t1 = pol(c[0], c[1], R, B + spin), p;',
            'var dr = k("Auto Spin (deg/s)") < 0 ? -1 : 1;',
            // the Sling moves' turn: Laps, corrected by under half a turn so it still lands in its place
            'var L = Math.max(0, k("Laps")), lt = dr * 360 * L + near(B - a0 - dr * 360 * L);',
            'if (mov == 1) {',
            // a straight line with a turning offset on top: the offset is zero at both
            // ends, so it leaves the screen and lands in its place exactly, and it
            // turns the same way as the ring so the curl runs on into the rotation
            '  var rc = R * 0.5 * A * Math.sin(Math.PI * mv), cu = (a0 + dr * (90 + 360 * mv)) * D;',
            '  p = [lerp(sx, t1[0], mv) + rc * Math.cos(cu), lerp(sy, t1[1], mv) + rc * Math.sin(cu)];',
            '} else if (mov == 2) {',
            // onto the ring along a line from the centre, then round it the way the ring turns
            '  var ride = dr * (((dr * (B - a0)) % 360 + 360) % 360 + 360 * Math.max(0, Math.round(A - 1)));',
            '  p = pol(c[0], c[1], lerp(r0, R, sm(mv / 0.4)), a0 + (ride + spin) * mv * mv);',
            '} else if (mov == 4) {',
            '  var ph = dj * 360 / dc;',
            '  var mg = sm((mv - 0.3) / 0.7), rm = A * 0.28 * Math.min(sw, sh) * sm(mv / 0.3);',
            '  p = pol(lerp(sx, c[0], mg), lerp(sy, c[1], mg), lerp(rm, R, mg), ph + (near(B - ph) + spin + 360) * mv);',
            '} else if (mov == 5) {',
            '  if (mv < 0.5) { var fa = sm(mv / 0.5); p = [lerp(sx, c[0], fa), lerp(sy, c[1], fa)]; }',
            '  else { var fb = (mv - 0.5) / 0.5; p = pol(c[0], c[1], R * back(sm(fb)), B + spin - 120 * A * (1 - fb)); }',
            '} else if (mov == 6) {',
            '  p = pol(c[0], c[1], lerp(r0, R, mv + (back(mv) - mv) * A), a0 + (lt + spin) * mv);',
            '} else if (mov == 7) {',
            '  p = [lerp(sx, t1[0], mv), lerp(sy, t1[1], mv) - R * 0.9 * A * Math.sin(Math.PI * mv)];',
            '} else if (mov == 8) {',
            '  var ex = t1[0] - sx, ey = t1[1] - sy, el = Math.max(1, Math.sqrt(ex * ex + ey * ey));',
            '  var wob = R * 0.16 * A * Math.sin(4 * Math.PI * mv) * Math.sin(Math.PI * mv);',
            '  p = [lerp(sx, t1[0], mv) - ey / el * wob, lerp(sy, t1[1], mv) + ex / el * wob];',
            '} else if (mov == 10) {',
            // raised to 1.3 so it pulls away gently from where it shrank
            '  var gl = Math.pow(mv, 1.3);',
            '  p = pol(c[0], c[1], lerp(r0, R, gl) + R * 0.08 * A * Math.sin(Math.PI * gl), a0 + (lt + spin) * gl);',
            '} else if (mov == 11) {',
            // the pull back only starts once the screen is nearly a dot
            '  var wu = sm((m - 0.14) / (TS - 0.14)), rl = 1 - Math.pow(1 - Math.pow(mv, 1.6), 2);',
            '  p = pol(c[0], c[1], lerp(r0, R, rl) + R * 0.12 * A * wu * (1 - rl), a0 + (lt + spin) * rl - dr * 40 * A * wu * (1 - rl));',
            '} else if (mov == 12) {',
            // eases in to the lap, then a small swing either side of its place that dies away at the end
            '  var us = Math.pow(mv, 1.5), lp = 1 - Math.pow(1 - us, 3), sw2 = Math.sin(4 * Math.PI * us) * (1 - us) * (1 - us) * us;',
            '  p = pol(c[0], c[1], lerp(r0, R, lp) + R * 0.28 * A * sw2, a0 + (lt + spin) * lp + dr * 50 * A * sw2);',
            '} else if (mov == 13) {',
            '  var wd = sm(mv), wb = Math.sin(Math.PI * wd);',
            '  p = pol(c[0], c[1], lerp(r0, R, wd) + R * 0.16 * A * wb * wb, a0 + (lt + spin) * wd);',
            '} else {',
            '  var swl = cl(0.6 * A), pa = pol(c[0], c[1], lerp(r0, R, mv), a0 + (near(B - a0) + spin) * mv);',
            '  p = [lerp(lerp(sx, t1[0], mv), pa[0], swl), lerp(lerp(sy, t1[1], mv), pa[1], swl)];',
            '}',
            'if (tq > 0) {',
            '  var sc = k("Screen Centre"), mw = dr * k("Merge Swirl") * e1 * D, vx = p[0] - c[0], vy = p[1] - c[1];',
            '  p = [lerp(c[0], sc[0], e1) + (vx * Math.cos(mw) - vy * Math.sin(mw)) * (1 - e1),',
            '       lerp(c[1], sc[1], e1) + (vx * Math.sin(mw) + vy * Math.cos(mw)) * (1 - e1)];',
            '}',
            // added on, so the corners stay smooth if the opening is timed to overlap the merge
            'if (cr >= 0 && e2 > 0) {',
            '  p = [p[0] + [-1, -1, 1, 1][cr] * lerp(d, k("Screen Width (px)"), e2) / 2,',
            '       p[1] + [-1, 1, 1, -1][cr] * lerp(d, k("Screen Height (px)"), e2) / 2];',
            '}',
            'p;'
        ],
        rotation: [
            // nearest quarter turn: a square looks the same, so a big screen never spins round
            'var bm = ((B % 90) + 135) % 90 - 45;',
            'var tg = k("Dots Turn") ? bm + spin : 0;',
            'lerp(sa, tg, mv * mv);'
        ],
        size: [
            '[w, h];'
        ],
        roundness: [
            'var hm = Math.min(w, h) / 2;',
            'var re = cl(k("Dot Round %") / 100) * d / 2;',
            'var q = lerp(k("Screen Round (px)"), re, sz) + cl(k("Morph Round %") / 100) * hm * Math.sin(Math.PI * sz);',
            'Math.min(hm, q);'
        ],
        gradStart: [
            'var g = k("Gradient Angle") * Math.PI / 180;',
            'var L = (Math.abs(w * Math.cos(g)) + Math.abs(h * Math.sin(g))) / 2;',
            '[-L * Math.cos(g), -L * Math.sin(g)];'
        ],
        gradEnd: [
            'var g = k("Gradient Angle") * Math.PI / 180;',
            'var L = (Math.abs(w * Math.cos(g)) + Math.abs(h * Math.sin(g))) / 2;',
            '[L * Math.cos(g), L * Math.sin(g)];'
        ],
        tintBlack: [
            'var e = k("Gradient End"), o = k("Dot Color"), cf = sm((sz - 0.35) / 0.65);',
            '[lerp(e[0], o[0], cf), lerp(e[1], o[1], cf), lerp(e[2], o[2], cf), 1];'
        ],
        tintWhite: [
            'var e = k("Gradient Start"), o = k("Dot Color"), cf = sm((sz - 0.35) / 0.65);',
            '[lerp(e[0], o[0], cf), lerp(e[1], o[1], cf), lerp(e[2], o[2], cf), 1];'
        ],
        opacity: [
            // only the top dot fades in, or the stacked ones would add up to more than the overlay
            'var o = dj == 0 ? ov : ((ov >= 0.999 || ma > 0) ? 1 : 0);',
            // when merged only the four corner dots go on, and those fade as the screen finishes
            'var fd = (cr < 0 && e1 >= 1) ? 0 : 1;',
            'if (cr >= 0 && !k("Corner Dots Stay")) fd = 1 - sm((e2 - 0.667) / 0.333);',
            'o * fd * lerp(100, k("Dot Opacity %"), sz);'
        ]
    };

    function expr(m, b, rigName, part) { return head(m, b, rigName) + TAILS[part].join("\n"); }

    // which corner of the screen this dot opens to; only four dots get one, spread round the ring
    function cornerOf(m) {
        var c = Math.floor(m.turn * 4 / m.n);
        return (m.turn === 0 || Math.floor((m.turn - 1) * 4 / m.n) !== c) ? c : -1;
    }

    function rectHead(rigName) {
        return [
            RECTMARK + ": the screen the dots become. The controls are on the null.",
            'var r = ' + ref(rigName) + ';',
            'function k(nm) { return r.effect(nm)(1).value; }',
            'function lerp(a, b, f) { return a + (b - a) * f; }',
            'function cl(x) { return Math.max(0, Math.min(1, x)); }',
            'function sm(x) { x = cl(x); return x * x * (3 - 2 * x); }',
            'var e2 = cl(k("Screen Open %") / 100), d = Math.max(0.5, k("Dot Size (px)"));',
            'var w = lerp(d, k("Screen Width (px)"), e2), h = lerp(d, k("Screen Height (px)"), e2);'
        ].join("\n") + "\n";
    }

    var RECT_TAILS = {
        position: ['k("Screen Centre");'],
        size: ['[w, h];'],
        roundness: ['Math.min(Math.min(w, h) / 2, lerp(d * k("Dot Round %") / 200, k("Screen Corner (px)"), e2));'],
        gradStart: [
            'var g = k("Gradient Angle") * Math.PI / 180, L = (Math.abs(w * Math.cos(g)) + Math.abs(h * Math.sin(g))) / 2;',
            '[-L * Math.cos(g), -L * Math.sin(g)];'
        ],
        gradEnd: [
            'var g = k("Gradient Angle") * Math.PI / 180, L = (Math.abs(w * Math.cos(g)) + Math.abs(h * Math.sin(g))) / 2;',
            '[L * Math.cos(g), L * Math.sin(g)];'
        ],
        tintBlack: [
            'var e = k("Screen End"), o = k("Dot Color"), cf = sm((e2 - 0.1) / 0.5);',
            '[lerp(o[0], e[0], cf), lerp(o[1], e[1], cf), lerp(o[2], e[2], cf), 1];'
        ],
        tintWhite: [
            'var e = k("Screen Start"), o = k("Dot Color"), cf = sm((e2 - 0.1) / 0.5);',
            '[lerp(o[0], e[0], cf), lerp(o[1], e[1], cf), lerp(o[2], e[2], cf), 1];'
        ],
        opacity: ['e2 > 0 ? 100 : 0;']
    };

    function rectExpr(rigName, part) { return rectHead(rigName) + RECT_TAILS[part].join("\n"); }

    // ── reveal: the ad's two masks and the ray, all worked out in comp space ──
    function revealHead(mark, rigName) {
        return [
            mark + ". The controls are on the null.",
            'var r = ' + ref(rigName) + ';',
            'function k(nm) { return r.effect(nm)(1).value; }',
            'function lerp(a, b, f) { return a + (b - a) * f; }',
            'function cl(x) { return Math.max(0, Math.min(1, x)); }',
            'var sc = k("Screen Centre"), W = k("Screen Width (px)"), H = k("Screen Height (px)");',
            'var e2 = cl(k("Screen Open %") / 100), d = Math.max(0.5, k("Dot Size (px)"));',
            'var mode = Math.round(k("Reveal")), wp = cl(k("Wipe %") / 100), rw = k("Ray Width (px)");',
            'var sf = k("Ray Softness (px)"), a = k("Ray Angle") * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), L = W + H + rw + sf;',
            // far enough each way that the whole band is off the screen at both ends of the wipe
            'var S = (Math.abs(W * ux) + Math.abs(H * uy)) / 2 + rw / 2 + sf, front = -S + 2 * S * wp;',
            'function pp(s, t) { return thisLayer.fromComp([sc[0] + ux * s - uy * t, sc[1] + uy * s + ux * t]); }',
            'function box(w, h) { return createPath([thisLayer.fromComp([sc[0] - w / 2, sc[1] - h / 2]), thisLayer.fromComp([sc[0] + w / 2, sc[1] - h / 2]), thisLayer.fromComp([sc[0] + w / 2, sc[1] + h / 2]), thisLayer.fromComp([sc[0] - w / 2, sc[1] + h / 2])], [], [], true); }'
        ].join("\n") + "\n";
    }

    var REVEAL_TAILS = {
        adWindow: ['mode == 2 ? box(lerp(d, W, e2), lerp(d, H, e2)) : box(W, H);'],
        adSweep: [
            'var b = mode >= 3 ? front : L;',
            'createPath([pp(-L, -L), pp(b, -L), pp(b, L), pp(-L, L)], [], [], true);'
        ],
        adOpacity: [
            'var on = 0;',
            'if (mode == 2 && e2 > 0) on = 1;',
            'if (mode >= 3 && wp > 0) on = 1;',
            'on ? value : 0;'
        ],
        // a mask's feather is in the layer's own pixels, so undo the layer's scale
        adFeather: [
            'var fw = 0;',
            'if (mode == 3) fw = sf;',
            'if (mode == 4) fw = k("Reveal Feather (px)");',
            'var fq = fw / Math.max(0.01, Math.abs(thisLayer.transform.scale.value[0] / 100));',
            '[fq, fq];'
        ],
        rayPosition: ['[sc[0] + ux * front, sc[1] + uy * front];'],
        rayRotation: ['k("Ray Angle");'],
        // the reveal ray comes up quickly and stays bright, since it hides the ad's edge
        rayOpacity: [
            'var op = 0;',
            'if (mode == 3) op = k("Ray Strength %") * Math.sin(Math.PI * wp);',
            'if (mode == 4) op = k("Ray Strength %") * Math.sqrt(Math.sin(Math.PI * wp));',
            'op;'
        ],
        raySize: ['[rw, 4 * L];'],
        rayColor: ['k("Ray Color");'],
        rayBlur: ['sf;']
    };

    function revealExpr(mark, rigName, part) { return revealHead(mark, rigName) + REVEAL_TAILS[part].join("\n"); }

    // identical rays, evenly spaced along one loop across the screen, from the clock so they
    // need no keys. The loop clears the screen by the ray's own width, so the wrap never shows
    function loadExpr(rigName, i, part) {
        var q = [
            'var lw = k("Load Ray Width (px)"), lb = k("Load Ray Blur (px)");',
            'var Sl = (Math.abs(W * ux) + Math.abs(H * uy)) / 2 + lw / 2 + lb * 1.5;',
            'var q = ((time / Math.max(0.1, k("Load Speed (s)")) + ' + i + ' / ' + LOAD_RAY_COUNT + ') % 1 + 1) % 1, fr = -Sl + 2 * Sl * q;'
        ].join("\n") + "\n";
        var tails = {
            position: '[sc[0] + ux * fr, sc[1] + uy * fr];',
            opacity: 'mode == 4 ? k("Load Strength %") * cl(k("Load Rays %") / 100) : 0;',
            rotation: 'k("Ray Angle");',
            size: '[lw, 4 * L];',
            color: 'k("Ray Color");',
            blur: 'lb;'
        };
        return revealHead(LOADMARK + " " + (i + 1), rigName) + q + tails[part];
    }

    function screenExpr(si, count, rigName) {
        return [
            SCREENMARK + " " + (si + 1) + " of " + count + ". Hidden once its overlay is fully on.",
            'var r = ' + ref(rigName) + ';',
            'var si = ' + si + ', mc = ' + count + ', mid = (mc - 1) / 2, sq = si;',
            'var so = Math.round(r.effect("Screen Order")(1).value);',
            'if (so == 2) sq = mc - 1 - si;',
            'if (so == 3) sq = Math.abs(si - mid);',
            'if (so == 4) sq = mid - Math.abs(si - mid);',
            'r.effect("Overlay %")(1).valueAtTime(time - sq * r.effect("Overlay Stagger (s)")(1).value) >= 99.9 ? 0 : value;'
        ].join("\n");
    }

    function popHead(rigName, dotName, b) {
        return [
            POPMARK + " from " + dotName + ".",
            'var r = ' + ref(rigName) + ', dl = ' + ref(dotName) + ';',
            'var kp = effect("Pop %")(1), p = Math.max(0, Math.min(1, kp.value / 100));',
            // back into the dot as the merge starts; To Screen % at 0 changes nothing
            'var tb = Math.max(0, Math.min(1, r.effect("To Screen %")(1).value / 70));',
            'if (r.effect("Popped Go With Dots")(1).value) p = Math.min(p, 1 - tb * tb * (3 - 2 * tb));',
            // where the visible content sat when this was set up, and the layer's own anchor
            'var cc0 = [' + r2(b.x) + ', ' + r2(b.y) + '], ca0 = [' + r2(b.ax) + ', ' + r2(b.ay) + '];'
        ].join("\n") + "\n";
    }

    var POP_TAILS = {
        position: [
            'function here(q) { return hasParent ? parent.fromComp(q) : q; }',
            'function sp(tt) { var rp = Math.max(0, r.effect("Spin Ramp (s)")(1).value), dt = Math.max(0, tt - r.effect("Spin Start (s)")(1).value); return r.effect("Spin")(1).valueAtTime(tt) + r.effect("Auto Spin (deg/s)")(1).value * (dt < rp ? dt * dt / (2 * rp) : dt - rp / 2); }',
            'var oc = here(cc0), oa = here(ca0), ox = oc[0] - oa[0], oy = oc[1] - oa[1];',
            'var f = here(dl.transform.position.value);',
            'var vx = value[0], vy = value[1];',
            'if (effect("Follow Ring")(1).value) {',
            '  var t0 = kp.numKeys ? kp.key(1).time : inPoint;',
            '  var ra = (sp(time) - sp(t0)) * Math.PI / 180, cc = here(r.transform.position.value);',
            // orbit what shows, not the anchor: a precomp's anchor can sit on the ring's centre
            '  var dx = vx + ox - cc[0], dy = vy + oy - cc[1];',
            '  vx = cc[0] + dx * Math.cos(ra) - dy * Math.sin(ra) - ox;',
            '  vy = cc[1] + dx * Math.sin(ra) + dy * Math.cos(ra) - oy;',
            '}',
            // the layer scales round its anchor, so move it to keep the content travelling
            // straight from the dot to its place, however far the content is from the anchor
            'var s = p + 0.1 * Math.sin(Math.PI * p);',
            'var x = f[0] + (vx + ox - f[0]) * p - ox * s, y = f[1] + (vy + oy - f[1]) * p - oy * s;',
            'value.length > 2 ? [x, y, value[2]] : [x, y];'
        ],
        scale: [
            // a small swell that is gone by the time p reaches 1, so the size ends as placed
            'var s = p + 0.1 * Math.sin(Math.PI * p);',
            'var o = [];',
            'for (var i = 0; i < value.length; i++) o.push(value[i] * s);',
            'o;'
        ],
        opacity: [
            'value * Math.min(1, p / 0.2);'
        ]
    };

    function popExpr(rigName, dotName, part, b) { return popHead(rigName, dotName, b) + POP_TAILS[part].join("\n"); }

    // ── controls ──
    function controlList(d) {
        return [
            ["Overlay %", "s", 0],
            ["Morph %", "s", 0],
            ["Move", d.moveNames, d.move + 1],
            ["Move Amount %", "s", 100],
            ["Laps", "s", d.laps],
            ["Landing", LANDINGS, d.landing + 1],
            ["Screen Order", ORDERS, d.order + 1],
            ["Screen Stagger (s)", "s", d.screenStagger],
            ["Overlay Stagger (s)", "s", 0.12],
            ["Dot Stagger (s)", "s", d.dotStagger],
            ["Gradient Start", "k", hex("3B1585")],
            ["Gradient End", "k", hex("1A0839")],
            ["Gradient Angle", "a", 45],
            ["Dot Color", "k", hex("FFFFFF")],
            ["Ring Radius (px)", "s", d.radius],
            ["Dot Size (px)", "s", d.dotSize],
            ["Dot Round %", "s", d.dotRound],
            ["Dot Opacity %", "s", 100],
            ["Screen Round (px)", "s", 0],
            ["Morph Round %", "s", 100],
            ["Spin", "a", 0],
            ["Auto Spin (deg/s)", "s", d.spin],
            ["Spin Start (s)", "s", d.spinStart],
            ["Spin Ramp (s)", "s", d.spinRamp],
            ["Dots Turn", "c", 1]
        ].concat(screenControls(d.comp, 46));
    }

    function screenControls(comp, size) {
        return [
            ["To Screen %", "s", 0],
            ["Screen Open %", "s", 0],
            ["Screen Centre", "p", [comp.width / 2, comp.height / 2]],
            ["Screen Width (px)", "s", Math.round(comp.width * size / 100)],
            ["Screen Height (px)", "s", Math.round(comp.height * size / 100)],
            ["Screen Corner (px)", "s", 0],
            ["Screen Start", "k", hex("090119")],
            ["Screen End", "k", hex("32097B")],
            ["Merge Swirl", "a", 180],
            ["Corner Dots Stay", "c", 0],
            ["Popped Go With Dots", "c", 1]
        ];
    }

    var KINDS = { a: "ADBE Angle Control", c: "ADBE Checkbox Control",
                  s: "ADBE Slider Control", k: "ADBE Color Control", p: "ADBE Point Control" };

    // from the first dots leaving to the last ones landing
    function rampFor(o, screens, dots) {
        if (o.noRamp) return 0;
        return r2(o.morph + (screens - 1) * o.screenStagger + (Math.ceil(dots / screens) - 1) * o.dotStagger);
    }

    function moveNames() {
        var o = [];
        for (var i = 0; i < MOVES.length; i++) o.push(MOVES[i].name);
        return o;
    }

    function addControls(l, list) {
        for (var i = 0; i < list.length; i++) {
            var name = list[i][0], kind = list[i][1], val = list[i][2];
            var mn = (typeof kind === "string" && KINDS[kind]) ? KINDS[kind] : "ADBE Dropdown Control";
            try {
                var ef = l.property("ADBE Effect Parade").addProperty(mn);
                var prop = ef.property(1);
                if (mn === "ADBE Dropdown Control") {
                    // setting the menu items swaps in a new effect; fetch it again by position
                    var made = prop.setPropertyParameters(kind);
                    var parade = l.property("ADBE Effect Parade");
                    ef = parade.property(parade.numProperties);
                    prop = made || ef.property(1);
                }
                ef.name = name;
                prop.setValue(val);
            } catch (e) {
                throw new Error("while adding \"" + name + "\" (value " + val + "): " + e.toString());
            }
        }
        return l.property("ADBE Effect Parade");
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

    // ── which dot goes where ──
    // boxes: the screens; returns one entry per dot, sorted so each screen's
    // dots are together. Order 0 leaves first and is on top: within a screen,
    // the dot with the longest way round the ring, so followers never overtake it
    function assign(boxes, n, cx, cy, radius) {
        var m = boxes.length, far = [], i, j;
        for (i = 0; i < m; i++) {
            far.push({ s: i, d: Math.sqrt((boxes[i].x - cx) * (boxes[i].x - cx) + (boxes[i].y - cy) * (boxes[i].y - cy)) });
        }
        // furthest first: it gets the spare dots and the first pick of places
        far.sort(function (a, b) { return (b.d - a.d) || (a.s - b.s); });
        var base = Math.floor(n / m), spare = n % m, used = [], out = [];
        for (i = 0; i < n; i++) used.push(false);
        for (i = 0; i < m; i++) {
            var count = base + (i < spare ? 1 : 0), b = boxes[far[i].s], picks = [];
            var from = Math.atan2(b.y - cy, b.x - cx) * 180 / Math.PI;
            for (j = 0; j < count; j++) {
                var best = -1, bestD = Infinity;
                for (var k = 0; k < n; k++) {
                    if (used[k]) continue;
                    var ang = (-90 + k * 360 / n) * Math.PI / 180;
                    var dx = cx + radius * Math.cos(ang) - b.x, dy = cy + radius * Math.sin(ang) - b.y;
                    var dd = Math.sqrt(dx * dx + dy * dy);
                    if (dd < bestD - 0.001) { best = k; bestD = dd; }
                }
                used[best] = true;
                picks.push({ slot: best, ride: ((-90 + best * 360 / n - from) % 360 + 360) % 360 });
            }
            picks.sort(function (a, c) { return c.ride - a.ride; });
            for (j = 0; j < count; j++) {
                out.push({ screen: far[i].s, screens: m, order: j, count: count, slot: picks[j].slot, n: n });
            }
        }
        out.sort(function (a, c) { return (a.screen - c.screen) || (a.order - c.order); });
        // the Landing order: each screen's first dot, left to right, then each one's second...
        var turn = 0;
        for (j = 0; turn < n; j++) {
            for (i = 0; i < out.length; i++) if (out[i].order === j) out[i].turn = turn++;
        }
        return out;
    }

    // ── reading the comp ──
    // a layer's corners in comp space, read through a temporary expression on the rig
    function compBox(rig, l, t) {
        var ctl = rig.property("ADBE Effect Parade").addProperty("ADBE Point Control");
        var probe = ctl.property(1), pts = [];
        try {
            var corners = [[0, 0], [1, 0], [0, 1], [1, 1]];
            for (var c = 0; c < 4; c++) {
                probe.expression = "var l = thisComp.layer(" + l.index + ");\n" +
                    "var r = l.sourceRectAtTime(time, false);\n" +
                    "l.toComp([r.left + r.width * " + corners[c][0] + ", r.top + r.height * " + corners[c][1] + "]);";
                probe.expressionEnabled = true;
                var p = probe.valueAtTime(t, false);
                if (probe.expressionError) throw new Error(probe.expressionError);
                pts.push(p);
            }
        } finally {
            ctl.remove();
        }
        var ax = pts[1][0] - pts[0][0], ay = pts[1][1] - pts[0][1];
        var bx = pts[2][0] - pts[0][0], by = pts[2][1] - pts[0][1];
        return {
            x: (pts[0][0] + pts[3][0]) / 2, y: (pts[0][1] + pts[3][1]) / 2,
            w: Math.max(1, Math.sqrt(ax * ax + ay * ay)), h: Math.max(1, Math.sqrt(bx * bx + by * by)),
            a: Math.atan2(ay, ax) * 180 / Math.PI
        };
    }

    // anything that draws: text and shape layers may not count as AVLayer, so rule out the rest instead
    function shows(l) { return !(l instanceof CameraLayer) && !(l instanceof LightLayer); }

    // a point worked out by a temporary control on the layer itself, in that layer's comp
    function probeOn(host, exprs, t) {
        var wasLocked = host.locked, out = [];
        if (wasLocked) host.locked = false;
        var ctl = host.property("ADBE Effect Parade").addProperty("ADBE Point Control");
        try {
            var pr = ctl.property(1);
            for (var i = 0; i < exprs.length; i++) {
                pr.expression = exprs[i];
                pr.expressionEnabled = true;
                out.push(pr.valueAtTime(t, false));
                if (pr.expressionError) throw new Error(pr.expressionError);
            }
        } finally {
            ctl.remove();
            if (wasLocked) host.locked = true;
        }
        return out;
    }

    function grow(u, p) {
        if (!u) return [p[0], p[1], p[0], p[1]];
        return [Math.min(u[0], p[0]), Math.min(u[1], p[1]), Math.max(u[2], p[0]), Math.max(u[3], p[1])];
    }

    // what a layer actually shows, as [left, top, right, bottom] in its own coordinates.
    // A precomp's rectangle is its whole frame, so look at the layers inside it instead;
    // anything filling nearly the whole frame is a background and only counts if nothing else does
    function contentBox(l, t, depth) {
        var src = null;
        try { src = l.source; } catch (e) {}
        if (src instanceof CompItem && depth < 4) {
            var tt = (t - l.startTime) * 100 / (l.stretch || 100), found = null, bg = null;
            // what shows at this moment; failing that (the playhead just before they start), everything
            for (var pass = 0; pass < 2 && !found && !bg; pass++) {
                for (var i = 1; i <= src.numLayers; i++) {
                    var ch = src.layer(i);
                    if (!shows(ch) || !ch.enabled || ch.nullLayer || ch.guideLayer || ch.adjustmentLayer) continue;
                    if (pass === 0 && !ch.activeAtTime(tt)) continue;
                    var cb = contentBox(ch, tt, depth + 1), one = null;
                    var at = function (x, y) { return "thisLayer.toComp([" + x + ", " + y + "]);"; };
                    var pts = probeOn(ch, [at(cb[0], cb[1]), at(cb[2], cb[1]), at(cb[0], cb[3]), at(cb[2], cb[3])], tt);
                    for (var q = 0; q < 4; q++) one = grow(one, pts[q]);
                    if (one[2] - one[0] > src.width * 0.9 && one[3] - one[1] > src.height * 0.9) { bg = one; continue; }
                    for (q = 0; q < 2; q++) found = grow(grow(found, [one[0], one[1]]), [one[2], one[3]]);
                }
            }
            if (found) return found;
            if (bg) return bg;
        }
        var rc = probeOn(l, ["var r = thisLayer.sourceRectAtTime(time, false); [r.left, r.top];",
                             "var r = thisLayer.sourceRectAtTime(time, false); [r.left + r.width, r.top + r.height];"], t);
        return [rc[0][0], rc[0][1], rc[1][0], rc[1][1]];
    }

    // the middle of what a layer shows, and its anchor, in comp space
    function popBox(l, t) {
        var c = contentBox(l, t, 0);
        var pp = probeOn(l, ["thisLayer.toComp([" + ((c[0] + c[2]) / 2) + ", " + ((c[1] + c[3]) / 2) + "]);",
                             "thisLayer.toComp(thisLayer.anchorPoint);"], t);
        return { x: pp[0][0], y: pp[0][1], ax: pp[1][0], ay: pp[1][1] };
    }

    function isRig(l) { return !!l && l.comment === RIG; }
    function posExpr(l) { try { return tr(l).property("ADBE Position").expression; } catch (e) { return ""; } }
    function opaExpr(l) { try { return tr(l).property("ADBE Opacity").expression; } catch (e) { return ""; } }
    function isDot(l) { return posExpr(l).indexOf(DOTMARK) === 0; }
    function isScreen(l) { return opaExpr(l).indexOf(SCREENMARK) === 0; }
    function isPop(l) { return posExpr(l).indexOf(POPMARK) === 0; }
    function isRect(l) { return posExpr(l).indexOf(RECTMARK) === 0; }
    function isRay(l) { return posExpr(l).indexOf(RAYMARK) === 0; }
    function isAd(l) { return opaExpr(l).indexOf(REVEALMARK) === 0; }
    function isLoad(l) { return posExpr(l).indexOf(LOADMARK) === 0; }

    function layerNamed(comp, name) {
        for (var i = 1; i <= comp.numLayers; i++) if (comp.layer(i).name === name) return comp.layer(i);
        return null;
    }

    function rigNamed(comp, ex) {
        var f = ex.match(/thisComp\.layer\("([^"]+)"\)/);
        return f ? layerNamed(comp, f[1]) : null;
    }

    // from the selection, or the comp's only rig when the selection doesn't say
    function findRig(comp) {
        var sel = comp.selectedLayers, i;
        for (i = 0; i < sel.length; i++) {
            if (isRig(sel[i])) return sel[i];
            if (isDot(sel[i]) || isPop(sel[i]) || isRect(sel[i]) || isRay(sel[i]) || isLoad(sel[i])) return rigNamed(comp, posExpr(sel[i]));
            if (isAd(sel[i])) return rigNamed(comp, opaExpr(sel[i]));
            if (isScreen(sel[i])) return rigNamed(comp, opaExpr(sel[i]));
        }
        var only = null;
        for (i = 1; i <= comp.numLayers; i++) {
            if (!isRig(comp.layer(i))) continue;
            if (only) return null;
            only = comp.layer(i);
        }
        return only;
    }

    function parts(comp, rig) {
        var key = ref(rig.name), o = { dots: [], screens: [], pops: [], rects: [], rays: [], ads: [], loads: [] };
        for (var i = 1; i <= comp.numLayers; i++) {
            var l = comp.layer(i), pe = posExpr(l), oe = opaExpr(l);
            if (pe.indexOf(DOTMARK) === 0 && pe.indexOf(key) > 0) o.dots.push(l);
            else if (pe.indexOf(POPMARK) === 0 && pe.indexOf(key) > 0) o.pops.push(l);
            else if (pe.indexOf(RECTMARK) === 0 && pe.indexOf(key) > 0) o.rects.push(l);
            else if (pe.indexOf(RAYMARK) === 0 && pe.indexOf(key) > 0) o.rays.push(l);
            else if (pe.indexOf(LOADMARK) === 0 && pe.indexOf(key) > 0) o.loads.push(l);
            if (oe.indexOf(REVEALMARK) === 0 && oe.indexOf(key) > 0) o.ads.push(l);
            if (oe.indexOf(SCREENMARK) === 0 && oe.indexOf(key) > 0) o.screens.push(l);
        }
        return o;
    }

    function freeName(comp) {
        var name = "Dots", k = 1;
        while (layerNamed(comp, name)) { k++; name = "Dots " + k; }
        return name;
    }

    // ── dot layers ──
    function writeDot(l, m, b, rigName) {
        var g = l.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
        var rect = g.property("ADBE Vector Shape - Rect");
        rect.property("ADBE Vector Rect Size").expression = expr(m, b, rigName, "size");
        rect.property("ADBE Vector Rect Roundness").expression = expr(m, b, rigName, "roundness");
        var fill = g.property("ADBE Vector Graphic - G-Fill");
        fill.property("ADBE Vector Grad Start Pt").expression = expr(m, b, rigName, "gradStart");
        fill.property("ADBE Vector Grad End Pt").expression = expr(m, b, rigName, "gradEnd");
        var tint = l.property("ADBE Effect Parade").property(TINT);
        tint.property(1).expression = expr(m, b, rigName, "tintBlack");
        tint.property(2).expression = expr(m, b, rigName, "tintWhite");
        var t = tr(l);
        t.property("ADBE Position").expression = expr(m, b, rigName, "position");
        t.property("ADBE Rotate Z").expression = expr(m, b, rigName, "rotation");
        t.property("ADBE Opacity").expression = expr(m, b, rigName, "opacity");
    }

    function makeDot(comp, m, b, rigName, under, start) {
        var l = comp.layers.addShape();
        l.name = rigName + " dot " + (m.turn + 1);
        l.moveBefore(under);
        l.inPoint = start;
        l.outPoint = comp.duration;
        var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
        v.addProperty("ADBE Vector Shape - Rect");
        v.addProperty("ADBE Vector Graphic - G-Fill");
        var tint = l.property("ADBE Effect Parade").addProperty("ADBE Tint");
        tint.name = TINT;
        writeDot(l, m, b, rigName);
        return l;
    }

    // ── build ──
    function build(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var sel = comp.selectedLayers, screens = [], skipped = 0, i;
        for (i = 0; i < sel.length; i++) {
            var l = sel[i];
            if (isRig(l) || isDot(l) || isScreen(l) || isRect(l) || isRay(l) || isAd(l) || isLoad(l)) return "\"" + l.name + "\" is already part of a Dots rig. Remove that one first.";
            if (!shows(l) || l.locked || !l.hasVideo) { skipped++; continue; }
            if (opaExpr(l)) return "\"" + l.name + "\" already has an expression on Opacity. Clear it first, Dots needs it to hide the screen.";
            screens.push(l);
        }
        if (!screens.length) return "Select the screen layers.";
        if (o.count < screens.length) return "Need at least one dot per screen: " + screens.length + " screens, " + o.count + " dots.";

        o.screenStagger = o.screensF * comp.frameDuration;
        o.dotStagger = o.dotsF * comp.frameDuration;
        var t = comp.time, start = Infinity, top = screens[0];
        for (i = 0; i < screens.length; i++) {
            start = Math.min(start, screens[i].inPoint);
            if (screens[i].index < top.index) top = screens[i];
        }

        app.beginUndoGroup("Dots: build");
        try {
            var rigName = freeName(comp);
            var nul = comp.layers.addNull(comp.duration - start);
            nul.startTime = start;
            nul.name = rigName;
            nul.comment = RIG;
            nul.moveBefore(top);
            var cx = comp.width / 2, cy = comp.height / 2;
            tr(nul).property("ADBE Position").setValue([cx, cy]);

            // left to right, so the stagger runs across the row
            var list = [];
            for (i = 0; i < screens.length; i++) list.push({ layer: screens[i], box: compBox(nul, screens[i], t) });
            list.sort(function (a, b) { return (a.box.x - b.box.x) || (a.box.y - b.box.y); });
            var boxes = [];
            for (i = 0; i < list.length; i++) boxes.push(list[i].box);

            var radius = Math.round(comp.height * o.ring / 100);
            var morphAt = t + o.overlay + o.hold;
            addControls(nul, controlList({
                screenStagger: o.screenStagger, dotStagger: o.dotStagger, radius: radius,
                dotSize: o.dotSize, dotRound: o.dotRound, spin: o.spin, spinStart: r2(morphAt),
                spinRamp: rampFor(o, screens.length, o.count),
                moveNames: moveNames(), move: o.move, order: o.order, landing: o.landing, laps: o.laps, comp: comp
            }));

            var plan = assign(boxes, o.count, cx, cy, radius);
            var dots = [];
            for (i = 0; i < plan.length; i++) {
                dots.push(makeDot(comp, plan[i], boxes[plan[i].screen], rigName, top, start));
                if (o.mblur) dots[i].motionBlur = true;
            }
            if (o.mblur) comp.motionBlur = true;
            for (i = 0; i < list.length; i++) {
                tr(list[i].layer).property("ADBE Opacity").expression = screenExpr(i, list.length, rigName);
            }

            var E = EASES[o.ease], fxp = nul.property("ADBE Effect Parade");
            ease(fxp.property("Overlay %").property(1), [[t, 0], [t + o.overlay, 100]], E);
            ease(fxp.property("Morph %").property(1), [[morphAt, 0], [morphAt + o.morph, 100]], E);

            for (i = 0; i < sel.length; i++) sel[i].selected = false;
            nul.selected = true;
            return list.length + " screen" + (list.length === 1 ? "" : "s") + " into " + o.count +
                   " dots with " + MOVES[o.move].name + ". Overlay from the playhead, morph at " + r2(morphAt) + "s. Every setting is on the \"" +
                   rigName + "\" null." +
                   (skipped ? " Skipped " + skipped + " (locked, audio or not a picture layer)." : "");
        } finally {
            app.endUndoGroup();
        }
    }

    // change the move on a rig that is already built; the overlay stays as it is
    function applyMove(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the Dots null, one of its dots or one of its screens.";
        var fx = rig.property("ADBE Effect Parade");
        if (!fx.property("Move")) return "That rig was built before moves existed. Press Remove, then Build.";
        if (!fx.property("Landing")) return "That rig is too old to update. Press Remove, then Build.";
        var built = parts(comp, rig);
        if (!built.dots.length) return "That rig has no dots.";
        var newest = posExpr(built.dots[0]), upgraded = false;
        o.screenStagger = o.screensF * comp.frameDuration;
        o.dotStagger = o.dotsF * comp.frameDuration;
        app.beginUndoGroup("Dots: apply move");
        try {
            // bring a rig from an earlier version of this tab up to date, keeping its settings and keys
            if (newest.indexOf("mov == 13") < 0) {
                var wasMove = Math.round(fx.property("Move").property(1).value);
                fx.property("Move").remove();
                addControls(rig, [["Move", moveNames(), wasMove]]);
                upgraded = true;
            }
            fx = rig.property("ADBE Effect Parade");
            if (!fx.property("Laps")) {
                addControls(rig, [["Laps", "s", o.laps]]);
                upgraded = true;
            }
            if (upgraded || newest.indexOf("lt = dr") < 0) {
                // where the screens sit when the overlay starts, wherever the playhead is
                var ko = rig.property("ADBE Effect Parade").property("Overlay %").property(1);
                rewriteDots(comp, rig, built, ko.numKeys ? ko.keyTime(1) : comp.time);
                upgraded = true;
            }
            fx = rig.property("ADBE Effect Parade");
            fx.property("Laps").property(1).setValue(o.laps);
            fx = rig.property("ADBE Effect Parade");
            var sameMove = Math.round(fx.property("Move").property(1).value) === o.move + 1;
            fx.property("Move").property(1).setValue(o.move + 1);
            fx = rig.property("ADBE Effect Parade");
            fx.property("Screen Order").property(1).setValue(o.order + 1);
            fx = rig.property("ADBE Effect Parade");
            fx.property("Landing").property(1).setValue(o.landing + 1);
            fx = rig.property("ADBE Effect Parade");
            fx.property("Screen Stagger (s)").property(1).setValue(o.screenStagger);
            fx.property("Dot Stagger (s)").property(1).setValue(o.dotStagger);
            // the same move keeps its Morph keys, so hand retiming and graph edits survive
            if (!sameMove) {
                var km = fx.property("Morph %").property(1);
                var at = km.numKeys ? km.keyTime(1) : comp.time;
                while (km.numKeys) km.removeKey(1);
                ease(km, [[at, 0], [at + o.morph, 100]], EASES[o.ease]);
                var p = parts(comp, rig);
                fx = rig.property("ADBE Effect Parade");
                fx.property("Spin Start (s)").property(1).setValue(r2(at));
                fx.property("Spin Ramp (s)").property(1).setValue(rampFor(o, p.screens.length, p.dots.length));
            }
        } finally {
            app.endUndoGroup();
        }
        return MOVES[o.move].name + " applied." + (upgraded ? " Rig updated: Move and Laps are now at the bottom of the null." : "");
    }

    // re-read where the screens sit now and rewrite every dot's expressions from that
    // controls a rig from an earlier version may lack
    function ensureScreenControls(comp, rig) {
        if (!rig.property("ADBE Effect Parade").property("To Screen %")) addControls(rig, screenControls(comp, 46));
        if (!rig.property("ADBE Effect Parade").property("Popped Go With Dots")) addControls(rig, [["Popped Go With Dots", "c", 1]]);
        if (!rig.property("ADBE Effect Parade").property("Screen Open %")) addControls(rig, [["Screen Open %", "s", 0]]);
    }

    function rewriteDots(comp, rig, p, t) {
        var i;
        ensureScreenControls(comp, rig);
        var boxes = [];
        for (i = 0; i < p.screens.length; i++) {
            var sm = opaExpr(p.screens[i]).match(/screen (\d+) of/);
            if (sm) boxes[parseInt(sm[1], 10) - 1] = compBox(rig, p.screens[i], t);
        }
        var done = 0;
        for (i = 0; i < p.dots.length; i++) {
            var dm = posExpr(p.dots[i]).match(/ of (\d+), screen (\d+) of (\d+), order (\d+) of (\d+), slot (\d+), turn (\d+)/);
            if (!dm) continue;
            var meta = { n: parseInt(dm[1], 10), screen: parseInt(dm[2], 10) - 1, screens: parseInt(dm[3], 10),
                         order: parseInt(dm[4], 10), count: parseInt(dm[5], 10), slot: parseInt(dm[6], 10), turn: parseInt(dm[7], 10) };
            if (!boxes[meta.screen]) continue;
            writeDot(p.dots[i], meta, boxes[meta.screen], rig.name);
            done++;
        }
        return done;
    }

    function updateLayout() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the Dots null, one of its dots or one of its screens.";
        if (!rig.property("ADBE Effect Parade").property("Move")) return "That rig was built before moves existed. Press Remove, then Build.";
        var p = parts(comp, rig);
        if (!p.dots.length) return "That rig has no dots.";
        var done;
        app.beginUndoGroup("Dots: update layout");
        try {
            done = rewriteDots(comp, rig, p, comp.time);
        } finally {
            app.endUndoGroup();
        }
        return "Layout updated: " + done + " dots re-read from where the screens sit now.";
    }

    // ── dots to screen ──
    function writeRect(l, rigName) {
        var g = l.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
        var rect = g.property("ADBE Vector Shape - Rect");
        rect.property("ADBE Vector Rect Size").expression = rectExpr(rigName, "size");
        rect.property("ADBE Vector Rect Roundness").expression = rectExpr(rigName, "roundness");
        var fill = g.property("ADBE Vector Graphic - G-Fill");
        fill.property("ADBE Vector Grad Start Pt").expression = rectExpr(rigName, "gradStart");
        fill.property("ADBE Vector Grad End Pt").expression = rectExpr(rigName, "gradEnd");
        var tint = l.property("ADBE Effect Parade").property(TINT);
        tint.property(1).expression = rectExpr(rigName, "tintBlack");
        tint.property(2).expression = rectExpr(rigName, "tintWhite");
        tr(l).property("ADBE Position").expression = rectExpr(rigName, "position");
        tr(l).property("ADBE Opacity").expression = rectExpr(rigName, "opacity");
    }

    // popped layers keep their dot, where they sit, their keys and Follow Ring: only the expressions change
    function rewritePops(rig, p) {
        var done = 0;
        for (var i = 0; i < p.pops.length; i++) {
            var l = p.pops[i], ex = posExpr(l), g = tr(l);
            var dm = ex.match(/dl = thisComp\.layer\("([^"]+)"\)/);
            if (!dm) continue;
            var cm = ex.match(/cc0 = \[([-\d.]+), ([-\d.]+)\], ca0 = \[([-\d.]+), ([-\d.]+)\]/);
            var kp = l.property("ADBE Effect Parade").property("Pop %").property(1);
            var b = cm ? { x: parseFloat(cm[1]), y: parseFloat(cm[2]), ax: parseFloat(cm[3]), ay: parseFloat(cm[4]) }
                       : popBox(l, kp.numKeys ? kp.keyTime(1) : l.inPoint);
            g.property("ADBE Position").expression = popExpr(rig.name, dm[1], "position", b);
            g.property("ADBE Scale").expression = popExpr(rig.name, dm[1], "scale", b);
            g.property("ADBE Opacity").expression = popExpr(rig.name, dm[1], "opacity", b);
            done++;
        }
        return done;
    }

    function toScreen(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the Dots null (this comp has none, or more than one).";
        var fx = rig.property("ADBE Effect Parade");
        if (!fx.property("Landing")) return "That rig is too old to update. Press Remove, then Build.";
        var p = parts(comp, rig), t = comp.time;
        if (!p.dots.length) return "That rig has no dots.";
        app.beginUndoGroup("Dots: dots to screen");
        try {
            var hadOpen = !!fx.property("Screen Open %");
            var wasKeys = (!hadOpen && fx.property("To Screen %")) ? fx.property("To Screen %").property(1) : null;
            var oldAt = (wasKeys && wasKeys.numKeys > 1) ? wasKeys.keyTime(1) : -1;
            var oldLen = oldAt >= 0 ? wasKeys.keyTime(2) - oldAt : 0;
            if (posExpr(p.dots[0]).indexOf('k("Screen Open %")') < 0) {
                if (!fx.property("Laps")) addControls(rig, [["Laps", "s", 1]]);
                var ko = rig.property("ADBE Effect Parade").property("Overlay %").property(1);
                rewriteDots(comp, rig, p, ko.numKeys ? ko.keyTime(1) : t);
            }
            ensureScreenControls(comp, rig);
            var l = p.rects.length ? p.rects[0] : null, first = !l;
            function setKeys(name, list, E) {
                var kk = rig.property("ADBE Effect Parade").property(name).property(1);
                while (kk.numKeys) kk.removeKey(1);
                ease(kk, list, E);
            }
            // a rig that had one pair of keys for both parts: split them where the opening began
            if (!first && oldAt >= 0) {
                setKeys("To Screen %", [[oldAt, 0], [oldAt + 0.4 * oldLen, 100]], EASES[4]);
                setKeys("Screen Open %", [[oldAt + 0.4 * oldLen, 0], [oldAt + oldLen, 100]], EASES[3]);
            }
            // once it is built the keys and size are yours: retime on the timeline, resize on the null
            if (first) {
                fx = rig.property("ADBE Effect Parade");
                fx.property("Screen Width (px)").property(1).setValue(Math.round(comp.width * o.size / 100));
                fx = rig.property("ADBE Effect Parade");
                fx.property("Screen Height (px)").property(1).setValue(Math.round(comp.height * o.size / 100));
                setKeys("To Screen %", [[t, 0], [t + o.merge, 100]], EASES[4]);
                setKeys("Screen Open %", [[t + o.merge, 0], [t + o.merge + o.open, 100]], EASES[3]);
            }
            if (!l) {
                l = comp.layers.addShape();
                l.name = rig.name + " screen";
                l.moveAfter(p.dots[p.dots.length - 1]);
                var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
                v.addProperty("ADBE Vector Shape - Rect");
                v.addProperty("ADBE Vector Graphic - G-Fill");
                l.property("ADBE Effect Parade").addProperty("ADBE Tint").name = TINT;
            }
            if (first) {
                l.inPoint = Math.min(t, l.inPoint);
                l.outPoint = comp.duration;
            }
            writeRect(l, rig.name);
            var going = rewritePops(rig, p);
        } finally {
            app.endUndoGroup();
        }
        var tail = going ? " " + going + " popped layer" + (going === 1 ? "" : "s") + " now go back with the dots." : "";
        if (!first) return (oldAt >= 0 ? "Split into two moves, same timing: To Screen % merges, Screen Open % opens the screen." : "Keys and size kept.") + tail;
        return "Dots to screen from the playhead: merge " + r2(o.merge) + "s, open " + r2(o.open) + "s. Retime To Screen % and Screen Open % on the null." + tail;
    }

    // ── reveal ad ──
    // one narrow band, blurred, in Screen so it can't burn colours; the screen is its matte,
    // because a matte clips after the blur where a mask would clip before it
    function makeRay(comp, rigName, under, matte) {
        var l = comp.layers.addShape();
        l.name = rigName + " ray";
        l.moveAfter(under);
        l.blendingMode = BlendingMode.SCREEN;
        var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
        v.addProperty("ADBE Vector Shape - Rect");
        v.addProperty("ADBE Vector Graphic - Fill");
        var g = l.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
        g.property("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").expression = revealExpr(RAYMARK, rigName, "raySize");
        g.property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").expression = revealExpr(RAYMARK, rigName, "rayColor");
        l.property("ADBE Effect Parade").addProperty("ADBE Gaussian Blur 2");
        l.property("ADBE Effect Parade").property(1).property(1).expression = revealExpr(RAYMARK, rigName, "rayBlur");
        var t = tr(l);
        t.property("ADBE Position").expression = revealExpr(RAYMARK, rigName, "rayPosition");
        t.property("ADBE Rotate Z").expression = revealExpr(RAYMARK, rigName, "rayRotation");
        t.property("ADBE Opacity").expression = revealExpr(RAYMARK, rigName, "rayOpacity");
        l.setTrackMatte(matte, TrackMatteType.ALPHA);
        // After Effects hides a layer when it becomes a matte, but this one is the screen itself
        matte.enabled = true;
        return l;
    }

    function makeLoadRay(comp, rigName, i, under, matte) {
        var l = comp.layers.addShape();
        l.name = rigName + " load ray " + (i + 1);
        l.moveAfter(under);
        l.blendingMode = BlendingMode.SCREEN;
        var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
        v.addProperty("ADBE Vector Shape - Rect");
        v.addProperty("ADBE Vector Graphic - Fill");
        var g = l.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
        g.property("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").expression = loadExpr(rigName, i, "size");
        g.property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").expression = loadExpr(rigName, i, "color");
        l.property("ADBE Effect Parade").addProperty("ADBE Gaussian Blur 2");
        l.property("ADBE Effect Parade").property(1).property(1).expression = loadExpr(rigName, i, "blur");
        var t = tr(l);
        t.property("ADBE Position").expression = loadExpr(rigName, i, "position");
        t.property("ADBE Rotate Z").expression = loadExpr(rigName, i, "rotation");
        t.property("ADBE Opacity").expression = loadExpr(rigName, i, "opacity");
        l.setTrackMatte(matte, TrackMatteType.ALPHA);
        matte.enabled = true;
        return l;
    }

    function revealAd(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the ad and the Dots null (this comp has none, or more than one).";
        var fx = rig.property("ADBE Effect Parade");
        if (!fx.property("Screen Open %")) return "Press Dots to screen first, so there is a screen for the ad.";
        var p = parts(comp, rig), sel = comp.selectedLayers, ad = null, i;
        if (!p.dots.length) return "That rig has no dots.";
        for (i = 0; i < sel.length; i++) {
            var c = sel[i];
            if (isRig(c) || isDot(c) || isScreen(c) || isRect(c) || isRay(c) || isLoad(c) || isPop(c)) continue;
            ad = ad || c;
        }
        if (p.ads.length && ad && ad.index !== p.ads[0].index) return "\"" + p.ads[0].name + "\" is already the ad. Clear that first, or use Reveal on the null to hide it.";
        var fresh = !p.ads.length;
        if (fresh && !ad) return "Select the ad, placed where it should end up.";
        if (fresh && !shows(ad)) return "That layer can't be revealed. Select the ad.";
        if (fresh && (ad.locked || opaExpr(ad))) return "\"" + ad.name + "\" is locked or already has an expression on Opacity. Clear that first.";
        ad = fresh ? ad : p.ads[0];
        if (!p.rects.length) return "Press Dots to screen first, so there is a screen for the ad.";
        var lowest = p.dots[p.dots.length - 1];
        // a rig with the first, harder ray: this replaces that ray once, with the softer one
        var softer = !!fx.property("Reveal") && !fx.property("Ray Softness (px)");
        var rayWidth = Math.round(comp.width * 0.1), rayStrength = 45, rayColor = hex("F4EEFF"), raySoft = 110;
        var loading = o.style === 3;
        if (loading) { rayWidth = 60; rayStrength = 75; raySoft = 40; }
        // a rig from before Loading rays: its Reveal menu is short, and it lacks these controls
        var addLoad = !!fx.property("Reveal") && !fx.property("Load Rays %");
        var openEnd = rig.property("ADBE Effect Parade").property("Screen Open %").property(1);
        openEnd = openEnd.numKeys ? openEnd.keyTime(openEnd.numKeys) : comp.time;
        app.beginUndoGroup("Dots: reveal ad");
        try {
            if (!fx.property("Reveal")) {
                addControls(rig, [["Reveal", REVEALS, o.style + 1], ["Wipe %", "s", 0], ["Ray Angle", "a", 12],
                    ["Ray Width (px)", "s", rayWidth], ["Ray Color", "k", rayColor], ["Ray Strength %", "s", rayStrength],
                    ["Ray Softness (px)", "s", raySoft]]);
            }
            if (addLoad) {
                rig.property("ADBE Effect Parade").property("Reveal").remove();
                addControls(rig, [["Reveal", REVEALS, o.style + 1]]);
            }
            if (!rig.property("ADBE Effect Parade").property("Load Rays %")) {
                addControls(rig, [["Load Rays %", "s", 0], ["Load Speed (s)", "s", 2.4], ["Load Strength %", "s", 25], ["Reveal Feather (px)", "s", 8]]);
            }
            var evenRays = !rig.property("ADBE Effect Parade").property("Load Ray Width (px)");
            if (evenRays) addControls(rig, [["Load Ray Width (px)", "s", 26], ["Load Ray Blur (px)", "s", 10]]);
            if (softer) {
                addControls(rig, [["Ray Softness (px)", "s", raySoft]]);
                var sets = [["Ray Angle", 12], ["Ray Width (px)", rayWidth], ["Ray Color", rayColor], ["Ray Strength %", rayStrength]];
                for (i = 0; i < sets.length; i++) rig.property("ADBE Effect Parade").property(sets[i][0]).property(1).setValue(sets[i][1]);
                var kold = rig.property("ADBE Effect Parade").property("Wipe %").property(1);
                var wasAt = kold.numKeys ? kold.keyTime(1) : comp.time;
                while (kold.numKeys) kold.removeKey(1);
                ease(kold, [[wasAt, 0], [wasAt + o.wipe, 100]], WIPE_EASE);
                for (i = 0; i < p.rays.length; i++) p.rays[i].remove();
            }
            fx = rig.property("ADBE Effect Parade");
            fx.property("Reveal").property(1).setValue(o.style + 1);
            fx = rig.property("ADBE Effect Parade");
            var kw = fx.property("Wipe %").property(1);
            // the reveal and the loading rays get their timing once, here; after that the keys are yours
            if (!kw.numKeys || (addLoad && loading)) {
                while (kw.numKeys) kw.removeKey(1);
                var at = openEnd + (loading ? o.load : 0.1);
                ease(kw, [[at, 0], [at + o.wipe, 100]], WIPE_EASE);
                if (loading) {
                    fx = rig.property("ADBE Effect Parade");
                    var kl = fx.property("Load Rays %").property(1);
                    while (kl.numKeys) kl.removeKey(1);
                    ease(kl, [[openEnd - 0.3, 0], [openEnd + 0.3, 100], [at, 100], [at + 0.4, 0]], EASES[3]);
                    if (addLoad) {
                        var looks = [["Ray Width (px)", rayWidth], ["Ray Strength %", rayStrength], ["Ray Softness (px)", raySoft]];
                        for (i = 0; i < looks.length; i++) rig.property("ADBE Effect Parade").property(looks[i][0]).property(1).setValue(looks[i][1]);
                    }
                }
            }
            if (fresh) {
                // the screen takes the ad's exact size and place, so one ends exactly on the other
                var cb = contentBox(ad, comp.time, 0);
                var at2 = function (x, y) { return "thisLayer.toComp([" + x + ", " + y + "]);"; };
                var pts = probeOn(ad, [at2(cb[0], cb[1]), at2(cb[2], cb[3])], comp.time);
                fx = rig.property("ADBE Effect Parade");
                fx.property("Screen Centre").property(1).setValue([(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2]);
                fx = rig.property("ADBE Effect Parade");
                fx.property("Screen Width (px)").property(1).setValue(Math.abs(pts[1][0] - pts[0][0]));
                fx = rig.property("ADBE Effect Parade");
                fx.property("Screen Height (px)").property(1).setValue(Math.abs(pts[1][1] - pts[0][1]));
                var mp = ad.property("ADBE Mask Parade");
                var mw = mp.addProperty("ADBE Mask Atom");
                mw.name = WINDOW_MASK;
                mw.maskMode = mp.numProperties > 1 ? MaskMode.INTERSECT : MaskMode.ADD;
                mw.property("ADBE Mask Shape").expression = revealExpr(REVEALMARK, rig.name, "adWindow");
                var ms = ad.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
                ms.name = SWEEP_MASK;
                ms.maskMode = MaskMode.INTERSECT;
                ms.property("ADBE Mask Shape").expression = revealExpr(REVEALMARK, rig.name, "adSweep");
                tr(ad).property("ADBE Opacity").expression = revealExpr(REVEALMARK, rig.name, "adOpacity");
                ad.moveAfter(lowest);
            }
            if (fresh || softer || addLoad) {
                var mpa = ad.property("ADBE Mask Parade");
                mpa.property(WINDOW_MASK).property("ADBE Mask Shape").expression = revealExpr(REVEALMARK, rig.name, "adWindow");
                mpa = ad.property("ADBE Mask Parade");
                mpa.property(SWEEP_MASK).property("ADBE Mask Shape").expression = revealExpr(REVEALMARK, rig.name, "adSweep");
                mpa = ad.property("ADBE Mask Parade");
                mpa.property(SWEEP_MASK).property("ADBE Mask Feather").expression = revealExpr(REVEALMARK, rig.name, "adFeather");
                tr(ad).property("ADBE Opacity").expression = revealExpr(REVEALMARK, rig.name, "adOpacity");
                for (i = 0; i < p.rays.length && addLoad && !softer; i++) p.rays[i].remove();
                for (i = 0; i < p.loads.length; i++) p.loads[i].remove();
                makeRay(comp, rig.name, lowest, p.rects[0]);
                // above the screen and under the ad, so the ad covers them as it arrives
                for (i = LOAD_RAY_COUNT - 1; i >= 0; i--) makeLoadRay(comp, rig.name, i, ad, p.rects[0]);
            } else if (evenRays) {
                // only the loading rays change: your keys, colour and other settings stay
                for (i = 0; i < p.loads.length; i++) p.loads[i].remove();
                for (i = LOAD_RAY_COUNT - 1; i >= 0; i--) makeLoadRay(comp, rig.name, i, ad, p.rects[0]);
            }
        } finally {
            app.endUndoGroup();
        }
        if (evenRays && !fresh && !addLoad && !softer) return "Loading rays are now identical and evenly spaced. Your keys and other settings are kept; Load Ray Width and Load Ray Blur are at the bottom of the null.";
        if (addLoad && loading) return "Loading rays added, using your Ray Angle. They run " + r2(o.load) + "s, then the reveal takes " + r2(o.wipe) + "s. Load Rays % and Wipe % hold the keys.";
        if (softer) return "Softer ray: narrow, blurred and in Screen, with a feathered reveal. Wipe % now runs " + r2(o.wipe) + "s from the same start.";
        return (fresh ? "\"" + ad.name + "\" is the ad, and the screen now matches it. " : "") + REVEALS[o.style] + ". Switch with Reveal on the null; Wipe % holds the wipe's keys.";
    }

    // ── pop from dots ──
    function popOut(o) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the layers plus the Dots null (this comp has none, or more than one).";
        var p = parts(comp, rig);
        if (!p.dots.length) return "That rig has no dots.";
        var sel = comp.selectedLayers, todo = [], skipped = 0, forced = null, i, j;
        var props = ["ADBE Position", "ADBE Scale", "ADBE Opacity"];
        for (i = 0; i < sel.length; i++) {
            var l = sel[i];
            if (isDot(l)) { forced = forced || l; continue; }
            if (isRig(l) || isScreen(l) || isRect(l) || isRay(l) || isAd(l) || isLoad(l)) continue;
            var busy = l.locked || !shows(l);
            for (j = 0; !busy && j < props.length; j++) {
                var ex = tr(l).property(props[j]).expression;
                if (ex && ex.indexOf(POPMARK) !== 0) busy = true;
            }
            if (busy) { skipped++; continue; }
            todo.push(l);
        }
        if (!todo.length) return "Select the layers that should pop out" + (skipped ? " (" + skipped + " skipped: locked or already has expressions)." : ".");
        todo.sort(function (a, b) { return a.index - b.index; });

        var t = comp.time, names = [];
        app.beginUndoGroup("Dots: pop from dots");
        try {
            ensureScreenControls(comp, rig);
            for (i = 0; i < todo.length; i++) {
                var c = todo[i], g = tr(c), pos = g.property("ADBE Position");
                var b = popBox(c, t), nearest = forced || p.dots[0], nd = Infinity;
                for (j = 0; !forced && j < p.dots.length; j++) {
                    var q = tr(p.dots[j]).property("ADBE Position").valueAtTime(t, false);
                    var dd = Math.sqrt((q[0] - b.x) * (q[0] - b.x) + (q[1] - b.y) * (q[1] - b.y));
                    if (dd < nd) { nd = dd; nearest = p.dots[j]; }
                }
                if (pos.dimensionsSeparated) pos.dimensionsSeparated = false;
                var parade = c.property("ADBE Effect Parade");
                if (!parade.property("Pop %")) addControls(c, [["Pop %", "s", 0], ["Follow Ring", "c", 0]]);
                parade = c.property("ADBE Effect Parade");
                parade.property("Follow Ring").property(1).setValue(o.follow ? 1 : 0);
                var kp = parade.property("Pop %").property(1), at = t + i * o.popStagger;
                while (kp.numKeys) kp.removeKey(1);
                ease(kp, [[at, 0], [at + o.pop, 100]], POP_EASE);
                g = tr(c);
                g.property("ADBE Position").expression = popExpr(rig.name, nearest.name, "position", b);
                g.property("ADBE Scale").expression = popExpr(rig.name, nearest.name, "scale", b);
                g.property("ADBE Opacity").expression = popExpr(rig.name, nearest.name, "opacity", b);
                var away = Math.sqrt((b.x - b.ax) * (b.x - b.ax) + (b.y - b.ay) * (b.y - b.ay));
                var isComp = false;
                try { isComp = c.source instanceof CompItem; } catch (e) {}
                names.push(c.name + " from " + nearest.name + ((away > 1 || isComp) ? " (content at " + Math.round(b.x) + ", " + Math.round(b.y) + ")" : ""));
            }
        } finally {
            app.endUndoGroup();
        }
        return names.join(", ") + "." + (skipped ? " Skipped " + skipped + " (locked or already has expressions)." : "");
    }

    function remove() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return "Open a comp first.";
        var rig = findRig(comp);
        if (!rig) return "Select the Dots null, one of its dots or one of its screens.";
        var p = parts(comp, rig), i, j;
        app.beginUndoGroup("Dots: remove");
        try {
            for (i = 0; i < p.pops.length; i++) {
                var g = tr(p.pops[i]), ps = ["ADBE Position", "ADBE Scale", "ADBE Opacity"];
                for (j = 0; j < ps.length; j++) g.property(ps[j]).expression = "";
                var fx = p.pops[i].property("ADBE Effect Parade");
                if (fx.property("Pop %")) fx.property("Pop %").remove();
                fx = p.pops[i].property("ADBE Effect Parade");
                if (fx.property("Follow Ring")) fx.property("Follow Ring").remove();
            }
            for (i = 0; i < p.screens.length; i++) tr(p.screens[i]).property("ADBE Opacity").expression = "";
            for (i = 0; i < p.ads.length; i++) {
                tr(p.ads[i]).property("ADBE Opacity").expression = "";
                var mks = [WINDOW_MASK, SWEEP_MASK];
                for (j = 0; j < mks.length; j++) {
                    var mk = p.ads[i].property("ADBE Mask Parade").property(mks[j]);
                    if (mk) mk.remove();
                }
            }
            for (i = 0; i < p.rays.length; i++) p.rays[i].remove();
            for (i = 0; i < p.loads.length; i++) p.loads[i].remove();
            for (i = 0; i < p.rects.length; i++) p.rects[i].remove();
            for (i = 0; i < p.dots.length; i++) p.dots[i].remove();
            rig.remove();
            return "Removed. " + p.screens.length + " screen" + (p.screens.length === 1 ? " is" : "s are") + " back as they were.";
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

        var into = win;
        function row(label) {
            var g = into.add("group");
            g.alignChildren = ["left", "center"];
            g.add("statictext", undefined, label).preferredSize.width = 62;
            return g;
        }
        function field(g, key, dflt, chars) {
            var f = g.add("edittext", undefined, getS(key, dflt));
            f.characters = chars || 3;
            return f;
        }

        var how = win.add("statictext", undefined,
            "Select the screens, put the playhead where the overlay should start, then Build.",
            { multiline: true });
        how.preferredSize = [260, 46];
        // messages go here too: the bottom of a docked panel can be cut off
        var status = how;

        // panels in After Effects can't scroll, so the two jobs share one space
        var SECTIONS = ["Dots", "Screen and pop"];
        var tabsRow = win.add("group");
        tabsRow.alignChildren = ["left", "center"];
        var radios = [], si;
        for (si = 0; si < SECTIONS.length; si++) radios.push(tabsRow.add("radiobutton", undefined, SECTIONS[si]));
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
        into = pages[0];

        var r0 = row("Move:");
        var move = r0.add("dropdownlist", undefined, moveNames());
        move.selection = idx(getS("move", "0"), MOVES.length);
        var applyBtn = r0.add("button", undefined, "Apply");
        applyBtn.helpTip = "Put this Move, Order, Stagger and Morph length on a rig that is already built (a different Move replaces its Morph keyframes; the same Move keeps them)";
        var order = row("Order:").add("dropdownlist", undefined, ORDERS);
        order.selection = idx(getS("order", "0"), ORDERS.length);
        var landing = row("Landing:").add("dropdownlist", undefined, LANDINGS);
        landing.selection = idx(getS("landing", "0"), LANDINGS.length);

        var r1 = row("Dots:");
        var count = field(r1, "count", "8");
        r1.add("statictext", undefined, "Ring");
        var ring = field(r1, "ring", "32");
        r1.add("statictext", undefined, "% of height");

        var r2w = row("Dot size:");
        var dotSize = field(r2w, "dotSize", "14");
        r2w.add("statictext", undefined, "px  Round");
        var dotRound = field(r2w, "dotRound", "0");
        r2w.add("statictext", undefined, "%");

        var r3 = row("Spin:");
        var spin = field(r3, "spin", "20");
        r3.add("statictext", undefined, "deg / sec  Laps");
        var laps = field(r3, "laps", "0.5");
        laps.helpTip = "Slingshot moves: how many turns round before landing. 0 is the short way, 0.5 a half turn, 1 a full lap";

        var r4 = row("Timing:");
        var overlay = field(r4, "overlay", "0.5");
        r4.add("statictext", undefined, "fade");
        var hold = field(r4, "hold", "0.3");
        r4.add("statictext", undefined, "hold");
        var morph = field(r4, "morph", "2.6");
        r4.add("statictext", undefined, "morph");

        var r5 = row("Stagger:");
        var screensF = field(r5, "screensF", "3");
        r5.add("statictext", undefined, "frames screens");
        var dotsF = field(r5, "dotsF", "3");
        r5.add("statictext", undefined, "dots");

        var en = [];
        for (var i = 0; i < EASES.length; i++) en.push(EASES[i].name);
        var easeList = row("Easing:").add("dropdownlist", undefined, en);
        easeList.selection = idx(getS("ease2", "4"), en.length);

        var mblur = into.add("checkbox", undefined, "Motion blur (dots and comp)");
        mblur.value = getS("mblur", "1") === "1";

        var buttons = into.add("group");
        buttons.alignChildren = ["fill", "center"];
        var go = buttons.add("button", undefined, "Build");
        var up = buttons.add("button", undefined, "Update layout");
        var rm = buttons.add("button", undefined, "Remove");
        go.helpTip = "Build the overlay, dots and ring from the selected screens";
        up.helpTip = "After moving a screen: re-read where it sits";
        rm.helpTip = "Delete the dots and the null and put the screens back";

        into = pages[1];
        var sr = into.add("group");
        sr.alignChildren = ["left", "center"];
        var screenBtn = sr.add("button", undefined, "Dots to screen");
        screenBtn.helpTip = "From the playhead: the dots merge into one, four come out to the corners and a gradient screen opens between them";
        var toMerge = field(sr, "toMerge", "1");
        sr.add("statictext", undefined, "merge");
        var toOpen = field(sr, "toOpen", "1.5");
        sr.add("statictext", undefined, "open");
        var toSize = field(sr, "toSize", "46");
        sr.add("statictext", undefined, "%");

        var styleList = row("Reveal:").add("dropdownlist", undefined, REVEALS);
        styleList.selection = idx(getS("revealStyle2", "3"), REVEALS.length);
        var rv = into.add("group");
        rv.alignChildren = ["left", "center"];
        var revealBtn = rv.add("button", undefined, "Reveal ad");
        revealBtn.helpTip = "Select the ad, placed where it should end up. The screen takes its size and place";
        var loadDur = field(rv, "loadDur", "2");
        rv.add("statictext", undefined, "load");
        var wipeDur = field(rv, "wipeDur3", "1.2");
        rv.add("statictext", undefined, "reveal");

        var pr = into.add("group");
        pr.alignChildren = ["left", "center"];
        var popBtn = pr.add("button", undefined, "Pop from dots");
        popBtn.helpTip = "The selected layers come out of the nearest dot and land where you placed them. Select a dot too to choose it yourself";
        var pop = field(pr, "pop", "0.5");
        pr.add("statictext", undefined, "sec");
        var follow = pr.add("checkbox", undefined, "Follow ring");
        follow.value = getS("follow", "0") === "1";


        function showPage(k) {
            for (var q = 0; q < pages.length; q++) { pages[q].visible = q === k; radios[q].value = q === k; }
            putS("section", k);
        }
        for (si = 0; si < radios.length; si++) {
            (function (k) { radios[k].onClick = function () { showPage(k); }; })(si);
        }
        showPage(idx(getS("section", "0"), SECTIONS.length));

        // picking a move loads its own timing; edit the fields after that to taste
        function fillFrom(M) {
            morph.text = String(M.morph);
            screensF.text = String(M.screens);
            dotsF.text = String(M.dots);
            easeList.selection = M.ease === undefined ? 4 : M.ease;
            landing.selection = M.landing === undefined ? 0 : M.landing;
            if (M.laps !== undefined) laps.text = String(M.laps);
        }
        if (getS("move", "") === "") fillFrom(MOVES[0]);
        move.onChange = function () {
            if (!move.selection) return;
            var M = MOVES[move.selection.index];
            fillFrom(M);
            status.text = M.hint;
        };

        function timing() {
            return {
                move: move.selection ? move.selection.index : 0,
                noRamp: !!(move.selection && MOVES[move.selection.index].noRamp),
                order: order.selection ? order.selection.index : 0,
                landing: landing.selection ? landing.selection.index : 0,
                laps: Math.max(0, num(laps.text, 0.5)),
                morph: Math.max(0.1, num(morph.text, 2.6)),
                screensF: Math.max(0, num(screensF.text, 3)),
                dotsF: Math.max(0, num(dotsF.text, 3)),
                ease: easeList.selection ? easeList.selection.index : 0
            };
        }
        function saveTiming(o) {
            putS("move", o.move); putS("order", o.order); putS("landing", o.landing); putS("laps", o.laps); putS("morph", o.morph);
            putS("screensF", o.screensF); putS("dotsF", o.dotsF); putS("ease2", o.ease);
        }

        function say(f) {
            try { status.text = f(); }
            catch (e) {
                var msg = "Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : "");
                status.text = msg;
                // the status line is easy to miss in a narrow panel
                alert("Dots could not finish.\n\n" + msg + "\n\nPress Cmd+Z once to undo the half-built rig.", TITLE);
            }
        }
        go.onClick = function () {
            var o = timing();
            o.count = Math.max(1, Math.round(num(count.text, 8)));
            o.ring = Math.max(1, num(ring.text, 32));
            o.dotSize = Math.max(1, num(dotSize.text, 14));
            o.dotRound = Math.max(0, Math.min(100, num(dotRound.text, 0)));
            o.spin = num(spin.text, 20);
            o.overlay = Math.max(0.04, num(overlay.text, 0.5));
            o.hold = Math.max(0, num(hold.text, 0.3));
            o.mblur = mblur.value;
            saveTiming(o);
            putS("count", o.count); putS("ring", o.ring); putS("dotSize", o.dotSize); putS("dotRound", o.dotRound);
            putS("spin", o.spin); putS("overlay", o.overlay); putS("hold", o.hold);
            putS("mblur", o.mblur ? 1 : 0);
            say(function () { return build(o); });
        };
        applyBtn.onClick = function () {
            var o = timing();
            saveTiming(o);
            say(function () { return applyMove(o); });
        };
        up.onClick = function () { say(updateLayout); };
        rm.onClick = function () { say(remove); };
        revealBtn.onClick = function () {
            var o = { style: styleList.selection ? styleList.selection.index : 3, wipe: Math.max(0.1, num(wipeDur.text, 1.2)), load: Math.max(0.1, num(loadDur.text, 2)) };
            putS("revealStyle2", o.style); putS("wipeDur3", o.wipe); putS("loadDur", o.load);
            say(function () { return revealAd(o); });
        };
        screenBtn.onClick = function () {
            var o = { merge: Math.max(0.1, num(toMerge.text, 1)), open: Math.max(0.1, num(toOpen.text, 1.5)), size: Math.max(1, num(toSize.text, 46)) };
            putS("toMerge", o.merge); putS("toOpen", o.open); putS("toSize", o.size);
            say(function () { return toScreen(o); });
        };
        popBtn.onClick = function () {
            var o = { pop: Math.max(0.1, num(pop.text, 0.5)), popStagger: 0.08, follow: follow.value };
            putS("pop", o.pop); putS("follow", o.follow ? 1 : 0);
            say(function () { return popOut(o); });
        };

        if (win instanceof Group) return;
        win.onResizing = win.onResize = function () { this.layout.resize(); };
        win.layout.layout(true);
        if (win instanceof Window) { win.center(); win.show(); }
    }

    ui(thisObj);

})($.global.__DOTS_HOST || this);
