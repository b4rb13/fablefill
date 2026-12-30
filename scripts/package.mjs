import { readdir, readFile, writeFile } from 'node:fs/promises'
import { zipSync, unzipSync } from 'fflate'
import assert from 'node:assert/strict'
import { join } from 'node:path'
const root = 'dist/chrome-mv3'
const files = Object.create(null)
for (const path of (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter((p) => p.isFile())
  .map((p) => join(p.parentPath, p.name))
  .sort()) {
  const name = path.slice(root.length + 1).replaceAll('\\', '/')
  if (name.split('/').some((part) => part.startsWith('.')) || name.endsWith('.map')) continue
  files[name] = new Uint8Array(await readFile(path))
}
const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']))
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
assert.equal(manifest.version, version)
assert.equal(manifest.manifest_version, 3)
assert(!manifest.host_permissions?.length)
for (const name of [
  manifest.action.default_popup,
  manifest.side_panel.default_path,
  manifest.background.service_worker,
  ...Object.values(manifest.icons),
  'fill.js',
  'LICENSE.txt',
  'SOURCE.txt',
  'THIRD_PARTY_NOTICES.txt',
])
  assert(files[name], name)
const bytes = zipSync(files, { level: 9, mtime: new Date(2000, 0, 1) })
assert.deepEqual(unzipSync(bytes), files)
const output = 'dist/fablefill-' + version + '.zip'
await writeFile(output, bytes)
console.log(output, bytes.length, 'bytes')
