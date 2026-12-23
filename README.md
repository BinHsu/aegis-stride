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
moving the camera. In Practice, auto-run starts enabled.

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

## Roadmap

- **M1** — Playable Cyberpunk Three Little Pigs, three chapters, webcam and Practice.
- **M2** — Tune recognition, accessibility and frame pacing on real laptops.
- **M3** — Montage Grimm Snow White (`grimm-snow-white-montage`), drawn
  strictly from the 1812 tale with distinct antagonists and patterns.
- **M4** — Refine pack tooling and test portability across browsers.

Competitive scoring services, medical assessment, recorded workouts and
specialized motion hardware are outside the project’s scope.
