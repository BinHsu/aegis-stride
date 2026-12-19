// Run at setup only. Never request model files from Google at play time.
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'

const source = 'node_modules/@mediapipe/tasks-vision/wasm'
const model = 'public/pose_landmarker_lite.task'
const origin = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const verify = bytes => createHash('sha256').update(bytes).digest('hex') ===
  '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'

await mkdir('public/wasm', {recursive:true})
for (const file of await readdir(source)) {
  if (file.startsWith('vision_wasm_')) await copyFile(source+'/'+file, 'public/wasm/'+file)
}
const cached = await readFile(model).catch(error => {
  if (error.code !== 'ENOENT') throw error
})
if (!cached || !verify(cached)) {
  const response = await fetch(origin)
  if (!response.ok) throw new Error('Model download failed: '+response.status)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (!verify(bytes)) throw new Error('Pose model digest mismatch')
  await writeFile(model, bytes)
}
