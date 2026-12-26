import { mkdir, writeFile } from 'node:fs/promises'
const [dir] = process.argv.slice(2)
if (!dir) throw Error('Supply a new snapshot folder')
await mkdir(dir)
const library = 'https://abdullah-abdelsabour1.github.io/'
const quran = 'https://api.alquran.cloud/v1/'
const audio = 'https://mp3quran.net/api/v3/'
const urls = {
  1: quran + 'surah/1',
  surah: quran + 'surah',
  verse: quran + 'ayah/94:6/editions/quran-uthmani,ar.muyassar',
  readers: audio + 'reciters?language=ar',
  reader: audio + 'reciters?language=ar&reciter=1',
  suwar: audio + 'suwar',
  timings: 'https://api.aladhan.com/v1/timingsByCity?city=Assiut&country=EG',
  ...Object.fromEntries(
    ['athkar', 'government', 'NameOfAllah', 'Ibnkather'].map((k) => [k, library + k + '/']),
  ),
}
for (const [key, url] of Object.entries(urls)) {
  const result = await fetch(url, { signal: AbortSignal.timeout(60000) })
  if (!result.ok) throw Error(url + ' ' + result.status)
  const response = await result.text()
  JSON.parse(response)
  await writeFile(dir + '/' + key, response)
}
