/*
 * WCAG contrast for the shell's theme tokens, read straight from
 * src/flexoki.css and src/styles.css so the check always sees the real values.
 *
 * Resolves var(), hex and color-mix(in oklch | oklab | srgb, ...). A Tailwind
 * opacity modifier such as `input/90` is the token at 90% alpha, composited
 * over its backdrop in sRGB as the browser paints it.
 */
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

export type Theme = "light" | "dark"
export const HUES = ["none", "re", "or", "ye", "gr", "cy", "bl", "pu", "ma"]
export type Hue = (typeof HUES)[number]

/** sRGB channels 0..1 and alpha 0..1. */
export type Rgba = [number, number, number, number]

type Declarations = Map<string, string>

const src = (file: string) =>
  readFileSync(
    fileURLToPath(new URL(`../src/${file}`, import.meta.url)),
    "utf8"
  )

/** Custom properties by context: "light", "dark" or "hue:<id>". */
export function parseTokens(css: string): Map<string, Declarations> {
  const contexts = new Map<string, Declarations>()
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "")
  const stack: string[] = []
  let buffer = ""
  const contextOf = (path: string[]) => {
    if (path.length === 1 && path[0] === ":root") return "light"
    if (path.length === 2 && path[0] === ":root" && path[1] === "@variant dark")
      return "dark"
    const hue = path.length === 1 && /^:root\[data-hue="(\w+)"\]$/.exec(path[0])
    return hue ? `hue:${hue[1]}` : undefined
  }
  for (const char of text) {
    if (char === "{") {
      stack.push(buffer.trim().replace(/\s+/g, " "))
      buffer = ""
    } else if (char === "}" || char === ";") {
      const declaration = /^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(buffer)
      const context = contextOf(stack)
      if (declaration && context) {
        if (!contexts.has(context)) contexts.set(context, new Map())
        contexts.get(context)!.set(declaration[1], declaration[2])
      }
      if (char === "}") stack.pop()
      buffer = ""
    } else {
      buffer += char
    }
  }
  return contexts
}

/** The shell's tokens, optionally with replacement stylesheet sources. */
export function loadTokens(sources?: { flexoki?: string; styles?: string }) {
  const flexoki = parseTokens(sources?.flexoki ?? src("flexoki.css"))
  const styles = parseTokens(sources?.styles ?? src("styles.css"))
  return { flexoki, styles }
}

export type Tokens = ReturnType<typeof loadTokens>

/*
 * Cascade order matches the browser: :root (Flexoki, then shell), the dark
 * variant (same specificity, later), then :root[data-hue] (more specific).
 */
export function environment(tokens: Tokens, theme: Theme, hue: Hue) {
  const env: Declarations = new Map()
  const layers = [
    tokens.flexoki.get("light"),
    tokens.styles.get("light"),
    theme === "dark" ? tokens.styles.get("dark") : undefined,
    hue === "none" ? undefined : tokens.styles.get(`hue:${hue}`),
  ]
  for (const layer of layers) for (const [k, v] of layer ?? []) env.set(k, v)
  return env
}

// ---- Colour maths ----

const toLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
const toGamma = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055

function srgbToOklab([r, g, b]: number[]) {
  const [lr, lg, lb] = [r, g, b].map(toLinear)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToSrgb([L, a, b]: number[]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, toGamma(c))))
}

function mix(space: string, a: Rgba, b: Rgba, wa: number): Rgba {
  const wb = 1 - wa
  if (space === "srgb") {
    return [0, 1, 2].map((i) => a[i] * wa + b[i] * wb).concat(1) as Rgba
  }
  const [la, lb] = [srgbToOklab(a), srgbToOklab(b)]
  if (space === "oklab") {
    return [
      ...oklabToSrgb([0, 1, 2].map((i) => la[i] * wa + lb[i] * wb)),
      1,
    ] as Rgba
  }
  // oklch, shorter hue arc
  const polar = ([L, x, y]: number[]) => [L, Math.hypot(x, y), Math.atan2(y, x)]
  const [pa, pb] = [polar(la), polar(lb)]
  let dh = pb[2] - pa[2]
  if (dh > Math.PI) dh -= 2 * Math.PI
  if (dh < -Math.PI) dh += 2 * Math.PI
  const L = pa[0] * wa + pb[0] * wb
  const C = pa[1] * wa + pb[1] * wb
  const h = pa[2] + dh * wb
  return [...oklabToSrgb([L, C * Math.cos(h), C * Math.sin(h)]), 1] as Rgba
}

function splitArgs(inner: string) {
  const parts: string[] = []
  let depth = 0
  let current = ""
  for (const char of inner) {
    if (char === "(") depth++
    if (char === ")") depth--
    if (char === "," && depth === 0) {
      parts.push(current.trim())
      current = ""
    } else current += char
  }
  parts.push(current.trim())
  return parts
}

/** Resolve a CSS colour value against an environment of custom properties. */
export function resolve(value: string, env: Declarations, depth = 0): Rgba {
  if (depth > 20) throw new Error(`Cyclic colour: ${value}`)
  const v = value.trim()
  const hex = /^#([0-9a-f]{6})$/i.exec(v)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]
  }
  const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(v)
  if (ref) {
    const next = env.get(ref[1]) ?? ref[2]
    if (next === undefined) throw new Error(`Undefined token ${ref[1]}`)
    return resolve(next, env, depth + 1)
  }
  const colorMix =
    /^color-mix\(\s*in\s+(oklch|oklab|srgb)\s*,([\s\S]+)\)$/.exec(v)
  if (colorMix) {
    const [first, second] = splitArgs(colorMix[2]).map((arg) => {
      const m = /^([\s\S]+?)(?:\s+([\d.]+)%)?$/.exec(arg)!
      return {
        colour: m[1],
        weight: m[2] === undefined ? undefined : +m[2] / 100,
      }
    })
    const wa =
      first.weight ?? (second.weight === undefined ? 0.5 : 1 - second.weight)
    return mix(
      colorMix[1],
      resolve(first.colour, env, depth + 1),
      resolve(second.colour, env, depth + 1),
      wa
    )
  }
  throw new Error(`Unsupported colour value: ${v}`)
}

/** Paint `top` over an opaque `bottom` in sRGB, as browsers composite. */
export function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top[3]
  return [0, 1, 2]
    .map((i) => top[i] * a + bottom[i] * (1 - a))
    .concat(1) as Rgba
}

export function luminance([r, g, b]: Rgba) {
  const [lr, lg, lb] = [r, g, b].map(toLinear)
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

export function contrast(a: Rgba, b: Rgba) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * A layer as Tailwind writes it: a token name with an optional opacity
 * modifier ("muted-foreground", "input/90"), a raw Flexoki variable
 * ("--flexoki-paper", "--flexoki-red-600/20"), or an arbitrary value in
 * brackets ("[color-mix(in oklch, var(--primary), var(--foreground) 10%)]").
 */
export function layer(spec: string, env: Declarations): Rgba {
  if (spec.startsWith("[") && spec.endsWith("]"))
    return resolve(spec.slice(1, -1), env)
  const [name, alpha] = spec.split("/")
  const variable = name.startsWith("--") ? name : `--${name}`
  const rgba = resolve(`var(${variable})`, env)
  return alpha === undefined ? rgba : [rgba[0], rgba[1], rgba[2], +alpha / 100]
}

/** Composite a stack of layers, bottom first; the bottom layer must be opaque. */
export function paint(stack: string[], env: Declarations): Rgba {
  let result = layer(stack[0], env)
  if (result[3] !== 1) throw new Error(`Backdrop ${stack[0]} is not opaque`)
  for (const spec of stack.slice(1)) result = over(layer(spec, env), result)
  return result
}

export const hex = ([r, g, b]: Rgba) =>
  "#" +
  [r, g, b]
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")
