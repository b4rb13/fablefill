import sharp from 'sharp'
import { readdir, mkdir, readFile, writeFile } from 'node:fs/promises'

await mkdir('public/icons', { recursive: true })
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
await writeFile('public/LICENSE.txt', await readFile('LICENSE'))
await writeFile(
  'public/SOURCE.txt',
  [
    'Fablefill ' + version,
    'Copyright (C) 2026 b4rb13 and Fablefill contributors',
    'Licensed under GPL-3.0-only. Distributed without warranty.',
    'Corresponding source and build instructions',
    'https://github.com/b4rb13/fablefill/tree/v' + version,
    'See LICENSE.txt and THIRD_PARTY_NOTICES.txt.',
  ].join('\n'),
)
for (const size of [16, 32, 48, 128]) {
  const padding = size === 128 ? 14 : 0
  const mark = sharp('public/mark.svg', { density: 400 }).resize(size - 2 * padding)
  if (padding)
    mark.extend({
      top: padding,
      right: padding,
      left: padding,
      bottom: padding,
      background: '#00000000',
    })
  await mark.png().toFile(`public/icons/${size}.png`)
}

// Include the notices for code, icons, local fonts and locale data shipped in the extension.
const dependencies = [
  '@faker-js/faker',
  '@fontsource-variable/inter',
  'lucide-react',
  'react',
  'react-dom',
  'scheduler',
]
for (const scope of ['@radix-ui', '@floating-ui']) {
  for (const name of await readdir('node_modules/' + scope)) {
    const pkg = scope + '/' + name
    if ((await readdir('node_modules/' + pkg)).includes('LICENSE')) dependencies.push(pkg)
  }
}
const notices = await Promise.all(
  dependencies.map(
    async (pkg) => pkg + '\n\n' + (await readFile('node_modules/' + pkg + '/LICENSE', 'utf8')),
  ),
)
await writeFile('public/THIRD_PARTY_NOTICES.txt', notices.join('\n\n---\n\n'))
