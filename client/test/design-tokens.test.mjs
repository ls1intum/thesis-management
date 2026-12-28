import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

// Pages look alike only if they share few colors and font sizes. This is the complete list of what styles may use.
// The values are in src/app/styles/tokens.css (--app-*) and in @tumaet/ui-react (--tumaet-ui-*).
const FONT_SIZES = [
  '--tumaet-ui-font-size-xs',
  '--tumaet-ui-font-size-sm',
  '--tumaet-ui-font-size-base',
  '--tumaet-ui-font-size-lg',
  '--tumaet-ui-font-size-xl',
  '--app-font-size-2xl',
]

const COLORS = [
  // Texts
  '--tumaet-ui-text-color',
  '--tumaet-ui-text-hover-color',
  '--tumaet-ui-muted-color',
  // Links, buttons and what is selected
  '--tumaet-ui-accent-color',
  '--tumaet-ui-primary-color',
  '--tumaet-ui-primary-contrast-color',
  '--tumaet-ui-focus-color',
  '--tumaet-ui-highlight-color',
  '--tumaet-ui-highlight-background',
  // Surfaces and lines
  '--app-page-background',
  '--app-paper-background',
  '--tumaet-ui-content-background',
  '--tumaet-ui-hover-background',
  '--tumaet-ui-border-color',
  '--tumaet-ui-control-background',
  '--tumaet-ui-control-border-color',
  '--tumaet-ui-control-border-hover-color',
  '--tumaet-ui-disabled-color',
  '--tumaet-ui-disabled-background',
  // States
  '--tumaet-ui-state-info',
  '--tumaet-ui-state-success',
  '--tumaet-ui-state-success-foreground',
  '--tumaet-ui-state-warning',
  '--tumaet-ui-state-warning-contrast',
  '--tumaet-ui-state-danger',
  '--tumaet-ui-state-danger-foreground',
  '--app-info-background',
  '--app-success-background',
  '--app-warning-background',
  '--app-danger-background',
]

const client = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TOKENS = path.join('src', 'app', 'styles', 'tokens.css')

const withoutComments = (text) =>
  text.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, (comment) => comment.replace(/[^\n]/g, ' '))

const files = (extension) =>
  readdirSync(path.join(client, 'src'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && extension.test(entry.name) && !/\.test\./.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name))
    .map((file) => ({
      file: path.relative(client, file),
      text: withoutComments(readFileSync(file, 'utf8')),
    }))
    .filter(({ file }) => file !== TOKENS)

const styles = files(/\.css$/)
const scripts = files(/\.tsx?$/)

/** Every match with its place, so that the message of a failed test says what to change. */
const find = (sources, pattern, isAllowed = () => false) =>
  sources.flatMap(({ file, text }) =>
    [...text.matchAll(pattern)]
      .filter((match) => !isAllowed(match))
      .map(
        (match) => `${file}:${text.slice(0, match.index).split('\n').length}: ${match[0].trim()}`,
      ),
  )

const COLOR_VALUE =
  /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/gi
const NAMED_COLOR =
  'white|black|gr[ae]y|silver|red|maroon|orange|yellow|gold|olive|lime|green|teal|cyan|aqua|blue|navy|purple|violet|magenta|fuchsia|pink|brown|beige|(?:light|dark|medium|pale|deep)[a-z]+'

test('font sizes in styles are variables from the list', () => {
  const allowed = new Set([...FONT_SIZES.map((name) => `var(${name})`), 'inherit'])
  assert.deepEqual(
    find(styles, /font-size\s*:\s*([^;}]+)/g, ([, value]) => allowed.has(value.trim())),
    [],
  )
  // The short form contains a size too
  assert.deepEqual(
    find(styles, /(?<![\w-])font\s*:\s*([^;}]+)/g, ([, value]) => value.trim() === 'inherit'),
    [],
  )
})

test('colors in styles are variables', () => {
  assert.deepEqual(find(styles, COLOR_VALUE), [])
  assert.deepEqual(
    find(styles, new RegExp(`:[^;{}]*(?<![\\w-])(?:${NAMED_COLOR})(?![\\w-])[^;{}]*;`, 'gi')),
    [],
  )
})

test('components do not set colors or font sizes', () => {
  assert.deepEqual(
    find(scripts, /(['"`])(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(?:rgb|hsl)a?\([^'"`]*)\1/gi),
    [],
  )
  assert.deepEqual(
    find(
      scripts,
      new RegExp(
        `\\b(?:color|background|backgroundColor|borderColor|fill|stroke)(?:\\s*:\\s*|=\\{?)['"](?:${NAMED_COLOR})['"]`,
        'gi',
      ),
    ),
    [],
  )
  assert.deepEqual(find(scripts, /\bfontSize\s*:\s*['"\d][^,}\n]*/g), [])
})

test('only colors and font sizes from the list are used', () => {
  const isStyle = /color|background|state-|-size-|shadow/
  const allowed = new Set([
    ...FONT_SIZES,
    ...COLORS,
    '--tumaet-ui-shadow-md',
    '--state-color',
    '--status-color',
  ])
  assert.deepEqual(
    find(
      [...styles, ...scripts],
      /var\((--[\w-]+)/g,
      ([, name]) => name.startsWith('--_') || !isStyle.test(name) || allowed.has(name),
    ),
    [],
  )
})

test('every variable of our own exists and is used', () => {
  const defined = new Set(
    readFileSync(path.join(client, TOKENS), 'utf8').match(/--app-[\w-]+(?=\s*:)/g),
  )
  const used = new Set(
    [...styles, ...scripts].flatMap(({ text }) => text.match(/--app-[\w-]+/g) ?? []),
  )
  assert.deepEqual(used, defined)
})
