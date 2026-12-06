import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import {
  HUES,
  contrast,
  environment,
  hex,
  loadTokens,
  paint,
  resolve,
  type Theme,
  type Tokens,
} from "./contrast"
import { MIN, PAIRS, appIconPairs, side } from "./contrast-pairs"

const THEMES: Theme[] = ["light", "dark"]

function failures(tokens: Tokens) {
  const found: string[] = []
  for (const theme of THEMES) {
    for (const hue of HUES) {
      const env = environment(tokens, theme, hue)
      const pairs = [
        ...PAIRS.map((pair) => ({ ...pair, ...side(pair, theme) })),
        ...appIconPairs(theme).map((pair) => ({
          ...pair,
          kind: "ui" as const,
        })),
      ]
      for (const pair of pairs) {
        const bg = paint(pair.on, env)
        const fg = paint([...pair.on, pair.fg], env)
        const ratio = contrast(fg, bg)
        if (ratio < MIN[pair.kind]) {
          found.push(
            `${theme} hue=${hue} ${pair.kind} "${pair.id}": ${ratio.toFixed(2)}:1 < ${MIN[pair.kind]}:1 (${hex(fg)} on ${hex(bg)})`
          )
        }
      }
    }
  }
  return found
}

test("every themed pair meets WCAG AA in both themes and every data-hue", () => {
  const found = failures(loadTokens())
  assert.deepEqual(found, [], `\n${found.join("\n")}`)
})

test("the checker reads every data-hue the stylesheet defines", () => {
  const defined = [...loadTokens().styles.keys()]
    .filter((key) => key.startsWith("hue:"))
    .map((key) => key.slice(4))
  assert.deepEqual(defined.sort(), HUES.filter((h) => h !== "none").sort())
})

test("contrast maths matches WCAG reference values", () => {
  const env = environment(loadTokens(), "light", "none")
  const black = resolve("#000000", env)
  const white = resolve("#ffffff", env)
  assert.equal(contrast(black, white).toFixed(2), "21.00")
  // Flexoki 600 on Flexoki 50, the pair that started this check.
  const ratio = contrast(
    resolve("var(--flexoki-600)", env),
    resolve("var(--flexoki-50)", env)
  )
  assert.equal(ratio.toFixed(2), "4.47")
  // A 50/50 oklch mix of black and white is mid grey (L = 0.5).
  const grey = resolve("color-mix(in oklch, #000000 50%, #ffffff)", env)
  assert.equal(hex(grey), "#636363")
})

test("a regression to Flexoki 600 muted text is caught", () => {
  const styles = readFileSync(
    fileURLToPath(new URL("../src/styles.css", import.meta.url)),
    "utf8"
  ).replace(
    // The first declaration is the light theme's.
    /--muted-foreground:\s*color-mix\([^;]*\);/,
    "--muted-foreground: var(--flexoki-600);"
  )
  const found = failures(loadTokens({ styles }))
  assert.ok(
    found.some((f) =>
      f.startsWith('light hue=none text "muted-foreground on page": 4.47')
    ),
    found.join("\n")
  )
})
