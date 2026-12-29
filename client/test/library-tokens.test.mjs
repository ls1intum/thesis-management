import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const client = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const read = (directory, extension) =>
  readdirSync(path.join(client, directory), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && extension.test(entry.name))
    .map((entry) => readFileSync(path.join(entry.parentPath, entry.name), 'utf8'))
    .join('\n')

// Browsers ignore a declaration with an unknown variable without any message
test('styles only use variables that @tumaet/ui-react defines', () => {
  const styles = read('node_modules/@tumaet/ui-react/dist', /\.css$/)
  const defined = new Set(styles.match(/--tumaet-ui-[\w-]+(?=\s*:)/g))
  const used = new Set(read('src', /\.(css|tsx?)$/).match(/--tumaet-ui-[\w-]+/g))

  assert.ok(defined.size > 0)
  assert.deepEqual(
    [...used].filter((name) => !defined.has(name)),
    [],
  )
})
