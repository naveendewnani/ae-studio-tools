# SVGForge

Turns an SVG into an After Effects comp of native, editable layers: real text layers you can retype and real shape layers with editable paths. It needs Python 3 and no other software.

It is not related to the commercial SVG2AE script sold on aescripts.com.

## In the panel

Open the SVGForge tab in Studio Tools, then choose an SVG, set the name, frame rate and duration, and press Build Comp.

In After Effects, Preferences > Scripting & Expressions > Allow Scripts to Write Files and Access Network must be on.

Keep `svgforge.py` beside `SVGForge_Panel.jsx`. If you move it, press Converter and point at it once.

## From the command line

    python3 svgforge.py artwork.svg
    python3 svgforge.py artwork.svg --name "My Comp" --fps 24 --dur 6
    python3 svgforge.py logos/                 # a whole folder
    python3 svgforge.py a.svg b.svg c.svg      # several files

Then choose File > Scripts > Run Script File in After Effects and pick the `.jsx` it wrote. If it also wrote `*_image.png` files, keep them next to the `.jsx`.

### `--text-only`

After Effects 26 and later import SVG shapes natively but drop all text. Import the SVG natively for shapes and gradients, then run this to lay real text layers on top. It is also a checkbox in the panel.

### `--frames`: one comp per screen

Illustrator can put several screens on one canvas, and a plain conversion builds the extra ones as layers parked outside the comp. `--frames` finds each screen and builds its own comp for it. `--inspect` shows what it found without building anything:

    python3 svgforge.py art.svg --inspect

Screens are found from their background rectangles. Artwork with no background is grouped into screens of its own and marked `[inferred]`. To choose the area yourself, use `--crop X,Y,W,H`.

### `--merge`: many paths in one shape layer

Large Illustrator exports can turn into thousands of layers, which After Effects struggles with. `--merge` puts neighbouring paths that share a fill and stroke into one shape layer, with each path still editable. One real file went from 3389 layers to 271, and to 90, 67 and 48 across three comps with `--frames` as well.

Merged paths share one transform, so use it for artwork you don't plan to animate piece by piece. Paths in differently named groups never merge, and neither does anything with an `id` or `data-name` unless you add `--merge-named`.

To pull a merged layer apart later, select it and press Split Selected in the panel.

### `--unoutline`: outlined type back into text

If type was exported as outlines, this compares the shapes with the fonts installed on your Mac and rebuilds confident matches as text layers. Anything uncertain stays a shape.

    pip3 install --user fonttools
    python3 svgforge.py art.svg --frames --merge --unoutline

It is a reconstruction, so proofread the result. The font has to be installed, `I` and `l` can be confused in fonts like Arial, and tight spacing can lose a word space. Exporting again with live text is always better if you can.

## What it handles

| | |
|---|---|
| Shapes | `path` `rect` `circle` `ellipse` `line` `polyline` `polygon` |
| Path data | all commands, absolute and relative, including true elliptical arcs |
| Transforms | `translate` `scale` `rotate` `skewX` `skewY` `matrix`, nested |
| Clipping | `clipPath` becomes After Effects masks |
| Text | `tspan` runs, `text-anchor`, letter spacing as tracking |
| Paint | fills, strokes, `fill-rule="evenodd"`, nested opacity |
| Strokes | width, caps, joins, miter limit, dashes |
| Blend modes | `mix-blend-mode` becomes the layer's blend mode |
| Gradients | linear and radial |
| Images | embedded images are saved as PNG and imported |
| Styling | `<style>` classes, inline styles, attributes, inheritance |
| Reuse | `<use>` references |

If one element can't be built, the rest still are, and a message at the end lists what failed.

## Known limits

- `<mask>` is not translated. It is flagged in the notes, so you can use a track matte.
- SVG filters such as blur and drop shadow are not translated.
- Complex nested clipping is approximated.
- Skewed groups are exact, but skewed text is approximate.
- If After Effects rejects a gradient's colours, the fill uses their average and the report says so.
