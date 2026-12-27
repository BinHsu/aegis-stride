import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs'
import { parsePack } from '../src/themes/schema'

const ids = new Set<string>()
for (const root of ['themes/public', 'themes/local']) {
  if (!existsSync(root) && root === 'themes/local') continue
  if (!lstatSync(root).isDirectory()) throw Error(`Expected directory: ${root}`)
  for (const dir of readdirSync(root, { withFileTypes: true })) {
    if (!dir.isDirectory() && !dir.isSymbolicLink()) continue
    const file = `${root}/${dir.name}/pack.json`
    try {
      if (!dir.isDirectory() || !lstatSync(file).isFile()) throw Error('Expected regular pack.json')
      const pack = parsePack(readFileSync(file, 'utf8'), dir.name)
      if (ids.has(pack.id)) throw Error('Duplicate pack ID')
      if (!pack.victory || pack.stages.some(stage=>!stage.story || !stage.music))
        console.warn('Legacy pack defaults in use. Include victory, stage music and story (figures, jet, one_two) in new packs.')
      ids.add(pack.id)
      console.log(`${file} passed (${pack.stages.length} stages)`)
    } catch (error) {
      process.exitCode = 1
      console.error(file, error instanceof Error ? error.message : 'Invalid pack')
    }
  }
  if (root === 'themes/public' && !ids.size) throw Error('No valid public packs')
}
