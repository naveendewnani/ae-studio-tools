#!/usr/bin/env python3
"""
SVGForge — compile an SVG into After Effects ExtendScript that builds the artwork
as NATIVE AE layers: real editable Text layers and real editable Shape layers.

    python3 svgforge.py artwork.svg
    python3 svgforge.py artwork.svg -o Build.jsx --name "My Comp" --fps 24 --dur 6

Then in After Effects:  File > Scripts > Run Script File...  and pick the .jsx
(or use the SVGForge panel, which does both steps for you).

No Illustrator, no Figma, no plugins. Every layer is built inside a guard() so a
single untranslatable element can never abort the run; the script reports at the
end exactly what succeeded and what didn't.
"""
import argparse, base64, json, math, os, re, sys
import xml.etree.ElementTree as ET

SVGNS = 'http://www.w3.org/2000/svg'
NS    = '{%s}' % SVGNS
XLINK = '{http://www.w3.org/1999/xlink}'

# ════════════════════════════════ matrices ════════════════════════════════
# affine as (a, b, c, d, e, f)  ==  | a c e |
#                                   | b d f |
IDENT = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)

def mmul(m, n):
    a1,b1,c1,d1,e1,f1 = m; a2,b2,c2,d2,e2,f2 = n
    return (a1*a2 + c1*b2,  b1*a2 + d1*b2,
            a1*c2 + c1*d2,  b1*c2 + d1*d2,
            a1*e2 + c1*f2 + e1,  b1*e2 + d1*f2 + f1)

def mapply(m, x, y):
    a,b,c,d,e,f = m
    return (a*x + c*y + e, b*x + d*y + f)

TRANSFORM_RE = re.compile(r'(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)')
def parse_transform(s):
    m = IDENT
    if not s: return m
    for name, args in TRANSFORM_RE.findall(s):
        v = [float(x) for x in re.split(r'[\s,]+', args.strip()) if x]
        if   name == 'matrix'    and len(v) == 6: t = tuple(v)
        elif name == 'translate': t = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif name == 'scale':     t = (v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0)
        elif name == 'rotate':
            a = math.radians(v[0]); ca, sa = math.cos(a), math.sin(a)
            t = (ca, sa, -sa, ca, 0, 0)
            if len(v) == 3:   # rotate about a point
                t = mmul(mmul((1,0,0,1,v[1],v[2]), t), (1,0,0,1,-v[1],-v[2]))
        elif name == 'skewX':     t = (1, 0, math.tan(math.radians(v[0])), 1, 0, 0)
        elif name == 'skewY':     t = (1, math.tan(math.radians(v[0])), 0, 1, 0, 0)
        else: continue
        m = mmul(m, t)
    return m

def decompose(m):
    """→ (tx, ty, rotation_deg, scale_x_pct, scale_y_pct). Skew is not
    representable on an AE layer transform; it is folded into scale."""
    a, b, c, d, e, f = m
    sx = math.hypot(a, b)
    rot = math.degrees(math.atan2(b, a))
    # remove rotation, read remaining y scale
    det = a*d - b*c
    sy = (det / sx) if sx else math.hypot(c, d)
    return e, f, rot, sx, sy

def avg_scale(m):
    a, b, c, d = m[:4]
    return math.sqrt(abs(a*d - b*c)) or 1.0

# ════════════════════════════════ styling ═════════════════════════════════
INHERITED = {'fill','stroke','stroke-width','font-family','font-size','font-weight',
             'font-style','text-anchor','fill-opacity','stroke-opacity','opacity',
             'stroke-linecap','stroke-linejoin','stroke-dasharray','letter-spacing',
             'fill-rule','clip-rule','stroke-miterlimit'}

def parse_css(text):
    rules = {}
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    for sel, body in re.findall(r'([^{}]+)\{([^{}]*)\}', text):
        props = {}
        for decl in body.split(';'):
            if ':' not in decl: continue
            k, v = decl.split(':', 1)
            k, v = k.strip(), v.strip()
            if k and k != 'isolation':
                props[k] = re.sub(r'(?<=[\d.])px\b', '', v)
        for one in sel.split(','):
            one = one.strip()
            if one.startswith('.'):
                rules.setdefault(one[1:], {}).update(props)
    return rules

def style_of(el, css, inherited):
    """presentation attrs < class rules < inline style, over inherited values.
    'opacity' is special: SVG composites a group as a unit, so nested opacity
    multiplies rather than overriding."""
    s = dict(inherited)
    parent_op = num(inherited.get('opacity'), 1.0)
    for k, v in el.attrib.items():
        if k in INHERITED or k in ('stroke-dashoffset','stop-color','stop-opacity'):
            s[k] = v
    for cname in (el.get('class') or '').split():
        s.update(css.get(cname, {}))
    for decl in (el.get('style') or '').split(';'):
        if ':' in decl:
            k, v = decl.split(':', 1)
            s[k.strip()] = v.strip()
    own = el.get('opacity')
    if own is None:
        own = (el.get('style') or '')
        m_ = re.search(r'(?:^|;)\s*opacity\s*:\s*([\d.]+)', own)
        own = m_.group(1) if m_ else None
    if own is not None:
        s['opacity'] = repr(max(0.0, min(1.0, num(own, 1.0))) * parent_op)
    elif parent_op != 1.0:
        s['opacity'] = repr(parent_op)
    return s

NAMED = {'black':'#000000','white':'#ffffff','red':'#ff0000','green':'#008000',
         'blue':'#0000ff','gray':'#808080','grey':'#808080','none':'none',
         'silver':'#c0c0c0','yellow':'#ffff00','orange':'#ffa500'}

def color(v):
    """→ [r,g,b] floats, or None for none/unset, or ('url', id) for a paint ref"""
    if v is None: return None
    v = v.strip()
    if not v or v == 'none': return None
    u = re.match(r'url\(#([^)]+)\)', v)
    if u: return ('url', u.group(1))
    v = NAMED.get(v.lower(), v)
    m = re.match(r'rgba?\(([^)]+)\)', v)
    if m:
        p = [x.strip() for x in m.group(1).replace('/', ',').split(',')]
        def ch(x): return float(x[:-1])*2.55 if x.endswith('%') else float(x)
        return [ch(p[0])/255.0, ch(p[1])/255.0, ch(p[2])/255.0]
    v = v.lstrip('#')
    if len(v) == 3: v = ''.join(c*2 for c in v)
    if len(v) == 8: v = v[:6]
    if len(v) != 6 or not re.fullmatch(r'[0-9a-fA-F]{6}', v): return None
    return [int(v[i:i+2], 16)/255.0 for i in (0, 2, 4)]

def num(v, default=0.0):
    if v is None: return default
    m = re.match(r'\s*(-?[\d.]+(?:e-?\d+)?)', str(v))
    return float(m.group(1)) if m else default

# ════════════════════════ path data → bezier subpaths ════════════════════════
def arc_to_beziers(c, r, a0, a1):
    out = []
    steps = max(1, int(math.ceil(abs(a1 - a0) / (math.pi / 2))))
    for i in range(steps):
        t0 = a0 + (a1 - a0) * i / steps
        t1 = a0 + (a1 - a0) * (i + 1) / steps
        k = 4.0 / 3.0 * math.tan((t1 - t0) / 4.0)
        p0 = (c[0] + r*math.cos(t0), c[1] + r*math.sin(t0))
        p3 = (c[0] + r*math.cos(t1), c[1] + r*math.sin(t1))
        p1 = (p0[0] - k*r*math.sin(t0), p0[1] + k*r*math.cos(t0))
        p2 = (p3[0] + k*r*math.sin(t1), p3[1] - k*r*math.cos(t1))
        out.append((p0, p1, p2, p3))
    return out

def svg_arc(p0, rx, ry, phi, laf, sf, p1):
    """Elliptical arc → cubics. Handled by unit-circle transform, so genuinely
    elliptical and rotated arcs are exact, not just circular ones."""
    if abs(p0[0]-p1[0]) < 1e-12 and abs(p0[1]-p1[1]) < 1e-12: return []
    rx, ry = abs(rx), abs(ry)
    if rx == 0 or ry == 0:
        return [(p0, p0, p1, p1)]
    phi = math.radians(phi)
    cosp, sinp = math.cos(phi), math.sin(phi)
    dx, dy = (p0[0]-p1[0])/2.0, (p0[1]-p1[1])/2.0
    x1p, y1p = cosp*dx + sinp*dy, -sinp*dx + cosp*dy
    lam = (x1p*x1p)/(rx*rx) + (y1p*y1p)/(ry*ry)
    if lam > 1:
        s = math.sqrt(lam); rx *= s; ry *= s
    den = rx*rx*y1p*y1p + ry*ry*x1p*x1p
    nume = max(0.0, rx*rx*ry*ry - den)
    co = (math.sqrt(nume/den) if den else 0.0) * (-1 if laf == sf else 1)
    cxp, cyp = co*rx*y1p/ry, -co*ry*x1p/rx
    cx = cosp*cxp - sinp*cyp + (p0[0]+p1[0])/2.0
    cy = sinp*cxp + cosp*cyp + (p0[1]+p1[1])/2.0
    def ang(ux, uy): return math.atan2(uy, ux)
    a0 = ang((x1p-cxp)/rx, (y1p-cyp)/ry)
    a1 = ang((-x1p-cxp)/rx, (-y1p-cyp)/ry)
    d = a1 - a0
    if sf and d < 0: d += 2*math.pi
    if not sf and d > 0: d -= 2*math.pi
    # sample on the unit circle, then map back through the ellipse transform
    out = []
    for (q0, q1, q2, q3) in arc_to_beziers((0, 0), 1.0, a0, a0 + d):
        def M(p):
            ex, ey = p[0]*rx, p[1]*ry
            return (cosp*ex - sinp*ey + cx, sinp*ex + cosp*ey + cy)
        out.append((M(q0), M(q1), M(q2), M(q3)))
    return out

TOKEN = re.compile(r'([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)')

def parse_path(d):
    toks = [(m.group(1), m.group(2)) for m in TOKEN.finditer(d or '')]
    subs, cur = [], None
    cx = cy = sx = sy = 0.0
    pc = None                     # previous cubic ctrl (S/s), or quad ctrl (T/t)
    cmd = None
    i = 0
    def begin(x, y):
        nonlocal cur
        cur = {'v': [[x, y]], 'i': [[0.0, 0.0]], 'o': [[0.0, 0.0]], 'closed': False}
        subs.append(cur)
    def line(x, y):
        if cur is None: begin(x, y); return
        cur['v'].append([x, y]); cur['i'].append([0.0, 0.0]); cur['o'].append([0.0, 0.0])
    def curve(x1, y1, x2, y2, x, y):
        if cur is None: begin(x1, y1)
        cur['o'][-1] = [x1 - cur['v'][-1][0], y1 - cur['v'][-1][1]]
        cur['v'].append([x, y]); cur['i'].append([x2 - x, y2 - y]); cur['o'].append([0.0, 0.0])
    while i < len(toks):
        t, _ = toks[i]
        if t:
            cmd = t; i += 1
            if cmd in 'Zz':
                if cur is not None:
                    cur['closed'] = True
                    if (len(cur['v']) > 1
                            and abs(cur['v'][-1][0]-sx) < 1e-9
                            and abs(cur['v'][-1][1]-sy) < 1e-9):
                        tin = cur['i'][-1]
                        cur['v'].pop(); cur['i'].pop(); cur['o'].pop()
                        cur['i'][0] = tin
                cx, cy = sx, sy; pc = None; cur = None
                continue
        elif cmd is None:
            i += 1; continue
        if i >= len(toks) or toks[i][0] is not None:
            continue
        def nxt():
            nonlocal i
            val = float(toks[i][1]); i += 1; return val
        rel = cmd.islower(); C = cmd.upper()
        try:
            if C == 'M':
                x, y = nxt(), nxt()
                if rel: x, y = cx + x, cy + y
                begin(x, y); cx, cy = x, y; sx, sy = x, y
                cmd = 'l' if rel else 'L'; pc = None
            elif C == 'L':
                x, y = nxt(), nxt()
                if rel: x, y = cx + x, cy + y
                line(x, y); cx, cy = x, y; pc = None
            elif C == 'H':
                x = nxt(); x = cx + x if rel else x
                line(x, cy); cx = x; pc = None
            elif C == 'V':
                y = nxt(); y = cy + y if rel else y
                line(cx, y); cy = y; pc = None
            elif C == 'C':
                x1, y1, x2, y2, x, y = (nxt() for _ in range(6))
                if rel: x1, y1, x2, y2, x, y = cx+x1, cy+y1, cx+x2, cy+y2, cx+x, cy+y
                curve(x1, y1, x2, y2, x, y); pc = (x2, y2); cx, cy = x, y
            elif C == 'S':
                x2, y2, x, y = (nxt() for _ in range(4))
                if rel: x2, y2, x, y = cx+x2, cy+y2, cx+x, cy+y
                x1, y1 = (2*cx - pc[0], 2*cy - pc[1]) if pc else (cx, cy)
                curve(x1, y1, x2, y2, x, y); pc = (x2, y2); cx, cy = x, y
            elif C == 'Q':
                qx, qy, x, y = (nxt() for _ in range(4))
                if rel: qx, qy, x, y = cx+qx, cy+qy, cx+x, cy+y
                curve(cx + 2.0/3*(qx-cx), cy + 2.0/3*(qy-cy),
                      x + 2.0/3*(qx-x), y + 2.0/3*(qy-y), x, y)
                pc = (qx, qy); cx, cy = x, y
            elif C == 'T':
                x, y = nxt(), nxt()
                if rel: x, y = cx + x, cy + y
                qx, qy = (2*cx - pc[0], 2*cy - pc[1]) if pc else (cx, cy)
                curve(cx + 2.0/3*(qx-cx), cy + 2.0/3*(qy-cy),
                      x + 2.0/3*(qx-x), y + 2.0/3*(qy-y), x, y)
                pc = (qx, qy); cx, cy = x, y
            elif C == 'A':
                rx, ry, rot, laf, sf, x, y = (nxt() for _ in range(7))
                if rel: x, y = cx + x, cy + y
                for (_p0, p1, p2, p3) in svg_arc((cx, cy), rx, ry, rot, int(laf), int(sf), (x, y)):
                    curve(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1])
                cx, cy = x, y; pc = None
        except (IndexError, StopIteration):
            break
    return [s for s in subs if len(s['v']) >= 2]

# ─── primitive shapes → subpaths ───
def rect_subpaths(el):
    x, y = num(el.get('x')), num(el.get('y'))
    w, h = num(el.get('width')), num(el.get('height'))
    rx = num(el.get('rx'), -1); ry = num(el.get('ry'), -1)
    if rx < 0 and ry < 0: rx = ry = 0.0
    elif rx < 0: rx = ry
    elif ry < 0: ry = rx
    rx, ry = min(rx, w/2), min(ry, h/2)
    if w <= 0 or h <= 0: return []
    if rx <= 0 or ry <= 0:
        v = [[x, y], [x+w, y], [x+w, y+h], [x, y+h]]
        z = [[0.0, 0.0]]*4
        return [{'v': v, 'i': [q[:] for q in z], 'o': [q[:] for q in z], 'closed': True}]
    d = (f"M{x+rx},{y} H{x+w-rx} A{rx},{ry} 0 0 1 {x+w},{y+ry} "
         f"V{y+h-ry} A{rx},{ry} 0 0 1 {x+w-rx},{y+h} "
         f"H{x+rx} A{rx},{ry} 0 0 1 {x},{y+h-ry} "
         f"V{y+ry} A{rx},{ry} 0 0 1 {x+rx},{y} Z")
    return parse_path(d)

def ellipse_subpaths(cx, cy, rx, ry):
    if rx <= 0 or ry <= 0: return []
    k = 0.5522847498307936
    v = [[cx+rx, cy], [cx, cy+ry], [cx-rx, cy], [cx, cy-ry]]
    o = [[0, k*ry], [-k*rx, 0], [0, -k*ry], [k*rx, 0]]
    i = [[0, -k*ry], [k*rx, 0], [0, k*ry], [-k*rx, 0]]
    return [{'v': v, 'i': i, 'o': o, 'closed': True}]

def points_subpaths(el, close):
    pts = [float(p) for p in re.split(r'[\s,]+', (el.get('points') or '').strip()) if p]
    v = [[pts[i], pts[i+1]] for i in range(0, len(pts) - 1, 2)]
    if len(v) < 2: return []
    z = [[0.0, 0.0] for _ in v]
    return [{'v': v, 'i': [q[:] for q in z], 'o': [q[:] for q in z], 'closed': close}]

def transform_subpaths(subs, m):
    out = []
    for s in subs:
        nv, ni, no = [], [], []
        for k, vtx in enumerate(s['v']):
            p = mapply(m, vtx[0], vtx[1])
            nv.append([round(p[0], 4), round(p[1], 4)])
            # tangents are vectors: apply the linear part only
            a, b, c, d = m[:4]
            for src, dst in ((s['i'][k], ni), (s['o'][k], no)):
                dst.append([round(a*src[0] + c*src[1], 4), round(b*src[0] + d*src[1], 4)])
        out.append({'v': nv, 'i': ni, 'o': no, 'closed': s['closed']})
    return out

def bbox_center(subs):
    xs = [v[0] for s in subs for v in s['v']]
    ys = [v[1] for s in subs for v in s['v']]
    return (min(xs)+max(xs))/2.0, (min(ys)+max(ys))/2.0

def recenter(subs, ax, ay):
    return [{'v': [[round(v[0]-ax, 4), round(v[1]-ay, 4)] for v in s['v']],
             'i': s['i'], 'o': s['o'], 'closed': s['closed']} for s in subs]

# ════════════════════════════════ fonts ═════════════════════════════════
def postscript_font(family, weight, style):
    fam = (family or 'Arial').split(',')[0].strip().strip('"\'')
    if re.search(r'(MT|PS|Std|Pro|-)', fam) and ' ' not in fam:
        return fam                       # already a PostScript name
    bold = str(weight).lower() in ('bold', '600', '700', '800', '900')
    ital = str(style).lower() in ('italic', 'oblique')
    base = fam.replace(' ', '')
    if fam.lower().startswith('arial'):
        if bold and ital: return 'Arial-BoldItalicMT'
        if bold:          return 'Arial-BoldMT'
        if ital:          return 'Arial-ItalicMT'
        return 'ArialMT'
    if bold and ital: return base + '-BoldItalic'
    if bold:          return base + '-Bold'
    if ital:          return base + '-Italic'
    return base

BLEND = {'normal': 0, 'multiply': 1, 'screen': 2, 'overlay': 3, 'darken': 4,
         'lighten': 5, 'color-dodge': 6, 'color-burn': 7, 'hard-light': 8,
         'soft-light': 9, 'difference': 10, 'exclusion': 11, 'hue': 12,
         'saturation': 13, 'color': 14, 'luminosity': 15}

JUSTIFY = {'start': 'LEFT_JUSTIFY', 'middle': 'CENTER_JUSTIFY', 'end': 'RIGHT_JUSTIFY'}

# ════════════════════════════════ compiler ═══════════════════════════════
class Compiler:
    def __init__(self, root, outdir, basename, text_only=False,
                 crop=None, merge=False, merge_named=False, unoutline=False):
        self.root, self.outdir, self.basename = root, outdir, basename
        self.text_only = text_only
        self.crop = crop              # (x, y, w, h) in output pixel space, or None
        self.merge = merge            # coalesce same-paint neighbours into one layer
        self.merge_named = merge_named
        self.unoutline = unoutline    # read outlined type back into Text layers
        self.culled = 0               # elements dropped for falling outside the crop
        self.merged = 0               # layers saved by merging
        self.recovered = []           # runs turned back into text
        self.declined = []            # runs that stayed shapes, and why
        self.fonts_used = set()       # PostScript names the comp will ask AE for
        self.css = {}
        for st in root.iter(NS + 'style'):
            self.css.update(parse_css(''.join(st.itertext())))
        self.grads = self._collect_gradients()
        self.defs_ids = {e.get('id') for e in root.iter() if e.get('id')}
        self.lines, self.names, self.assets, self.notes = [], {}, [], []
        self.skipped = 0

    def _collect_gradients(self):
        g = {}
        for tag in ('linearGradient', 'radialGradient'):
            for el in self.root.iter(NS + tag):
                gid = el.get('id')
                if not gid: continue
                stops = []
                for s in el.iter(NS + 'stop'):
                    sty = {}
                    for decl in (s.get('style') or '').split(';'):
                        if ':' in decl:
                            k, v = decl.split(':', 1); sty[k.strip()] = v.strip()
                    col = color(sty.get('stop-color') or s.get('stop-color') or '#000')
                    op = num(sty.get('stop-opacity') or s.get('stop-opacity'), 1.0)
                    off = s.get('offset', '0')
                    off = num(off[:-1])/100.0 if str(off).endswith('%') else num(off)
                    stops.append((max(0.0, min(1.0, off)), col or [0, 0, 0], op))
                g[gid] = {'kind': tag, 'stops': stops, 'el': el,
                          'href': el.get(XLINK + 'href') or el.get('href')}
        # resolve xlink:href stop inheritance
        for gid, gd in g.items():
            if not gd['stops'] and gd['href']:
                src = g.get(gd['href'].lstrip('#'))
                if src: gd['stops'] = src['stops']
        return g

    def clip_subpaths(self, cid, m):
        """<clipPath id=cid> children -> subpaths in root user space"""
        node = None
        for e in self.root.iter(NS + 'clipPath'):
            if e.get('id') == cid:
                node = e; break
        if node is None:
            self.notes.append('clip-path -> #%s not found' % cid); return []
        cm = mmul(m, parse_transform(node.get('transform')))
        subs = []
        for kid in node:
            km = mmul(cm, parse_transform(kid.get('transform')))
            t = kid.tag.replace(NS, '')
            if   t == 'path':     sp = parse_path(kid.get('d'))
            elif t == 'rect':     sp = rect_subpaths(kid)
            elif t == 'circle':
                r = num(kid.get('r')); sp = ellipse_subpaths(num(kid.get('cx')), num(kid.get('cy')), r, r)
            elif t == 'ellipse':
                sp = ellipse_subpaths(num(kid.get('cx')), num(kid.get('cy')),
                                      num(kid.get('rx')), num(kid.get('ry')))
            elif t == 'polygon':  sp = points_subpaths(kid, True)
            elif t == 'polyline': sp = points_subpaths(kid, True)
            elif t == 'use':
                ref = (kid.get(XLINK + 'href') or kid.get('href') or '').lstrip('#')
                tgt = next((e for e in self.root.iter() if e.get('id') == ref), None)
                sp = parse_path(tgt.get('d')) if (tgt is not None and tgt.tag == NS + 'path') else []
            else:
                self.notes.append('clip shape <%s> unsupported' % t); continue
            subs.extend(transform_subpaths(sp, km))
        return subs

    def mask_payload(self, clips, pos):
        """clip subpath groups -> AE mask list, recentered to the layer origin.
        Shapes inside one clipPath union (Add); separate nested clipPaths
        intersect. AE masks are flat, so group 1 = Add, later groups = Intersect."""
        out = []
        for gi, grp in enumerate(clips):
            for sp in recenter(grp, pos[0], pos[1]):
                out.append({'v': sp['v'], 'i': sp['i'], 'o': sp['o'],
                            'mode': 2 if gi == 0 else 4})
        return out

    def uniq(self, base):
        base = re.sub(r'[^A-Za-z0-9_.-]+', '_', base).strip('_') or 'Layer'
        n = self.names.get(base, 0) + 1
        self.names[base] = n
        return base if n == 1 else '%s_%d' % (base, n)

    # ── paint ──
    def paint_args(self, st, m, tag):
        default_fill = '#000000' if tag != 'line' else 'none'
        fv = color(st.get('fill', default_fill))
        sv = color(st.get('stroke'))
        fo = num(st.get('fill-opacity'), 1.0) * num(st.get('opacity'), 1.0)
        so = num(st.get('stroke-opacity'), 1.0) * num(st.get('opacity'), 1.0)
        grad = None
        if isinstance(fv, tuple):                       # url(#gradient)
            grad = self.gradient_payload(fv[1], m)
            fv = grad['avg'] if grad else None
        if isinstance(sv, tuple):
            sv = None
        scale = avg_scale(m)
        sw = num(st.get('stroke-width'), 1.0) * scale if sv else 0.0
        cap = {'butt': 1, 'round': 2, 'square': 3}.get(st.get('stroke-linecap', 'butt'), 1)
        join = {'miter': 1, 'round': 2, 'bevel': 3}.get(st.get('stroke-linejoin', 'miter'), 1)
        dash = []
        raw = st.get('stroke-dasharray')
        if raw and raw.strip() not in ('none', ''):
            dash = [round(num(x)*scale, 4)
                    for x in re.split(r'[\s,]+', raw.strip()) if x not in ('', None)]
            if len(dash) % 2:            # odd count repeats to make dash/gap pairs
                dash = dash + dash
        return {'fill': fv, 'fillOpacity': round(fo*100, 2), 'stroke': sv,
                'strokeOpacity': round(so*100, 2), 'strokeWidth': round(sw, 4),
                'cap': cap, 'join': join, 'gradient': grad, 'dash': dash,
                'dashOffset': round(num(st.get('stroke-dashoffset'), 0.0)*scale, 4),
                'blend': BLEND.get(str(st.get('mix-blend-mode', '')).strip(), 0),
                'fillRule': 2 if str(st.get('fill-rule', '')).strip() == 'evenodd' else 1,
                'miter': num(st.get('stroke-miterlimit'), 4.0)}

    def gradient_payload(self, gid, m):
        gd = self.grads.get(gid)
        if not gd or not gd['stops']: return None
        el = gd['el']
        stops = sorted(gd['stops'], key=lambda s: s[0])
        avg = [sum(s[1][i] for s in stops)/len(stops) for i in range(3)]
        gt = mmul(m, parse_transform(el.get('gradientTransform')))
        if gd['kind'] == 'linearGradient':
            p0 = mapply(gt, num(el.get('x1'), 0.0), num(el.get('y1'), 0.0))
            p1 = mapply(gt, num(el.get('x2'), 1.0), num(el.get('y2'), 0.0))
            kind = 1
        else:
            cx, cy = num(el.get('cx'), 0.5), num(el.get('cy'), 0.5)
            r = num(el.get('r'), 0.5)
            p0 = mapply(gt, cx, cy)
            p1 = mapply(gt, cx + r, cy)
            kind = 2
        return {'type': kind,
                'start': [round(p0[0], 4), round(p0[1], 4)],
                'end':   [round(p1[0], 4), round(p1[1], 4)],
                'stops': [[round(o, 5), round(c[0], 5), round(c[1], 5), round(c[2], 5)]
                          for o, c, _a in stops],
                'alphas': [[round(o, 5), round(a, 5)] for o, _c, a in stops],
                'avg': [round(v, 5) for v in avg]}

    # ── emit ──
    def _raw(self, line):
        self.lines.append(('raw', line))

    def in_crop(self, x0, y0, x1, y1):
        """True if a bbox intersects the crop window (always True when uncropped)."""
        if not self.crop: return True
        cw, ch = self.crop[2], self.crop[3]
        # run() has already re-origined everything, so the window is 0,0..cw,ch
        return not (x1 < 0 or x0 > cw or y1 < 0 or y0 > ch)

    def emit_shape(self, name, subs, paint, clips=(), mergeable=False, group=None):
        if not subs: return
        xs = [v[0] for sp in subs for v in sp['v']]
        ys = [v[1] for sp in subs for v in sp['v']]
        if not self.in_crop(min(xs), min(ys), max(xs), max(ys)):
            self.culled += 1
            return
        self.lines.append(('shape', name, subs, paint, tuple(clips),
                           bool(mergeable and self.merge), group))

    def emit_text(self, name, el, st, m, clips=()):
        runs = []
        base_x, base_y = num(el.get('x')), num(el.get('y'))
        tsp = [t for t in el if t.tag == NS + 'tspan']
        if tsp:
            for t in tsp:
                s = ''.join(t.itertext())
                if not s.strip(): continue
                runs.append((num(t.get('x'), base_x), num(t.get('y'), base_y), s,
                             style_of(t, self.css, st)))
        else:
            s = ''.join(el.itertext())
            if s.strip(): runs.append((base_x, base_y, s, st))
        for idx, (tx, ty, s, ts) in enumerate(runs):
            px, py = mapply(m, tx, ty)
            if self.crop:
                # the anchor sits at one end of the run, so the box has to be
                # guessed: wide along the baseline, barely taller than the line.
                fs = num(ts.get('font-size'), 12) * abs(decompose(m)[4] or 1.0)
                pad_x = 40 + fs * 0.7 * (len(s) + 2)
                pad_y = 40 + fs * 1.5
                if not self.in_crop(px - pad_x, py - pad_y, px + pad_x, py + pad_y):
                    self.culled += 1
                    continue
            _e, _f, rot, sx, sy = decompose(m)
            size = num(ts.get('font-size'), 12) * abs(sy or 1.0)
            fill = color(ts.get('fill', '#000000'))
            if isinstance(fill, tuple): fill = self.gradient_payload(fill[1], m)
            if isinstance(fill, dict): fill = fill['avg']
            psname = postscript_font(ts.get('font-family'), ts.get('font-weight'),
                                     ts.get('font-style'))
            self.fonts_used.add(psname)
            nm = name if len(runs) == 1 else '%s_%d' % (name, idx + 1)
            track = num(ts.get('letter-spacing'), 0.0)
            if size: track = track / size * 1000.0      # px -> AE tracking units
            self._raw('  mkText(%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);' % (
                json.dumps(nm), json.dumps(s), json.dumps(psname),
                round(size, 4), json.dumps(fill or [0, 0, 0]),
                json.dumps([round(px, 4), round(py, 4)]),
                json.dumps(JUSTIFY.get(ts.get('text-anchor', 'start'), 'LEFT_JUSTIFY')),
                round(rot, 4),
                round(num(ts.get('opacity'), 1.0) * 100, 2),
                round(track, 2),
                json.dumps(BLEND.get(str(ts.get('mix-blend-mode', '')).strip(), 0)),
                json.dumps(self.mask_payload(clips, (px, py)), separators=(',', ':'))))

    def emit_image(self, name, el, m, clips=()):
        href = el.get(XLINK + 'href') or el.get('href') or ''
        w, h = num(el.get('width')), num(el.get('height'))
        mm = re.match(r'data:image/(\w+);base64,(.*)', href, re.S)
        if mm:
            ext = mm.group(1).replace('jpeg', 'jpg')
            fn = '%s_%s.%s' % (self.basename, re.sub(r'\W+', '_', name), ext)
            with open(os.path.join(self.outdir, fn), 'wb') as fh:
                fh.write(base64.b64decode(re.sub(r'\s', '', mm.group(2))))
            self.assets.append(fn)
        elif href:
            fn = os.path.basename(href)
        else:
            return
        _e, _f, rot, sx, sy = decompose(m)
        p = mapply(m, num(el.get('x')) + w/2.0, num(el.get('y')) + h/2.0)
        self._raw('  mkImage(%s, %s, %s, %s, %s, %s, %s);' % (
            json.dumps(name), json.dumps(fn),
            json.dumps([round(p[0], 4), round(p[1], 4)]),
            json.dumps([round(sx*100, 4), round(sy*100, 4)]),
            round(rot, 4), round(num(el.get('opacity'), 1.0)*100, 2),
            json.dumps(self.mask_payload(clips, (p[0], p[1])), separators=(',', ':'))))

    # ── tree walk ──
    def walk(self, el, m, inherited, clips=(), group=None):
        tag = el.tag.replace(NS, '')
        if tag in ('defs', 'clipPath', 'mask', 'style', 'title', 'desc',
                   'linearGradient', 'radialGradient', 'symbol', 'marker', 'filter',
                   'metadata', 'pattern'):
            return
        st = style_of(el, self.css, inherited)
        m = mmul(m, parse_transform(el.get('transform')))
        if st.get('display') == 'none': return

        # clip-path applies in the user space established by this element.
        # It can arrive as an attribute, inline style, OR a CSS class rule, and
        # it must NOT inherit to children -- so read it, then strip it.
        cp = el.get('clip-path') or st.get('clip-path') or ''
        cm_ = re.search(r'url\(#([^)]+)\)', cp)
        if not cm_:
            cm_ = re.search(r'clip-path\s*:\s*url\(#([^)]+)\)', el.get('style') or '')
        st.pop('clip-path', None)
        if cm_:
            got = self.clip_subpaths(cm_.group(1), m)
            if got:
                clips = tuple(clips) + (got,)
        if el.get('mask') or st.get('mask') or 'mask:' in (el.get('style') or ''):
            self.notes.append('<mask> not translated (use a track matte in AE)')
        st.pop('mask', None)

        if tag in ('g', 'svg', 'a', 'switch'):
            # a named group is a thing the designer drew as one thing; merging
            # must never reach across that boundary
            sub = el.get('id') or el.get('data-name') or group if tag == 'g' else group
            for kid in el:
                self.walk(kid, m, st, clips, sub)
            return

        if tag == 'use':
            ref = (el.get(XLINK + 'href') or el.get('href') or '').lstrip('#')
            target = next((e for e in self.root.iter() if e.get('id') == ref), None)
            if target is not None:
                um = mmul(m, (1, 0, 0, 1, num(el.get('x')), num(el.get('y'))))
                self.walk(target, um, st, clips, group)
            else:
                self.notes.append('use -> #%s not found' % ref)
            return

        name = self.uniq(el.get('id') or el.get('data-name') or tag)

        if tag == 'text':
            self.emit_text(name, el, st, m, clips); return
        if self.text_only:
            return                      # shapes come from AE's own SVG import
        if tag == 'image':
            self.emit_image(name, el, m, clips); return

        if   tag == 'path':     subs = parse_path(el.get('d'))
        elif tag == 'rect':     subs = rect_subpaths(el)
        elif tag == 'circle':
            r = num(el.get('r')); subs = ellipse_subpaths(num(el.get('cx')), num(el.get('cy')), r, r)
        elif tag == 'ellipse':
            subs = ellipse_subpaths(num(el.get('cx')), num(el.get('cy')),
                                    num(el.get('rx')), num(el.get('ry')))
        elif tag == 'line':
            subs = [{'v': [[num(el.get('x1')), num(el.get('y1'))],
                           [num(el.get('x2')), num(el.get('y2'))]],
                     'i': [[0.0, 0.0], [0.0, 0.0]], 'o': [[0.0, 0.0], [0.0, 0.0]],
                     'closed': False}]
        elif tag == 'polyline': subs = points_subpaths(el, False)
        elif tag == 'polygon':  subs = points_subpaths(el, True)
        else:
            if tag not in ('tspan',):
                self.skipped += 1
                self.notes.append('skipped <%s>' % tag)
            return
        if not subs: return
        # named artwork keeps its own layer unless the user opts in
        mergeable = self.merge_named or not (el.get('id') or el.get('data-name'))
        self.emit_shape(name, transform_subpaths(subs, m),
                        self.paint_args(st, m, tag), clips, mergeable, group)

    def run(self):
        vb = self.root.get('viewBox')
        if vb:
            p = [float(x) for x in re.split(r'[\s,]+', vb.strip()) if x]
            vx, vy, vw, vh = p[0], p[1], p[2], p[3]
        else:
            vx = vy = 0.0
            vw, vh = num(self.root.get('width'), 512), num(self.root.get('height'), 512)
        W = num(self.root.get('width'), vw) or vw
        H = num(self.root.get('height'), vh) or vh
        base = mmul((W/vw if vw else 1, 0, 0, H/vh if vh else 1, 0, 0), (1, 0, 0, 1, -vx, -vy))
        if self.crop:
            # shift the crop's top-left onto the comp origin. mmul(m, n) applies n
            # first, so this translate has to wrap base from the outside.
            base = mmul((1, 0, 0, 1, -self.crop[0], -self.crop[1]), base)
        self.walk(self.root, base, {}, ())
        if self.crop:
            return int(round(self.crop[2])), int(round(self.crop[3]))
        return int(round(W)), int(round(H))

    def read_outlines(self):
        """Turn confidently-matched runs of glyph outlines back into Text layers.

        Anything the matcher is unsure about is left exactly as it was, as shape
        layers -- a wrong character silently entering the comp is worse than an
        un-editable one.
        """
        import unoutline as UO
        if not UO.available():
            self.notes.append('--unoutline needs fontTools (pip install fonttools)')
            return

        shapes = [(i, r) for i, r in enumerate(self.lines) if r[0] == 'shape']
        if not shapes: return

        box = {}
        for i, r in shapes:
            xs = [v[0] for sp in r[2] for v in sp['v']]
            ys = [v[1] for sp in r[2] for v in sp['v']]
            box[i] = (min(xs), max(xs), min(ys), max(ys))

        # glyph-sized, and grouped so a colour change breaks the run
        cand = []
        for i, r in shapes:
            x0, x1, y0, y1 = box[i]
            w, h = x1 - x0, y1 - y0
            if 0.4 < h < 60 and 0 < w < 60:
                cand.append((x0, x1, y0, y1, json.dumps(r[3], sort_keys=True), i))
        runs = UO.group_runs(cand)
        if not runs: return

        fams = [st.get('font-family') for st in self.css.values() if st.get('font-family')]
        for t in self.root.iter(NS + 'text'):
            f = style_of(t, self.css, {}).get('font-family')
            if f: fams.append(f)
        paths = UO.find_faces(fams or ['Arial', 'Helvetica'])
        if not paths:
            self.notes.append('--unoutline found no matching font installed')
            return
        faces = []
        for fp in paths:
            try: faces.append(UO.Face(fp))
            except Exception as e: self.notes.append('font unreadable: %s (%s)' % (fp, e))
        if not faces: return

        by_index = dict(shapes)
        polys_of = lambda g: UO.flatten(by_index[g[5]][2])

        drop, insert = set(), {}
        for base, run in runs:
            try: got = UO.read_run(base, run, faces, polys_of)
            except Exception as e:
                self.notes.append('unoutline failed on a run: %s' % e); continue
            if not got: continue
            if not got['ok']:
                self.declined.append(got); continue

            first = min(g[5] for g in run)
            paint = by_index[first][3]
            fill = paint.get('fill') or [0, 0, 0]
            clips = by_index[first][4]
            name = self.uniq('text_from_outlines')
            insert[first] = '  mkText(%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);' % (
                json.dumps(name), json.dumps(got['text']), json.dumps(got['font']),
                round(got['size'], 4), json.dumps(fill),
                json.dumps([round(got['x'], 4), round(got['y'], 4)]),
                json.dumps('LEFT_JUSTIFY'), 0.0,
                round(paint.get('fillOpacity', 100.0), 2), round(got['track'], 2),
                json.dumps(paint.get('blend', 0)),
                json.dumps(self.mask_payload(clips, (got['x'], got['y'])),
                           separators=(',', ':')))
            got['name'] = name
            self.fonts_used.add(got['font'])
            self.recovered.append(got)
            for g in run: drop.add(g[5])

        if not drop: return
        out = []
        for i, rec in enumerate(self.lines):
            if i in insert: out.append(('raw', insert[i]))
            if i in drop: continue
            out.append(rec)
        self.lines = out

    def type_report(self):
        """Count live text against type that was outlined before it got here.

        Outlining throws the characters away at export time -- what arrives is
        plain vector, so nothing downstream can rebuild a Text layer from it.
        Worth saying out loud, because the comp looks fine until you try to
        retype something.
        """
        live = sum(1 for r in self.lines if r[0] == 'raw' and 'mkText(' in r[1])
        runs, paths, groups, buf = 0, 0, [], []

        def close():
            if buf: groups.append(list(buf)); del buf[:]

        for rec in self.lines:                      # group as --merge would,
            if rec[0] == 'raw':                     # whether or not it is on
                close(); continue
            if buf and rec[3] == buf[-1][3] and rec[4] == buf[-1][4]:
                buf.append(rec)
            else:
                close(); buf.append(rec)
        close()

        for g in groups:
            n = sum(len(rec[2]) for rec in g)
            if n < 4: continue
            xs = [v[0] for rec in g for sp in rec[2] for v in sp['v']]
            ys = [v[1] for rec in g for sp in rec[2] for v in sp['v']]
            w, h = max(xs)-min(xs), max(ys)-min(ys)
            # a line of type: many contours, much wider than tall, glyph-sized
            if h and h < 60 and w/h > 4 and 1 < w/n < 40:
                runs += 1
                paths += n
        return {'live': live, 'runs': runs, 'outlined': paths}

    # ── merge + format ────────────────────────────────────────────────
    def render(self):
        """Coalesce runs of adjacent same-paint shapes, then emit jsx lines.

        Only *adjacent* records merge, so stacking order is preserved exactly.
        Paint and clip-path must match; a merged layer carries every path as
        its own editable Path group inside one shape layer.
        """
        out, buf = [], []

        def flush():
            if not buf: return
            name = buf[0][1]
            subs = [sp for rec in buf for sp in rec[2]]
            paint, clips = buf[0][3], buf[0][4]
            if len(buf) > 1:
                self.merged += len(buf) - 1
                name = '%s_x%d' % (name, len(buf))
            ax, ay = bbox_center(subs)
            out.append('  mkPath(%s, %s, %s, %s, %s);' % (
                json.dumps(name), json.dumps([round(ax, 4), round(ay, 4)]),
                json.dumps(recenter(subs, ax, ay), separators=(',', ':')),
                json.dumps(paint, separators=(',', ':')),
                json.dumps(self.mask_payload(clips, (ax, ay)), separators=(',', ':'))))
            del buf[:]

        def bounds(rec):
            xs = [v[0] for sp in rec[2] for v in sp['v']]
            ys = [v[1] for sp in rec[2] for v in sp['v']]
            return min(xs), min(ys), max(xs), max(ys)

        def adjacent(a, b, factor=2.0):
            """Are these two close enough to be one object?

            Same fill is not enough: a row of icons all share a colour and sit
            next to each other in the file, and merging them welds separate
            artwork into one layer. Real runs (glyphs, grid lines) sit well under
            a gap of one element's own size; separate objects sit far above it.
            """
            ax0, ay0, ax1, ay1 = bounds(a)
            bx0, by0, bx1, by1 = bounds(b)
            dx = max(0.0, max(ax0, bx0) - min(ax1, bx1))
            dy = max(0.0, max(ay0, by0) - min(ay1, by1))
            gap = math.hypot(dx, dy)
            ref = max(ax1-ax0, ay1-ay0, bx1-bx0, by1-by0, 1e-6)
            return gap <= factor * ref

        for rec in self.lines:
            if rec[0] == 'raw':
                flush(); out.append(rec[1]); continue
            if buf and rec[5] and buf[-1][5] \
                    and rec[3] == buf[-1][3] and rec[4] == buf[-1][4] \
                    and rec[6] == buf[-1][6] \
                    and adjacent(buf[-1], rec):
                buf.append(rec)                      # same paint, group and place
            else:
                flush(); buf.append(rec)
        flush()
        return out

# ════════════════════════════════ jsx template ═══════════════════════════
TEMPLATE = r'''// @@TITLE@@ - built by SVGForge from @@SRC@@
// Native After Effects layers: real Text layers, real Shape layers.
// Run with:  File > Scripts > Run Script File...
(function () {
  var W = @@W@@, H = @@H@@, FPS = @@FPS@@, DUR = @@DUR@@;
  var ERRS = [], MADE = 0;
  app.beginUndoGroup("SVGForge: @@TITLE@@");
  var comp = app.project.items.addComp(@@TITLE_JS@@, W, H, 1, DUR, FPS);

  function guard(name, fn) {
    try { var r = fn(); MADE++; return r; }
    catch (e) { ERRS.push(name + "  ->  " + e.toString()); return null; }
  }
  function T(l) { return l.property("ADBE Transform Group"); }

  // clip-path -> real AE masks on the layer
  function applyMasks(l, masks, name) {
    if (!masks || !masks.length) return;
    try {
      var parade = l.property("ADBE Mask Parade");
      for (var i = 0; i < masks.length; i++) {
        var mk = parade.addProperty("ADBE Mask Atom");
        var sh = new Shape();
        sh.vertices = masks[i].v; sh.inTangents = masks[i].i;
        sh.outTangents = masks[i].o; sh.closed = true;
        mk.property("ADBE Mask Shape").setValue(sh);
        mk.property("ADBE Mask Mode").setValue(masks[i].mode);
      }
    } catch (me) { ERRS.push(name + "  ->  clip mask not applied: " + me.toString()); }
  }
  function applyBlend(l, blend, name) {
    if (!blend) return;
    try { l.blendingMode = blend; }
    catch (be) { ERRS.push(name + "  ->  blend mode not applied"); }
  }

  function applyPaint(c, p, name) {
    if (p.gradient) {
      var okGrad = false;
      try {
        var g = c.addProperty("ADBE Vector Graphic - G-Fill");
        g.property("ADBE Vector Grad Type").setValue(p.gradient.type);
        g.property("ADBE Vector Grad Start Pt").setValue(p.gradient.gStart);
        g.property("ADBE Vector Grad End Pt").setValue(p.gradient.gEnd);
        var gc = g.property("ADBE Vector Grad Colors");
        var data = [], st = p.gradient.stops, al = p.gradient.alphas, i;
        data.push(st.length);
        for (i = 0; i < st.length; i++) data = data.concat(st[i]);
        data.push(al.length);
        for (i = 0; i < al.length; i++) data = data.concat(al[i]);
        gc.setValue(data);
        okGrad = true;
      } catch (ge) {
        ERRS.push(name + "  ->  gradient fell back to solid: " + ge.toString());
      }
      if (!okGrad && p.fill) {
        var ff = c.addProperty("ADBE Vector Graphic - Fill");
        ff.property("ADBE Vector Fill Color").setValue(p.fill.concat([1]));
      }
    } else if (p.fill) {
      var f = c.addProperty("ADBE Vector Graphic - Fill");
      f.property("ADBE Vector Fill Color").setValue(p.fill.concat([1]));
      if (p.fillOpacity < 100) f.property("ADBE Vector Fill Opacity").setValue(p.fillOpacity);
      if (p.fillRule) { try { f.property("ADBE Vector Fill Rule").setValue(p.fillRule); } catch (fr) {} }
    }
    if (p.stroke && p.strokeWidth > 0) {
      var s = c.addProperty("ADBE Vector Graphic - Stroke");
      s.property("ADBE Vector Stroke Color").setValue(p.stroke.concat([1]));
      s.property("ADBE Vector Stroke Width").setValue(p.strokeWidth);
      if (p.strokeOpacity < 100) s.property("ADBE Vector Stroke Opacity").setValue(p.strokeOpacity);
      try {
        s.property("ADBE Vector Stroke Line Cap").setValue(p.cap);
        s.property("ADBE Vector Stroke Line Join").setValue(p.join);
        if (p.miter) s.property("ADBE Vector Stroke Miter Limit").setValue(p.miter);
      } catch (ce) {}
      if (p.dash && p.dash.length) {
        try {
          var dg = s.property("ADBE Vector Stroke Dashes");
          for (var di = 0; di < p.dash.length; di++) {
            var slot = dg.addProperty(di % 2 ? "ADBE Vector Stroke Gap " + Math.ceil((di + 1) / 2)
                                             : "ADBE Vector Stroke Dash " + (di / 2 + 1));
            slot.setValue(p.dash[di]);
          }
          if (p.dashOffset) dg.addProperty("ADBE Vector Stroke Offset").setValue(p.dashOffset);
        } catch (de) {
          ERRS.push(name + "  ->  dashes not applied: " + de.toString());
        }
      }
    }
  }

  function mkPath(name, pos, subs, paint, masks) {
    return guard(name, function () {
      var l = comp.layers.addShape();
      l.name = name;
      T(l).property("ADBE Anchor Point").setValue([0, 0]);
      T(l).property("ADBE Position").setValue(pos);
      var c = l.property("ADBE Root Vectors Group");
      for (var i = 0; i < subs.length; i++) {
        var sh = new Shape();
        sh.vertices = subs[i].v;
        sh.inTangents = subs[i].i;
        sh.outTangents = subs[i].o;
        sh.closed = subs[i].closed;
        c.addProperty("ADBE Vector Shape - Group")
         .property("ADBE Vector Shape").setValue(sh);
      }
      if (paint.gradient) {
        paint.gradient.gStart = [paint.gradient.start[0] - pos[0], paint.gradient.start[1] - pos[1]];
        paint.gradient.gEnd   = [paint.gradient.end[0]   - pos[0], paint.gradient.end[1]   - pos[1]];
      }
      applyPaint(c, paint, name);
      applyMasks(l, masks, name);
      applyBlend(l, paint.blend, name);
      return l;
    });
  }

  function mkText(name, str, font, size, col, pos, just, rot, opacity, tracking, blend, masks) {
    return guard(name, function () {
      var l = comp.layers.addText(str);
      l.name = name;
      var pr = l.property("ADBE Text Properties").property("ADBE Text Document");
      var d = pr.value;
      d.fontSize = size;
      d.applyFill = true; d.fillColor = col; d.applyStroke = false;
      try { d.justification = ParagraphJustification[just]; } catch (je) {}
      try { d.font = font; }
      catch (fe) { ERRS.push(name + "  ->  font '" + font + "' unavailable, used default"); }
      if (tracking) { try { d.tracking = tracking; } catch (te) {} }
      pr.setValue(d);
      T(l).property("ADBE Position").setValue(pos);
      if (rot) T(l).property("ADBE Rotate Z").setValue(rot);
      if (opacity < 100) T(l).property("ADBE Opacity").setValue(opacity);
      applyMasks(l, masks, name);
      applyBlend(l, blend, name);
      return l;
    });
  }

  function mkImage(name, file, pos, scale, rot, opacity, masks) {
    return guard(name, function () {
      var base = "";
      try { base = new File($.fileName).parent.fsName; } catch (pe) { base = ""; }
      var f = new File(base + "/" + file);
      if (!f.exists) throw new Error(file + " not found beside the script (looked in: " + base + ")");
      var l = comp.layers.add(app.project.importFile(new ImportOptions(f)));
      l.name = name;
      T(l).property("ADBE Position").setValue(pos);
      T(l).property("ADBE Scale").setValue(scale);
      if (rot) T(l).property("ADBE Rotate Z").setValue(rot);
      if (opacity < 100) T(l).property("ADBE Opacity").setValue(opacity);
      applyMasks(l, masks, name);
      return l;
    });
  }

@@BODY@@

  comp.openInViewer();
  app.endUndoGroup();
  if (ERRS.length) {
    var msg = @@TITLE_JS@@ + ": built " + MADE + " layers, " + ERRS.length + " problem(s):\n\n";
    for (var i = 0; i < Math.min(ERRS.length, 15); i++) msg += ERRS[i] + "\n";
    if (ERRS.length > 15) msg += "...and " + (ERRS.length - 15) + " more.";
    alert(msg);
  } else {
    alert(@@TITLE_JS@@ + ": built " + comp.numLayers + " native layers. No errors.");
  }
})();
'''

def base_matrix(root):
    """viewBox -> output pixel space, same mapping Compiler.run uses."""
    vb = root.get('viewBox')
    if vb:
        p = [float(x) for x in re.split(r'[\s,]+', vb.strip()) if x]
        vx, vy, vw, vh = p[0], p[1], p[2], p[3]
    else:
        vx = vy = 0.0
        vw, vh = num(root.get('width'), 512), num(root.get('height'), 512)
    W = num(root.get('width'), vw) or vw
    H = num(root.get('height'), vh) or vh
    return mmul((W/vw if vw else 1, 0, 0, H/vh if vh else 1, 0, 0),
                (1, 0, 0, 1, -vx, -vy)), int(round(W)), int(round(H))


def detect_frames(root, min_frac=0.15):
    """Find the backplate rects that act as scene frames.

    Illustrator lays several screens out across one canvas, each sitting on a
    big background rect.  Take every rect, drop the small ones, then drop any
    that is wholly contained in a bigger one -- panels inside a screen.  What
    survives is one rect per screen.
    """
    m0, _, _ = base_matrix(root)
    rects = []

    def walk(el, m):
        tag = el.tag.replace(NS, '')
        if tag in ('defs', 'clipPath', 'mask', 'symbol', 'pattern', 'marker', 'filter'):
            return
        m = mmul(m, parse_transform(el.get('transform')))
        if tag == 'rect':
            subs = rect_subpaths(el)
            if subs:
                t = transform_subpaths(subs, m)
                xs = [v[0] for sp in t for v in sp['v']]
                ys = [v[1] for sp in t for v in sp['v']]
                rects.append((min(xs), min(ys), max(xs), max(ys)))
        for kid in el:
            walk(kid, m)

    walk(root, m0)
    if not rects: return []
    area = lambda r: (r[2]-r[0]) * (r[3]-r[1])
    big = max(area(r) for r in rects)
    # Relative size alone is not enough. In a chart drawn entirely from paths the
    # biggest rect can be an 18x18 legend swatch, and every swatch then clears the
    # bar and gets promoted to a screen. A screen also has to be a real fraction
    # of the page.
    _, W, H = base_matrix(root)
    page = float(W) * float(H) or big
    cand = [r for r in rects
            if area(r) >= big * min_frac and area(r) >= page * 0.08]

    def inside(a, b, tol=2.0):          # a contained in b
        return (a[0] >= b[0]-tol and a[1] >= b[1]-tol
                and a[2] <= b[2]+tol and a[3] <= b[3]+tol and area(a) < area(b))

    frames = [r for r in cand if not any(inside(r, o) for o in cand)]
    # de-dupe exact repeats, then read top-to-bottom, left-to-right
    seen, uniq = set(), []
    for r in frames:
        k = tuple(round(v) for v in r)
        if k not in seen:
            seen.add(k); uniq.append(r)
    uniq.sort(key=lambda r: (round(r[1]), round(r[0])))
    return [(r[0], r[1], r[2]-r[0], r[3]-r[1]) for r in uniq]


def element_boxes(root):
    """Placed bbox of every drawable element, in output pixel space."""
    m0, _, _ = base_matrix(root)
    out = []

    def walk(el, m):
        tag = el.tag.replace(NS, '')
        if tag in ('defs', 'clipPath', 'mask', 'symbol', 'pattern', 'marker',
                   'filter', 'style', 'title', 'desc'):
            return
        m = mmul(m, parse_transform(el.get('transform')))
        subs = None
        try:
            if   tag == 'path':     subs = parse_path(el.get('d'))
            elif tag == 'rect':     subs = rect_subpaths(el)
            elif tag == 'circle':
                r = num(el.get('r'))
                subs = ellipse_subpaths(num(el.get('cx')), num(el.get('cy')), r, r)
            elif tag == 'ellipse':
                subs = ellipse_subpaths(num(el.get('cx')), num(el.get('cy')),
                                        num(el.get('rx')), num(el.get('ry')))
            elif tag in ('polyline', 'polygon'):
                subs = points_subpaths(el, tag == 'polygon')
            elif tag == 'line':
                subs = [{'v': [[num(el.get('x1')), num(el.get('y1'))],
                               [num(el.get('x2')), num(el.get('y2'))]]}]
            elif tag in ('text', 'image'):
                x, y = num(el.get('x')), num(el.get('y'))
                w, h = num(el.get('width')), num(el.get('height'))
                subs = [{'v': [[x, y], [x + w, y + h]]}]
        except Exception:
            subs = None
        if subs:
            t = transform_subpaths([{'v': sp['v'],
                                     'i': sp.get('i') or [[0.0, 0.0]] * len(sp['v']),
                                     'o': sp.get('o') or [[0.0, 0.0]] * len(sp['v']),
                                     'closed': sp.get('closed', False)} for sp in subs], m)
            xs = [v[0] for sp in t for v in sp['v']]
            ys = [v[1] for sp in t for v in sp['v']]
            if xs: out.append((min(xs), min(ys), max(xs), max(ys)))
        for kid in el:
            walk(kid, m)

    walk(root, m0)
    return out


def cover_frames(root, min_frac=0.15, pad=24.0, grid=250.0):
    """Every screen on the canvas, so --frames never silently drops artwork.

    Backplate rects find most screens, but not all of them have one -- a screen
    drawn straight onto the canvas has no background rect to find. So: detect
    the backplates, see what artwork that leaves uncovered, and cluster the
    leftovers into screens of their own.

    Returns [(x, y, w, h, inferred)], inferred=True for a clustered leftover.
    """
    frames = [(x, y, w, h, False) for x, y, w, h in detect_frames(root, min_frac)]
    boxes = element_boxes(root)

    def covered(b):
        return any(not (b[2] < x or b[0] > x + w or b[3] < y or b[1] > y + h)
                   for x, y, w, h, _ in frames)

    left = [b for b in boxes if not covered(b)]
    if not left:
        return frames, 0

    cells = {}
    for b in left:
        for gx in range(int(b[0] // grid), int(b[2] // grid) + 1):
            for gy in range(int(b[1] // grid), int(b[3] // grid) + 1):
                cells.setdefault((gx, gy), []).append(b)

    seen, clusters = set(), []
    for key in list(cells):
        if key in seen: continue
        stack, grp = [key], []
        while stack:
            c = stack.pop()
            if c in seen or c not in cells: continue
            seen.add(c); grp.extend(cells[c])
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    stack.append((c[0] + dx, c[1] + dy))
        if grp: clusters.append(grp)

    # Cells being non-adjacent does not make two clusters separate artwork: a
    # chart body can straddle a gap and still enclose its own legend swatches.
    # So fold together any clusters whose bounding boxes overlap.
    boxes_of = lambda g: (min(b[0] for b in g), min(b[1] for b in g),
                          max(b[2] for b in g), max(b[3] for b in g))
    merged = True
    while merged and len(clusters) > 1:
        merged = False
        bbs = [boxes_of(g) for g in clusters]
        for i in range(len(clusters)):
            for j in range(i + 1, len(clusters)):
                a_, b_ = bbs[i], bbs[j]
                if not (a_[2] < b_[0] or a_[0] > b_[2] or a_[3] < b_[1] or a_[1] > b_[3]):
                    clusters[i] = clusters[i] + clusters[j]
                    del clusters[j]
                    merged = True
                    break
            if merged: break

    clusters.sort(key=lambda g: -((boxes_of(g)[2] - boxes_of(g)[0]) *
                                  (boxes_of(g)[3] - boxes_of(g)[1])))
    area = lambda f: f[2] * f[3]
    ref = max([area(f) for f in frames] or
              [(boxes_of(clusters[0])[2] - boxes_of(clusters[0])[0]) *
               (boxes_of(clusters[0])[3] - boxes_of(clusters[0])[1])] or [1.0])

    stray, small = 0, []
    for grp in clusters:
        if len(grp) < 3:
            stray += len(grp); continue
        x0, y0, x1, y1 = boxes_of(grp)
        if (x1 - x0) * (y1 - y0) < 0.05 * ref and frames:
            small.append((x0, y0, x1, y1))       # a scrap, not a screen
            continue
        frames.append((x0 - pad, y0 - pad, x1 - x0 + 2*pad, y1 - y0 + 2*pad, True))

    # A scrap joins the nearest INFERRED screen, whose bounds were guessed anyway.
    # It must never stretch a backplate: that rectangle is the size the screen was
    # actually designed at, and growing it would change the comp you animate in.
    for x0, y0, x1, y1 in small:
        cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
        def reach(i):
            fx, fy, fw, fh, _ = frames[i]
            dx = max(0.0, max(fx, x0) - min(fx + fw, x1))
            dy = max(0.0, max(fy, y0) - min(fy + fh, y1))
            return math.hypot(dx, dy), max(250.0, 0.5 * max(fw, fh))

        # near an inferred screen -> join it; otherwise stand alone, because
        # dragging a far-off scrap in would stretch that screen across the page
        opts = [i for i, f in enumerate(frames)
                if f[4] and reach(i)[0] <= reach(i)[1]]
        if not opts:
            frames.append((x0 - pad, y0 - pad, x1 - x0 + 2*pad, y1 - y0 + 2*pad, True))
            continue
        k = min(opts, key=lambda i: reach(i)[0])
        fx, fy, fw, fh, inf = frames[k]
        nx0, ny0 = min(fx, x0 - pad), min(fy, y0 - pad)
        nx1, ny1 = max(fx + fw, x1 + pad), max(fy + fh, y1 + pad)
        frames[k] = (nx0, ny0, nx1 - nx0, ny1 - ny0, inf)

    frames.sort(key=lambda f: (round(f[1]), round(f[0])))
    return frames, stray


def convert(svg_path, out_path=None, name=None, fps=30, dur=10, text_only=False,
            crop=None, merge=False, merge_named=False, unoutline=False):
    tree = ET.parse(svg_path)
    root = tree.getroot()
    base = os.path.splitext(os.path.basename(svg_path))[0]
    name = name or base
    out_path = out_path or os.path.join(os.path.dirname(os.path.abspath(svg_path)),
                                        'Build_%s.jsx' % re.sub(r'\W+', '_', base))
    outdir = os.path.dirname(os.path.abspath(out_path))
    os.makedirs(outdir, exist_ok=True)
    c = Compiler(root, outdir, re.sub(r'\W+', '_', base), text_only=text_only,
                 crop=crop, merge=merge, merge_named=merge_named, unoutline=unoutline)
    w, h = c.run()
    if unoutline and not text_only:
        c.read_outlines()
    tr = c.type_report()
    body = c.render()
    jsx = TEMPLATE
    for tok, val in (('@@TITLE@@', name.replace('"', "'")),
                     ('@@TITLE_JS@@', json.dumps(name)),
                     ('@@SRC@@', os.path.basename(svg_path)),
                     ('@@W@@', str(w)), ('@@H@@', str(h)),
                     ('@@FPS@@', str(fps)), ('@@DUR@@', str(dur)),
                     ('@@BODY@@', '\n'.join(body))):
        jsx = jsx.replace(tok, val)
    missing = []
    if c.fonts_used:
        try:
            import unoutline as UO
            have = UO.installed_postscript_names()
            if have:
                missing = sorted(f for f in c.fonts_used if f not in have)
        except Exception:
            pass
    with open(out_path, 'w', encoding='utf-8') as fh:
        fh.write(jsx)
    return {'jsx': out_path, 'w': w, 'h': h, 'layers': len(body),
            'assets': c.assets, 'notes': c.notes, 'skipped': c.skipped,
            'culled': c.culled, 'merged': c.merged, 'type': tr,
            'recovered': c.recovered, 'declined': c.declined,
            'fonts': sorted(c.fonts_used), 'missing_fonts': missing}

def main():
    ap = argparse.ArgumentParser(
        description='Compile SVG artwork into After Effects build scripts that '
                    'create native, editable Text and Shape layers.')
    ap.add_argument('svg', nargs='+', help='one or more .svg files, or folders of them')
    ap.add_argument('-o', '--out', help='output .jsx path')
    ap.add_argument('--name', help='comp name (default: svg filename)')
    ap.add_argument('--fps', type=float, default=30)
    ap.add_argument('--dur', type=float, default=10)
    ap.add_argument('--text-only', action='store_true',
                    help="emit ONLY the text layers. Use when you let After Effects "
                         "import the SVG natively for shapes (AE 26.0+ drops SVG text "
                         "entirely) and just need real, editable text layers on top.")
    ap.add_argument('--crop', metavar='X,Y,W,H',
                    help='build only the artwork inside this rectangle, and size the '
                         'comp to it. Everything outside is left out of the comp '
                         'entirely rather than parked offscreen.')
    ap.add_argument('--frames', action='store_true',
                    help='detect each screen on the canvas and build one comp per '
                         'screen, instead of one comp holding all of them.')
    ap.add_argument('--inspect', action='store_true',
                    help='report the screens found on the canvas and what each would '
                         'cost in layers, then exit without writing anything.')
    ap.add_argument('--frame-min', type=float, default=0.15, metavar='FRAC',
                    help='a backplate must be at least this fraction of the largest '
                         'one to count as a screen (default 0.15)')
    ap.add_argument('--merge', action='store_true',
                    help='collapse neighbouring paths that share a fill and stroke '
                         'into ONE shape layer holding many editable paths. Cuts layer '
                         'count hard on Illustrator exports. Merged paths share a '
                         'transform, so use it for static detail, not for artwork you '
                         'need to animate piece by piece.')
    ap.add_argument('--unoutline', action='store_true',
                    help='read outlined type back into real, editable Text layers by '
                         'matching each glyph against the installed font. Only runs the '
                         'matcher is confident about are converted; the rest stay as '
                         'shape layers. Needs fontTools and the font itself installed.')
    ap.add_argument('--merge-named', action='store_true',
                    help='also merge elements that have an id/data-name. Off by '
                         'default so named artwork keeps its own layer.')
    a = ap.parse_args()

    crop = None
    if a.crop:
        try:
            crop = tuple(float(v) for v in re.split(r'[,\s]+', a.crop.strip()))
            if len(crop) != 4: raise ValueError
        except ValueError:
            print('ERROR: --crop wants X,Y,W,H e.g. --crop 0,0,2048,1096', file=sys.stderr)
            return 2
    if crop and a.frames:
        print('ERROR: --crop and --frames both choose the region; pick one', file=sys.stderr)
        return 2

    targets = []
    for item in a.svg:
        if os.path.isdir(item):
            found = sorted(f for f in os.listdir(item) if f.lower().endswith('.svg'))
            if not found:
                print('WARN: no .svg files in %s' % item, file=sys.stderr)
            targets.extend(os.path.join(item, f) for f in found)
        elif os.path.exists(item):
            targets.append(item)
        else:
            print('ERROR: no such file: %s' % item, file=sys.stderr)
            return 2
    if not targets:
        print('ERROR: nothing to convert', file=sys.stderr); return 2
    if len(targets) > 1 and (a.out or a.name):
        print('ERROR: -o/--name apply to a single file; drop them for batch mode',
              file=sys.stderr)
        return 2

    # ── --inspect: report the canvas layout, write nothing ──
    if a.inspect:
        for svg in targets:
            root = ET.parse(svg).getroot()
            _, W, H = base_matrix(root)
            frames, stray = cover_frames(root, a.frame_min)
            print('%s\n   viewBox comp would be %dx%d' % (svg, W, H))
            if not frames:
                print('   nothing to split on')
                continue
            for i, (x, y, w, h, inf) in enumerate(frames, 1):
                off = '' if (x >= -1 and y >= -1 and x+w <= W+1 and y+h <= H+1) \
                      else '  << outside the viewBox'
                print('   screen %2d: %5dx%-5d at (%6d,%6d)%s%s'
                      % (i, round(w), round(h), round(x), round(y),
                         '  [inferred]' if inf else '', off))
            n_inf = sum(1 for f in frames if f[4])
            if n_inf:
                print('   %d of those have no backplate rect - the region was inferred '
                      'from where' % n_inf)
                print('   the artwork actually sits, so nothing gets left out of every '
                      'comp.')
            if stray:
                print('   %d stray element(s) too scattered to place - they will be '
                      'left out' % stray)
            print('   --frames would build %d comps; --crop takes any of the '
                  'rectangles above' % len(frames))
        return 0

    fails = 0
    jobs = []                       # (svg, crop, name_suffix)
    for svg in targets:
        if a.frames:
            try:
                frames, stray = cover_frames(ET.parse(svg).getroot(), a.frame_min)
                if stray:
                    print('WARN %s: %d stray element(s) belong to no screen and are '
                          'not in any comp' % (svg, stray), file=sys.stderr)
            except Exception as e:
                print('FAIL %s\n   %s: %s' % (svg, type(e).__name__, e), file=sys.stderr)
                fails += 1
                continue
            if not frames:
                print('WARN %s: no screens detected, building whole canvas' % svg,
                      file=sys.stderr)
                jobs.append((svg, None, ''))
            else:
                for i, f in enumerate(frames, 1):
                    jobs.append((svg, f[:4], '_Scene%02d' % i))
        else:
            jobs.append((svg, crop, ''))

    if len(jobs) > 1 and (a.out or a.name):
        print('ERROR: -o/--name apply to a single comp; drop them when building '
              'several', file=sys.stderr)
        return 2

    for svg, region, suffix in jobs:
        base = os.path.splitext(os.path.basename(svg))[0]
        name = a.name or (re.sub(r'\W+', '_', base) + suffix)
        out = a.out or os.path.join(os.path.dirname(os.path.abspath(svg)),
                                    'Build_%s%s.jsx' % (re.sub(r'\W+', '_', base), suffix))
        try:
            r = convert(svg, out, name, a.fps, a.dur, a.text_only,
                        crop=region, merge=a.merge, merge_named=a.merge_named,
                        unoutline=a.unoutline)
        except ET.ParseError as e:
            print('FAIL %s\n   not valid XML/SVG: %s' % (svg, e), file=sys.stderr)
            fails += 1
            continue
        except Exception as e:
            print('FAIL %s\n   %s: %s' % (svg, type(e).__name__, e), file=sys.stderr)
            fails += 1
            continue
        print('OK %s' % r['jsx'])
        extra = ''
        if r.get('merged'):  extra += ', %d merged away' % r['merged']
        if r.get('culled'):  extra += ', %d outside the crop dropped' % r['culled']
        print('   comp %dx%d, %d layers%s%s' % (r['w'], r['h'], r['layers'], extra,
              '  (text only)' if a.text_only else ''))
        if r.get('missing_fonts'):
            print('   MISSING FONT: %s' % ', '.join(r['missing_fonts']))
            print('         not installed on this machine - After Effects will flag '
                  'those Text layers')
            print('         and substitute, which shifts the type. Install the font, '
                  'or restyle in AE.')
        rec, dec = r.get('recovered') or [], r.get('declined') or []
        if rec:
            fonts = sorted(set(x['font'] for x in rec))
            print('   un-outlined %d run%s -> %s' % (len(rec), '' if len(rec) == 1 else 's',
                                                     ', '.join(fonts)))
            for x in rec[:6]:
                print('      %.2f  %.1fpx  %r' % (x['score'], x['size'], x['text'][:62]))
            if len(rec) > 6:
                print('      ... and %d more' % (len(rec) - 6))
            print('      read back from outlines - proofread before you trust it')
        if dec:
            print('   %d run%s below confidence, left as shape layers' % (
                  len(dec), '' if len(dec) == 1 else 's'))
            for x in dec[:3]:
                print('      %.2f  %r' % (x['score'], x['text'][:52]))
        t = r.get('type') or {}
        if t.get('runs') and not rec:
            print('   type: %d live text layer%s, but ~%d paths across %d run%s are '
                  'OUTLINED type' % (t['live'], '' if t['live'] == 1 else 's',
                                     t['outlined'], t['runs'],
                                     '' if t['runs'] == 1 else 's'))
            print('         outlined type cannot become Text layers - the characters '
                  'were discarded')
            print('         at export. Re-export with text left live to get editable '
                  'text for those.')
        for fn in r['assets']:
            print('   asset: %s  (keep beside the .jsx)' % fn)
        seen = {}
        for n in r['notes']:
            seen[n] = seen.get(n, 0) + 1
        for n, k in seen.items():
            print('   note: %s%s' % (n, (' x%d' % k) if k > 1 else ''))
    if len(jobs) > 1:
        print('\n%d of %d comps built.' % (len(jobs) - fails, len(jobs)))
    return 1 if fails else 0

if __name__ == '__main__':
    sys.exit(main())
