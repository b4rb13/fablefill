import { build } from 'vite'
import { copyFile, readFile, appendFile } from 'node:fs/promises'
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
await build({ root: 'site' })
await build({
  root: 'playground',
  base: '/playground/',
  build: { outDir: '../site/dist/playground', emptyOutDir: true },
})
await copyFile('dist/fablefill-' + version + '.zip', 'site/dist/fablefill-' + version + '.zip')
await copyFile('public/mark.svg', 'site/dist/mark.svg')
await copyFile('public/THIRD_PARTY_NOTICES.txt', 'site/dist/notices.txt')
for (const license of [
  '@fontsource-variable/manrope/LICENSE',
  'react-day-picker/LICENSE',
  'date-fns/LICENSE.md',
  '@date-fns/tz/LICENSE.md',
]) {
  const notice = await readFile('node_modules/' + license, 'utf8')
  await appendFile('site/dist/notices.txt', '\n\n---\n\n' + license + '\n\n' + notice)
}
await copyFile('site/privacy.html', 'site/dist/privacy.html')
await copyFile('site/preview.png', 'site/dist/preview.png')
