import { mkdirSync, copyFileSync } from 'node:fs'
for (const file of [
  'css/all.min.css',
  'webfonts/fa-solid-900.woff2',
  'webfonts/fa-regular-400.woff2',
  'webfonts/fa-brands-400.woff2',
  'webfonts/fa-v4compatibility.woff2',
  'LICENSE.txt',
]) {
  mkdirSync('public/icons/' + (file.split('/').length > 1 ? file.split('/')[0] : ''), { recursive: true })
  copyFileSync('node_modules/@fortawesome/fontawesome-free/' + file, 'public/icons/' + file)
}
