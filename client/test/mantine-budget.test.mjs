import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

// The user interface moves from Mantine to @tumaet/ui-react. Lower this number with every file
// that no longer imports Mantine. The migration is finished when it is 0.
const MAX_FILES = 162

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')
const files = readdirSync(src, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
  .map((entry) => path.join(entry.parentPath, entry.name))
  .filter((file) => /from '(@mantine\/|mantine-datatable)/.test(readFileSync(file, 'utf8')))

test('the number of files that import Mantine only goes down', () => {
  assert.ok(
    files.length <= MAX_FILES,
    `${files.length} files import Mantine, allowed are ${MAX_FILES}. Use @tumaet/ui-react.`,
  )
  assert.equal(files.length, MAX_FILES, `Lower MAX_FILES to ${files.length}.`)
})
