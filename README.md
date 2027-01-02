# Aegis Stride

Run in place through a neon city. Jump a hay barrier, duck under a timber
beam and lean away from the cyber-wolf’s blast. This open-source first-person
cardio runner turns an interactive warm-up video into a world that moves
with you. Miss a cue and you stumble briefly. Your session keeps going.

**100% local. Your camera frames never leave this device.** No account,
backend, telemetry or upload. Setup downloads dependencies and pose assets.
The browser runs MediaPipe locally. Practice works without a camera.

## First-time setup

Use Node.js 24 or 26, npm and a desktop browser with WebGL2.

```sh
git clone https://github.com/BinHsu/aegis-stride.git
cd aegis-stride
npm install
```

## Quick start

Run `npm run dev` from the project folder and open [http://localhost:5173/](http://localhost:5173/)
in Chrome. Use the printed port if 5173 is busy. Camera access requires a
secure context. Chrome trusts HTTP on localhost for development, but a
plain HTTP address on the local network can block the camera prompt.
Press **Ctrl+C** in the terminal to stop the server.

Choose a world and duration. **Practice** starts with auto-run on and
needs no camera. For standing play, choose **Start camera run**, allow
video, frame your shoulders, hips and knees and stand still for two
seconds. Run in place to advance. If the camera crops your knees,
alternate arm pumps with both wrists visible.

During a run, open **Sound** to adjust master volume or switch Music,
Voice and SFX independently. **Mute** silences all three. Music and effects
are synthesized in the browser. Spoken cues require a local English voice.
If one is unavailable, follow the on-screen cues.

### Seated mode

1. Check **Seated mode** before selecting **Start camera run**.
2. Allow camera access. Face the camera and frame both shoulders and both
   wrists. Leave room to reach overhead and out to both sides.
3. Wait through the two-second **Sit still** countdown. Start pumping your
   arms to move. Choose **Recalibrate** if you move the camera or chair.

### Seated gestures

| Action | Gesture |
|---|---|
| Run | Alternate arm pumps, raising one wrist as the other drops. |
| Sprint | Speed up for at least four alternating pumps. |
| Lean left or right | Shift both shoulders sideways, then return to center. |
| Jump / big jump | Quickly lift both wrists above your shoulders. Reach high overhead for a big jump. |
| Duck | Dip both shoulders below their starting height. |
| One-two | Make two quick alternating pumps. |
| Glide | Spread your arms wide at shoulder height and hold through the strip. |

### Practice keys

| Action | Practice keys |
|---|---|
| Run toggle / sprint | R / hold Shift |
| Lean | A or D, or left/right arrows |
| Jump / big jump | Space or W / X |
| Duck / glide | S or down / F |
| One-two | Q then E, or 1 then 2 |

Choose `cyber-three-pigs` for three neon city chapters or
`grimm-snow-white-montage` for four chapters from the deep forest to
the glass casket. Choose `clockwork-fairground` for four original zones
featuring a wheel, carousel, balloon regatta and clock tower.
The Grimm pack draws on the 1812 tale. Both showcase packs’ original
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

Run `node scripts/scenes.mjs` for the eight v2 chapter screenshots and
frame timing with synthetic video. See the [authoring guide](docs/THEME_AUTHORING.md)
for the measurement procedure.

For gameplay screenshots, run `npm run dev -- --host 127.0.0.1` on port 5173.
In another terminal run `node scripts/visual.mjs`. It exercises the city and Grimm packs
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
