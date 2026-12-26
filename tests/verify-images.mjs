import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const [a, b] = process.argv.slice(2)
const files = (dir) =>
  readdirSync(dir)
    .filter((x) => x.endsWith('.png'))
    .sort()
assert.deepEqual(files(a), files(b))
assert.equal(files(a).length, 198)
const diff = files(a).filter((x) => !readFileSync(join(a, x)).equals(readFileSync(join(b, x))))
console.log('Exact PNG matches', 198 - diff.length, 'of 198. Inspect differences:', diff)
if (diff.length) process.exitCode = 1
