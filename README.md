# Aegis Stride

Run in place through a neon city. Jump a hay barrier, duck under a timber
beam and lean away from the cyber-wolf’s blast. This open-source first-person
cardio runner turns an interactive warm-up video into a world that moves
with you. Miss a cue and you stumble briefly. Your session keeps going.

**100% local. Your camera frames never leave this device.** No account,
backend, telemetry or upload. Setup downloads dependencies and pose assets.
The browser runs MediaPipe locally. Practice works without a camera.

## Start a run

Use Node.js 24 or 26, npm and a desktop browser with WebGL2.

```sh
npm install
npm run validate:themes
npm test
npm run build
npm run dev
```

Open the printed localhost address. Choose a theme and duration. For webcam
play, clear room to move, frame your shoulders, hips and knees, allow video
and stand still for two seconds. Run in place to advance. Recalibrate after
moving the camera. If the camera crops your knees, alternate arm pumps with
both wrists visible. Choose Seated mode if your hips are also out of frame. In Practice, auto-run starts enabled.

| Action | Practice keys |
|---|---|
| Run toggle / sprint | R / hold Shift |
| Lean | A or D, or left/right arrows |
| Jump / big jump | Space or W / X |
| Duck / glide | S or down / F |
| One-two | Q then E, or 1 then 2 |

Choose `cyber-three-pigs` for three neon city chapters or
`grimm-snow-white-montage` for four chapters from the deep forest to
the glass casket. The Grimm pack draws on the 1812 tale. Its original
geometry and pack data are dedicated to the public domain under CC0 1.0.

## Make a world

Use **Open private pack** to try a unique `pack.json` from disk. Imported
packs only live in this tab until reload and use their procedural geometry.
No upload or server restart is required.

Give your agent the [authoring prompt](docs/THEME_AUTHORING.md) with your
own setting. It writes a pack in `themes/local/<slug>/`. Validate and
restart the dev server to play. Never commit private packs or share a
build containing them. Enable the included index guard with
`git config core.hooksPath .githooks`. Public packs use only public-domain
stories and original public-domain assets. No protected characters,
branding, music or borrowed adaptations.

The pose engine converts landmarks or keys into one input format.
The Three.js framework handles movement, collisions and feedback.
Public and private packs share a strict data contract for stage atmosphere,
geometry, pacing and sound. See [dependencies](docs/DEPENDENCIES.md),
[security](SECURITY.md) and the [file map](docs/FILE-MAP.md).

## Browser checks

Run `npm run build` and `npm run smoke` with Chrome installed. For a second
engine, install Playwright WebKit with `npx playwright-core install webkit`
and use `WEBKIT=1 npm run smoke`. Set `APP_BASE=/aegis-stride/` for both
build and smoke to check a static subpath. These checks use synthetic video.

For screenshots, run `npm run dev -- --host 127.0.0.1` on port 5173.
In another terminal run `node scripts/visual.mjs`. It exercises both worlds
with keyboard Practice and simulated seated arm pumps, advancing game time
in 100 ms steps. Review the PNGs in `node_modules/visual` or set `SMOKE_DIR`
to another private directory. Test actual framing and audio on real hardware.

## Roadmap

- **M1** — Playable Cyberpunk Three Little Pigs, three chapters, webcam and Practice.
- **M2** — Tune recognition, accessibility and frame pacing on real laptops.
- **M3** — Montage Grimm Snow White (`grimm-snow-white-montage`), drawn
  strictly from the 1812 tale with distinct antagonists and patterns.
- **M4** — Refine pack tooling and test portability across browsers.

Competitive scoring services, medical assessment, recorded workouts and
specialized motion hardware are outside the project’s scope.
