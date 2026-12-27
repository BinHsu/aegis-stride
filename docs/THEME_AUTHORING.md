# Build a private chapter pack

Create one UTF-8 file at `themes/local/<slug>/pack.json`. Start with the
[public example](../themes/public/cyber-three-pigs/pack.json). Run
`npm run validate:themes`, then restart `npm run dev` and select your title.
The [parser](../src/themes/schema.ts) also checks data at load time.

To try a JSON file without restarting, use **Open private pack**. The picker
validates in memory, uses procedural parts instead of loading sibling files
and forgets imported packs on reload. Use a unique ID. To test a subpath,
run `APP_BASE=/aegis-stride/ npm run build` and preview with the same base.

## Agent prompt

> Create an original private theme about **a moonlit orchard race**. Read
> docs/THEME_AUTHORING.md and the public pack. Choose a fresh lowercase slug.
> Write only themes/local/<slug>/pack.json. Never overwrite existing work,
> stage files, fetch assets, upload data or change engine code. Use three
> distinct chapters at 0, 0.33 and 0.66. Vary palette, prop silhouettes,
> obstacle materials, cue pitches and weights. Make jump heights readable,
> keep the duck opening clear, show directional arrows on blockers and
> leave the sprint gate open. Include chapter music and a story object in
> every stage. Make the story figures visible along the route. Give jet a
> single villain and one_two a destructible villain wall or pack. Include
> a victory scene for the whole pack. Follow all size budgets below.
> Use original shapes
> and no brands or protected characters. Run npm run validate:themes,
> correct your pack until it passes, then report its path and picker title.

## Contract

All objects are closed. All fields are required except pack `victory`, stage `story`, `glb`, stage `music` (including its fields) and stage `backdrop` (either `city`, the default, or `forest`). Colors are
six-digit hexadecimal strings with a leading #. Titles are 1–80 UTF-16
units with visible content, no angle brackets or ASCII controls.

- **ThemePack** has unique `id` matching the folder (1–64 lowercase ASCII
  letters or digits in groups separated by single hyphens), `title` and
  `stages` (1–24 ordered chapters).
- **Stage** has `title`, `start` (elapsed fraction of active session time, first 0, strictly
  increasing below 1), colors `sky`, `fog`, `track`, `accent`, numeric
  `light` intensity 0.2–3, `props` (one repeated Recipe), and `obstacles`
  with all eight keys below. The shipped M3 `grimm-snow-white-montage`
  uses forest backdrops. Each antagonist from the 1812 tale gets a new stage and hazard mix.
- **Music** is an optional stage object. For example, add
  `"music": {"bpm": 108, "scale": "minor"}` alongside `start`.
  Set `bpm` to a number from 60 to 200 and `scale` to `"major"` or
  `"minor"` for the corresponding pentatonic scale. Omit either field
  to use its default. City starts at 120 BPM in major with a syncopated
  bass, forest at 92 BPM in minor with longer ringing notes. The default
  tempo rises by 4 BPM per chapter. Chapter order also changes pitch and
  phrasing. The browser synthesizes all notes locally.
- **Obstacle** has `recipe`, `weight` (relative preference 1–10) and
  `cue` (synthesized oscillator frequency 80–1600 Hz). Increase weights
  for demanding actions over successive chapters to shape difficulty.
  The engine owns spacing, speed and hit detection.
- **Recipe** has `parts` (1–32) and optional `glb` (1–64 lowercase ASCII
  letters, digits or hyphens followed by .glb, sibling file only).
  Local packs may provide a self-contained GLB 2.0 under 1 MB with a single
  mesh and one triangle primitive. Use tightly packed float32 VEC3 positions
  (up to 20,000 vertices with nonzero extent on all axes), optionally up to
  60,000 packed uint16 or uint32 indices. Bake transforms. Omit images,
  external buffers, textures and required extensions. M1 fits the mesh to
  the recipe bounds, shades it in the first part's color, and falls back
  to procedural parts on unsupported geometry or missing files. Local models
  are inlined into the local build. Never share that build.
- **Part** has `shape` (box, strip, cylinder or cone), `color`, `size`
  [width,height,depth] (minimum 0.01 per axis) and center `position`
  [x,y,z]. Strips glow. Each part must fit inside these world-unit
  bounds, centered on X and Z with Y measured from the floor.

| Recipe | Width | Y interval | Depth |
|---|---:|---:|---:|
| props | 4 | 0–10 | 4 |
| jump | 6 | 0–0.75 | 1 |
| big_jump | 6 | 0–1.35 | 1 |
| duck | 6 | 1.2–3 | 1 |
| jet | 6 | 0–0.1 | 5 |
| left, right | 2 | 0–3 | 2 |
| one_two, sprint | 6 | 0–3 | 1 |

## Story and results

Include both fields in new public and private packs. The validator warns
when a legacy pack uses defaults. The original eight obstacles retain their
recipes, weights and cue fields for compatibility. The runner uses story
geometry for jet and one_two in place of those two recipes. Without story
data, the old roadside props remain and a soldier and shield wall appear.

Example stage field

```json
"story": {"figures":["rose","mint","sun"], "jet":"wolf", "one_two":"wolves"}
```

Use 1–3 roadside figures. They alternate on the shoulders of the track.
Choose any of the original CC0 presets `rose`, `mint`, `sun` (pigs), `wolf`,
`apple`, `hunter`, `soldier` or `scout` for a figure or solo target. Wall presets
are `wolves` and `shields`. Each preset can be replaced with a custom
`{"parts":[…]}` using the same Part format, without a GLB. Face +Z.
All parts must fit the following world-unit bounds. The lowest face of
the entire figure, target or wall must sit at Y = 0. The minimum spans
apply to the complete model across X, Y and Z.

| Slot | X | Y | Z | Minimum spans | Part cap |
|---|---|---|---|---|---:|
| figures (each), jet | −1.2…1.2 | 0…3 | −1.1…1.1 | 0.75 × 1.2 × 0.4 | 32 |
| one_two | −3…3 | 0…3 | −1.1…1.1 | 4 × 1.2 × 0.4 | 72 |

A jet action defeats the visible target in one shot. Two alternating
strikes during the one_two prompt remove 50 HP each. Try F, then Q and E
at the corresponding Practice prompts. Verify that the villain is readable
before the cue, the damaged wall tilts and the final strike breaks it apart.

Example top-level field

```json
"victory": {
  "viewBox": [0,0,640,320],
  "paths": [{"fill":"#ffcf44","d":"M320 28L449 122L400 271L240 271L191 122Z"}]
}
```

Compose a local illustration from 1–128 filled SVG paths in paint order.
The serialized victory object can use at most 32,768 UTF-8 bytes after
JSON compaction. Use a zero origin, width 320–1600, height 160–900 and
width/height between 1.5 and 2.25 inclusive. Each path starts with M,
uses absolute L, Q or C commands and ends with Z. Put unsigned integer
coordinates inside the viewBox, separated by single spaces within each
command. Use six-digit hex fills. Raw markup and external references are
invalid. Omit victory for the default star celebration. Check the complete
scene with Stop in Practice.

Never commit private packs. Local JSON can enter the browser bundle, so
keep builds private too. Use data only. Never include scripts, remote URLs,
personal information or camera frames. Public packs require public-domain
source material and original art dedicated to the public domain. The
Cyberpunk Three Little Pigs pack is dedicated under CC0 1.0.
