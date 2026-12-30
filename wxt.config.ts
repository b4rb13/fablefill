import { defineConfig } from 'wxt'
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  outDir: 'dist',
  manifest: {
    name: 'Fablefill',
    minimum_chrome_version: '116',
    description:
      'Fill test forms with synthetic US profiles, sample files and reusable mappings. Keep manual edits and undo changes.',
    permissions: ['activeTab', 'scripting', 'storage', 'contextMenus'],
    icons: { 16: 'icons/16.png', 32: 'icons/32.png', 48: 'icons/48.png', 128: 'icons/128.png' },
    commands: {
      'fill-form': { suggested_key: { default: 'Alt+Shift+F' }, description: 'Fill empty fields' },
      'undo-fill': { suggested_key: { default: 'Alt+Shift+U' }, description: 'Undo the last fill' },
    },
  },
})
