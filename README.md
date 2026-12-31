# Studio Tools for After Effects

One dockable panel with eleven tools for motion designers. Each tool is a tab. Most of them build a rig you can keep editing: the settings sit on a null as effect controls, so you can change or keyframe anything afterwards.

![The Studio Tools panel in After Effects 2027, on the Carousel tab](images/panel.png)

Here is Carousel on eight plain solids, with the Ring style and default settings:

![Eight coloured cards burst out from the centre and turn on a ring](images/carousel.gif)

## The tools

| Tab | What it does |
|---|---|
| Null Parent | Makes a null over the selected layers, trimmed to them, with everything parented to it. Existing parent links inside the selection are kept. |
| Carousel | Puts cards on an orbit, ring, wheel, sphere, spiral, line or grid, with an intro. Can circle a headline. |
| Crop | Crops a layer with rounded corners using keyframeable controls, including zoom and pan inside the crop. |
| Stack | Animates a pile of cards you have already laid out: deal in, drop and settle, shuffle, float. Cards end exactly where you placed them. |
| Dots | Shrinks screens into dots that land on a turning ring, with 13 moves to pick from, then opens the dots back into a screen. |
| Line | Closes a scene into a thin line, then a logo rises from behind it. |
| Match Cut | Zooms a whole scene into one object, cuts at top speed, and lets the object settle in the next shot. |
| Drift | Adds a slow zoom over the work area with one adjustment layer. Touches nothing else. |
| Retime | Makes selected animation faster, slower, tighter or looser by moving its real keyframes. Reset puts the original timing back. |
| AnimKit | Number animations: count up and rolling digits. |
| SVGForge | Builds an SVG as native text and shape layers. [Its own guide](tools/svgforge/README.md) covers the options. |

The comment at the top of each tool's `.jsx` file explains how to use it and lists its controls.

## Install

1. Download this repository (Code, then Download ZIP) and unzip it somewhere it can stay, such as your Documents folder.
2. In After Effects, choose File > Scripts > Install ScriptUI Panel and pick `Studio Tools.jsx`.
3. Restart After Effects and open Window > Studio Tools.jsx.
4. The first time, press the Locate button and pick `StudioTools_Panel.jsx` in the `tools` folder you unzipped. Then close the panel and open it again.

To try it without installing, choose File > Scripts > Run Script File and pick `Studio Tools.jsx`. It opens as a floating window.

To update, replace the folder with a newer download, then close and reopen the panel.

## What it has been tested on

The whole panel has been loaded in After Effects 2027 on macOS. Windows has not been tested. SVGForge needs Python 3 and currently looks for it in the usual Mac locations, so expect that tab not to work on Windows yet. If you try it there, please open an issue and say what happened.

## Changing or adding a tool

Each tool is one file in its own folder, and `tools/StudioTools_Panel.jsx` has a short list of them with instructions for adding another. Press Reload to see your edits without restarting.

Dots, Drift, Line and Match Cut have tests that press the real buttons against a small stand-in for After Effects. They need Node and nothing else:

    node tools/dots/dots_test.js

After Effects runs panel code on an old version of JavaScript (ES3), and Node will not warn you about it. Avoid `let`, arrow functions, `map`, `forEach`, `JSON`, trailing commas, reserved words as names, and long `a ? b : c ? d : e` chains. Code inside expression strings runs on the modern engine and can use newer syntax.

Bug reports and pull requests are welcome. For a bug, include your After Effects version, the tab, and the message shown in the panel.

## Licence

MIT. See [LICENSE](LICENSE).
