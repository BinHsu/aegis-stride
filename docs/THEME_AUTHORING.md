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
> distinct v2 zones at 0, 0.33 and 0.66. Sketch a landmark silhouette,
> atmosphere and mood for each before writing JSON. Use seeded prop sets
> and an overhead entrance. Choose a local tempo and scale per zone.
> Use archetypes and mood only. Avoid protected names, characters, costumes,
> logos and music, including recognizable melodies. Vary prop silhouettes,
> obstacle materials, cue pitches and weights. Make jump heights readable,
> keep the duck opening clear, show directional arrows on blockers and
> leave the path through rhythm and sprint gates open. Use original shapes
> and no brands or protected characters. Run npm run validate:themes,
> correct your pack until it passes, then report its path and picker title.

## Contract

The following fields describe the original format. All objects are closed. All fields are required except `glb`, stage `music` (including its fields) and stage `backdrop` (either `city`, the default, or `forest`). Colors are
six-digit hexadecimal strings with a leading #. Titles are 1–80 UTF-16
units with visible content, no angle brackets or ASCII controls.

- **ThemePack** has unique `id` matching the folder (1–64 lowercase ASCII
  letters or digits in groups separated by single hyphens), `title` and
  `stages` (1–24 ordered chapters).
- **Stage** has `title`, `start` (elapsed fraction of active session time, first 0, strictly
  increasing below 1), colors `sky`, `fog`, `track`, `accent`, numeric
  `light` intensity 0.2–3, `props` (one repeated Recipe), and `obstacles`
  with all eight keys below. The shipped M3 `grimm-snow-white-montage`
  uses forest backdrops. Each zone has a different landmark and hazard mix.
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

Never commit private packs. Local JSON can enter the browser bundle, so
keep builds private too. Use data only. Never include scripts, remote URLs,
personal information or camera frames. Public packs require public-domain
source material and original art dedicated to the public domain. The
Cyberpunk Three Little Pigs pack is dedicated under CC0 1.0.

## Version 2 scenery

Keep the original fields, including a fallback props recipe. Add `"version": 2`
to the pack and choose any of the stage fields below. Without a version,
the original schema and renderer apply. See [Sunwheel Pier](../themes/public/clockwork-fairground/pack.json)
for a complete example. Public scenes use local procedural parts only.

- `seed` is an integer from 1 to 99999 (default 1). It controls placement,
  ridgelines and particles independently of gameplay.
- `atmosphere` sets the gradient with `top` and `horizon` colors. The stage
  fog color blends from `near` (0–30 m) to `far` (40–100 m). The sun or
  moon uses `color` and a nonzero `direction` vector pointing toward the
  light (three components within ±100). Optional `bloom` and `vignette`
  range from 0 to 1 and default to zero. Bloom controls small additive halos.
  Supply `particles` with a `kind` of snow, embers, bubbles, fireflies or
  confetti, integer `density` of 0–300 and `speed` of 0–3.
- `landmarks` contains 1–3 objects with `distance` (5–10000 m from chapter
  entry) and `parts`. These pass once. Allow enough running time to reach them.
- `gates` holds `parts` and an `interval` of 32–240 m. The first entrance
  stands 8 m ahead. Keep all decorations visibly different from action cues.
- `propSets` replaces repeated props and the legacy backdrop with 1–8 sets.
  Each has `parts`, `side` (left, right or both), relative `weight` (1–10),
  `spacingJitter` (0–2 m), `scaleJitter` (0–0.25) and `rotation` (0–π).
  Each side draws independently every 8 m at x = ±6 m. Jitters and yaw
  are sampled symmetrically about zero, with scale centered on 1.

For these three decorative recipes, use the original part fields or add
`sphere` and `torus` shapes (ring in XY, size includes its rim). Optional
`rotation` uses XYZ radians within ±2π. Positive `emissive` (0–4) selects a
self-lit surface. Optional `animation` has `kind` (spin around local Z, bob
vertically, or sway around local Z) and `speed` (0–4 radians/s). Compose an
arch from posts and a lintel or rotated segments. Motion reduction freezes
these animations, particle drift, panorama rotation and camera embellishments.

Use 1–128 parts for landmarks and gates, 1–32 for prop sets. Each coordinate
is within ±40 m and each dimension is 0.01–40 m. Landmark and gate parts must
stay outside ±3.5 m or above 5 m throughout motion. Rotated, spinning and
swaying parts reserve half the 3D diagonal in every direction. Bob adds 0.25 m
of vertical clearance. For props, keep the XZ center radius plus half the
XZ diagonal (3D for rotated or swinging parts) within 2.3 m, and absolute Y
plus half the height within 10 m. Obstacle recipes retain the original rules.

Run `node scripts/scenes.mjs` with Chrome and local pose assets installed.
Pass public slugs to select other packs. The script saves entry screenshots
under `.scene-review/` or `SMOKE_DIR`. It runs pose inference on Chrome's
synthetic video while scripted inputs move the runner. After 30 warmup frames
it averages draw calls and frame intervals over 60 frames and prints the final
render scale and inference target. Compare on the same machine and viewport.
