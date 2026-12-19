# Local dependencies

Use Node 24 or 26 and npm. The npm lockfile pins registry tarballs and integrity hashes.
Installed sizes below are approximate disk usage on macOS before bundling.

| Runtime | Installed | Purpose |
|---|---:|---|
| three 0.187.0 (MIT) | 23 MiB | WebGL exposes drawing primitives. Three supplies scene graphs, geometry, cameras, lighting and materials. |
| @mediapipe/tasks-vision 1.5.0 (Apache-2.0) | 67 MiB | getUserMedia supplies frames. MediaPipe adds body landmark inference via WASM. |

During npm install, scripts/assets.mjs copies only the vision loaders and WASM
(29 MiB including alternate builds) into public/wasm. It retrieves the
[Google Pose Landmarker Lite float16 v1 model](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task)
(5,777,746 bytes) once, checks SHA-256 and caches it in public/pose_landmarker_lite.task.
These generated assets are ignored and Vite copies them into dist. Model and
WASM requests during camera initialization stay on the game's own origin.
Run npm run postinstall manually if your npm policy disables lifecycle scripts.
Check model terms separately before redistribution.

Development uses Vite, TypeScript, Node and Three type declarations, tsx for
Node tests and validation, and playwright-core with a separately installed browser.
The lint script uses compiler diagnostics for unused code and switch fallthrough.
