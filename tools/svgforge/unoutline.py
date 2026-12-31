"""
unoutline - read outlined type back into characters.

When type is outlined at export ("Create Outlines"), the characters, the font
and the spacing are thrown away and what lands in the SVG is plain vector.
Nothing can recover that from the file alone -- but the shapes came OUT of a
font, so they can be matched back AGAINST that font. Vector against vector,
which is far more exact than reading pixels.

Each glyph is normalised, rasterised to a small mask and scored against every
character of each candidate font by intersection-over-union. The right font
simply wins: on a real file, Arial scored 0.895 against the same run that
Arial Bold scored 0.719 and Arial Italic 0.628.

This reconstructs. It does not recover ground truth -- re-exporting with the
text left live is always the better fix. Everything here is confidence-gated
so an uncertain run stays a shape layer rather than becoming wrong text.

Needs fontTools (pip install fonttools) and the font itself installed.
"""

import os, re, math, statistics, collections

MIN_RUN        = 3      # fewer glyphs than this isn't a line of type
ACCEPT_MEAN    = 0.75   # mean IoU across the run
ACCEPT_GLYPH   = 0.60   # no single glyph may score below this
RASTER         = 28
CHARS = ("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
         "()[]{}<>+-_=/\\|.,:;!?@#$%&*'\"~^")

FONT_DIRS = ['/System/Library/Fonts', '/System/Library/Fonts/Supplemental',
             '/Library/Fonts', os.path.expanduser('~/Library/Fonts'),
             'C:/Windows/Fonts', '/usr/share/fonts', '/usr/local/share/fonts']


def available():
    try:
        import fontTools            # noqa: F401
        return True
    except ImportError:
        return False


# ───────────────────────── geometry ─────────────────────────
def flatten(subs, steps=8):
    """svgforge subpaths (v + i/o tangents) -> polygons."""
    polys = []
    for sp in subs:
        v, i, o = sp['v'], sp['i'], sp['o']
        n = len(v)
        if n < 2: continue
        pts = []
        for k in (range(n) if sp.get('closed') else range(n - 1)):
            p0, p1 = v[k], v[(k + 1) % n]
            c0 = (p0[0] + o[k][0], p0[1] + o[k][1])
            c1 = (p1[0] + i[(k + 1) % n][0], p1[1] + i[(k + 1) % n][1])
            for t in range(steps):
                u = t / steps; m = 1 - u
                pts.append((m*m*m*p0[0] + 3*m*m*u*c0[0] + 3*m*u*u*c1[0] + u*u*u*p1[0],
                            m*m*m*p0[1] + 3*m*m*u*c0[1] + 3*m*u*u*c1[1] + u*u*u*p1[1]))
        if len(pts) > 2: polys.append(pts)
    return polys


def raster(polys, N=RASTER):
    """Fill polygons into an NxN mask, non-zero winding, normalised to the bbox."""
    xs = [p[0] for q in polys for p in q]
    ys = [p[1] for q in polys for p in q]
    if not xs: return None
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    w, h = max(x1 - x0, 1e-9), max(y1 - y0, 1e-9)
    grid = bytearray(N * N)
    for row in range(N):
        sy = y0 + (row + 0.5) * h / N
        hits = []
        for poly in polys:
            n = len(poly)
            for k in range(n):
                a, b = poly[k], poly[(k + 1) % n]
                if (a[1] <= sy < b[1]) or (b[1] <= sy < a[1]):
                    t = (sy - a[1]) / (b[1] - a[1])
                    hits.append((a[0] + t * (b[0] - a[0]), 1 if b[1] > a[1] else -1))
        hits.sort()
        wind = 0
        for k in range(len(hits) - 1):
            wind += hits[k][1]
            if wind:
                ca = int((hits[k][0] - x0) / w * N)
                cb = int((hits[k + 1][0] - x0) / w * N)
                for c in range(max(ca, 0), min(cb + 1, N)): grid[row * N + c] = 1
    return grid


def iou(a, b):
    inter = union = 0
    for x, y in zip(a, b):
        if x and y: inter += 1
        if x or y:  union += 1
    return inter / union if union else 0.0


# ───────────────────────── fonts ─────────────────────────
class Face:
    """One font file, pre-rasterised for every character we care about."""
    def __init__(self, path):
        from fontTools.ttLib import TTFont
        from fontTools.pens.basePen import BasePen

        class Pen(BasePen):
            def __init__(s, gs): super().__init__(gs); s.polys=[]; s.cur=[]; s._p=(0,0)
            def _moveTo(s, p): s._end(); s.cur=[p]; s._p=p
            def _lineTo(s, p): s.cur.append(p); s._p=p
            def _curveToOne(s, c0, c1, p):
                p0 = s._p
                for t in range(1, 9):
                    u = t/8.0; m = 1-u
                    s.cur.append((m*m*m*p0[0]+3*m*m*u*c0[0]+3*m*u*u*c1[0]+u*u*u*p[0],
                                  m*m*m*p0[1]+3*m*m*u*c0[1]+3*m*u*u*c1[1]+u*u*u*p[1]))
                s._p = p
            def _closePath(s): s._end()
            def _endPath(s): s._end()
            def _end(s):
                if len(s.cur) > 2: s.polys.append(s.cur)
                s.cur = []

        f = TTFont(path, fontNumber=0, lazy=True)
        self.path = path
        self.upm = f['head'].unitsPerEm
        self.ps = None
        try:
            for rec in f['name'].names:
                if rec.nameID == 6:
                    self.ps = rec.toUnicode(); break
        except Exception:
            pass
        self.ps = self.ps or os.path.splitext(os.path.basename(path))[0]
        gs = f.getGlyphSet(); cmap = f.getBestCmap()
        self.glyphs = {}
        for ch in CHARS:
            gn = cmap.get(ord(ch))
            if not gn: continue
            try:
                pen = Pen(gs); gs[gn].draw(pen)
            except Exception:
                continue
            if not pen.polys: continue
            # SVG y grows downward, font y grows upward
            polys = [[(p[0], -p[1]) for p in q] for q in pen.polys]
            xs = [p[0] for q in polys for p in q]; ys = [p[1] for q in polys for p in q]
            w, h = max(xs) - min(xs), max(ys) - min(ys)
            if w <= 0 or h <= 0: continue
            self.glyphs[ch] = (raster(polys), w, h, gs[gn].width)
        f.close()

    def match(self, polys, scale=None):
        """Best character for these polygons.

        Every glyph is normalised to its own bbox before scoring, which makes
        's' and 'S' (also o/O c/C u/U v/V w/W x/X z/Z) pixel-identical. Passing
        `scale` -- the run's px-per-font-unit -- restores the difference: an 's'
        is x-height tall, an 'S' reaches cap height.
        """
        xs = [p[0] for q in polys for p in q]; ys = [p[1] for q in polys for p in q]
        gw, gh = max(xs) - min(xs), max(ys) - min(ys)
        if gw <= 0 or gh <= 0: return ('?', 0.0, None)
        A = raster(polys)
        best = ('?', 0.0, None)
        ar = gw / gh
        for ch, (B, w, h, adv) in self.glyphs.items():
            if B is None: continue
            if abs(ar - w / h) > 0.35: continue      # cheap reject before scoring
            if scale:
                # the glyph must be the right physical size, not just the right shape
                if abs(h * scale - gh) > 0.22 * gh + 0.6: continue
                if abs(w * scale - gw) > 0.30 * gw + 1.0: continue
            s = iou(A, B)
            if s > best[1]: best = (ch, s, (w, h, adv))
        return best

    def read(self, polys_list):
        """Match a whole run: rough pass to learn the scale, then a sized pass."""
        first = [self.match(p) for p in polys_list]
        ratios = []
        for (ch, sc, met), polys in zip(first, polys_list):
            if not met or sc < 0.5: continue
            ys = [p[1] for q in polys for p in q]
            gh = max(ys) - min(ys)
            if met[1] > 0 and gh > 0: ratios.append(gh / met[1])
        if not ratios: return first
        scale = statistics.median(ratios)
        second = [self.match(p, scale) for p in polys_list]
        # keep whichever pass read each glyph more confidently
        return [b if b[1] >= a[1] else a for a, b in zip(first, second)]


def find_faces(families, limit=14):
    """Font files worth trying, the ones the document names first.

    Ranked, because a plain "Arial.ttf" sorts AFTER "Arial Bold.ttf" and every
    "Arial Narrow ..." (a space beats a dot), and a naive listing truncates the
    one face most likely to be right.
    """
    seen, out = set(), []
    wanted = []
    for fam in families:
        for part in re.split(r'[,;]', fam or ''):
            part = part.strip().strip('"\'')
            if part: wanted.append(part.replace('-', '').replace(' ', '').lower())
    for d in FONT_DIRS:
        if not os.path.isdir(d): continue
        try: names = sorted(os.listdir(d))
        except OSError: continue
        for fn in names:
            if not fn.lower().endswith(('.ttf', '.otf', '.ttc')): continue
            stem = os.path.splitext(fn)[0].replace(' ', '').replace('-', '').lower()
            if not any(w and (w in stem or stem in w) for w in wanted): continue
            p = os.path.join(d, fn)
            if p in seen: continue
            seen.add(p)
            exact = 0 if any(stem == w for w in wanted) else 1
            out.append((exact, len(stem), p))
    out.sort()
    return [p for _, _, p in out[:limit]]


# ───────────────────────── run detection ─────────────────────────
def group_runs(glyphs):
    """glyphs: [(x0,x1,y0,y1,paintkey,index)] -> [[glyph,...], ...] in reading order.

    Lines are clustered on the baseline. Descenders (p q g y j) hang below it and
    form a tight cluster of their own, so nearby clusters are merged or every
    descender gets stolen out of the line it belongs to.
    """
    if not glyphs: return []
    heights = [g[3] - g[2] for g in glyphs]
    medh = statistics.median(heights) or 1.0

    tops = collections.Counter(round(g[3], 1) for g in glyphs)
    merged = []
    for y, n in sorted(tops.items()):
        if merged and y - merged[-1][0] <= 0.45 * medh:
            if n > merged[-1][1]: merged[-1] = (y, n)     # keep the busier baseline
        else:
            merged.append((y, n))
    bases = [y for y, n in merged if n >= MIN_RUN]
    if not bases: return []

    lines = collections.defaultdict(list)
    for g in glyphs:
        h = g[3] - g[2]
        cand = [b for b in bases if -0.08 * h <= (g[3] - b) <= 0.45 * h]
        if cand: lines[min(cand, key=lambda b: abs(g[3] - b))].append(g)

    runs = []
    for base, gl in lines.items():
        gl.sort(key=lambda g: g[0])
        cur = [gl[0]]
        for g in gl[1:]:
            prev = cur[-1]
            gap = g[0] - prev[1]
            ref = max(prev[3] - prev[2], medh)
            if gap > 6 * ref or g[4] != prev[4]:      # big jump, or a colour change
                if len(cur) >= MIN_RUN: runs.append((base, cur))
                cur = [g]
            else:
                cur.append(g)
        if len(cur) >= MIN_RUN: runs.append((base, cur))
    return runs


def read_run(base, run, faces, polys_of):
    """Match one run against each face; return the best reading, or None."""
    polys = [polys_of(g) for g in run]
    best = None
    for face in faces:
        res = face.read(polys)
        mean = sum(s for _, s, _ in res) / len(res)
        # faces arrive best-guess-first, so a later one has to be clearly better;
        # otherwise Arial Unicode MS pips ArialMT by a rounding error and the
        # comp ends up naming a font nobody chose.
        if best is None or mean > best[0] + 0.012:
            best = (mean, face, res)
    if best is None: return None
    mean, face, res = best
    worst = min(s for _, s, _ in res)
    if mean < ACCEPT_MEAN or worst < ACCEPT_GLYPH:
        return {'ok': False, 'score': mean, 'text': ''.join(c for c, _, _ in res),
                'font': face.ps}

    # size: how far the drawn glyphs are scaled from the font's own units
    scales = []
    for (ch, s, met), g in zip(res, run):
        if not met: continue
        w, h, adv = met
        drawn = g[3] - g[2]
        if h > 0 and drawn > 0: scales.append(drawn / h)
    if not scales: return None
    size = statistics.median(scales) * face.upm

    # spaces: a gap far wider than the run's usual inter-glyph gap
    gaps = [run[i + 1][0] - run[i][1] for i in range(len(run) - 1)]
    med = statistics.median(gaps) if gaps else 0.0
    capH = max(g[3] - g[2] for g in run)
    chars, nat = [], 0.0
    for i, (ch, s, met) in enumerate(res):
        chars.append(ch)
        if met: nat += met[2] * size / face.upm
        if i < len(gaps) and gaps[i] > max(med * 2.5, capH * 0.18):
            chars.append(' ')
            sp = face.glyphs.get(' ')
            nat += (sp[3] if sp else face.upm * 0.28) * size / face.upm
    text = ''.join(chars)

    # tracking so the rebuilt line spans what the outlines spanned
    drawn_w = run[-1][1] - run[0][0]
    track = 0.0
    if len(text) > 1 and size > 0 and nat > 0:
        track = (drawn_w - nat) / (len(text) - 1) / size * 1000.0
        if abs(track) > 400: track = 0.0          # nonsense, leave it alone

    return {'ok': True, 'score': mean, 'text': text, 'font': face.ps,
            'size': size, 'x': run[0][0], 'y': base, 'track': track}


# ───────────────────────── installed fonts ─────────────────────────
_INSTALLED = None

def installed_postscript_names():
    """PostScript name -> file, for every font on this machine.

    Used to warn before After Effects does: a Text layer naming a font that
    isn't installed comes up in AE's missing-font dialog and gets silently
    substituted, which moves the type.
    """
    global _INSTALLED
    if _INSTALLED is not None: return _INSTALLED
    if not available():
        _INSTALLED = {}
        return _INSTALLED
    from fontTools.ttLib import TTFont
    found = {}
    for d in FONT_DIRS:
        if not os.path.isdir(d): continue
        try: names = os.listdir(d)
        except OSError: continue
        for fn in names:
            if not fn.lower().endswith(('.ttf', '.otf', '.ttc')): continue
            path = os.path.join(d, fn)
            try:
                f = TTFont(path, fontNumber=0, lazy=True)
                for rec in f['name'].names:
                    if rec.nameID == 6:
                        found.setdefault(rec.toUnicode(), path); break
                f.close()
            except Exception:
                continue
    _INSTALLED = found
    return found
