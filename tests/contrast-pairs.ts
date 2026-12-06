/*
 * Every foreground/backdrop pair the shell paints from its theme tokens.
 * `fg` is drawn over the `on` stack (bottom first, Tailwind's token/alpha
 * notation). `dark` overrides either side where a component uses a dark:
 * variant. Text needs 4.5:1; UI parts and graphics need 3:1 (WCAG 1.4.3 and
 * 1.4.11). Add a pair here when a component starts using a new combination.
 *
 * Deliberately not checked:
 * - Disabled controls (opacity-50), which WCAG exempts.
 * - The aria-invalid border on fields. FieldError's destructive text carries
 *   the error; the border is a second cue.
 * - Input, outline Button, Badge and Toggle edges. The label or placeholder
 *   identifies those controls, so their border is decoration.
 * - StatusTimeline "unknown" bars (muted-foreground/20): they mark missing data.
 */
import type { Theme } from "./contrast"

export type Side = { fg: string; on: string[] }
export type Pair = Side & {
  id: string
  kind: "text" | "ui"
  where: string
  dark?: Partial<Side>
}

export const MIN = { text: 4.5, ui: 3 } as const

export function side(pair: Pair, theme: Theme): Side {
  return theme === "dark" ? { fg: pair.fg, on: pair.on, ...pair.dark } : pair
}

const SURFACES = {
  page: ["background"],
  card: ["card"],
  popover: ["popover"],
  sidebar: ["sidebar"],
  muted: ["muted"],
}

const onEach = (
  base: Omit<Pair, "id" | "on">,
  id: string,
  surfaces: (keyof typeof SURFACES)[]
): Pair[] =>
  surfaces.map((s) => ({ ...base, id: `${id} on ${s}`, on: SURFACES[s] }))

export const PAIRS: Pair[] = [
  // ---- Body and secondary text ----
  ...onEach(
    { kind: "text", fg: "foreground", where: "body text" },
    "foreground",
    ["page", "card", "popover", "sidebar", "muted"]
  ),
  ...onEach(
    {
      kind: "text",
      fg: "muted-foreground",
      where: "descriptions, labels, table heads, axis ticks, kbd, shortcuts",
    },
    "muted-foreground",
    ["page", "card", "popover", "sidebar", "muted"]
  ),
  {
    id: "muted-foreground on muted/50 row",
    kind: "text",
    fg: "muted-foreground",
    on: ["card", "muted/50"],
    where: "table header and hover rows, Item muted, file drop",
  },
  {
    id: "placeholder on input (card)",
    kind: "text",
    fg: "muted-foreground",
    on: ["card", "input/50"],
    where: "Input, Textarea, Select, DatePicker placeholders",
  },
  {
    id: "placeholder on input (page)",
    kind: "text",
    fg: "muted-foreground",
    on: ["background", "input/50"],
    where: "FilterBar inputs on the page",
  },
  {
    id: "sidebar group label",
    kind: "text",
    fg: "sidebar-foreground/70",
    on: ["sidebar"],
    where: "SidebarGroupLabel",
  },
  {
    id: "sidebar active item",
    kind: "text",
    fg: "sidebar-accent-foreground",
    on: ["sidebar", "sidebar-accent"],
    where: "SidebarMenuButton data-active",
  },
  {
    id: "accent-foreground on accent",
    kind: "text",
    fg: "accent-foreground",
    on: ["popover", "accent"],
    where: "highlighted menu and select items",
  },
  {
    id: "secondary button",
    kind: "text",
    fg: "secondary-foreground",
    on: ["secondary"],
    where: "Button and Badge secondary",
  },
  {
    id: "tooltip",
    kind: "text",
    fg: "background",
    on: ["foreground"],
    where: "TooltipContent",
  },

  // ---- Tabs and SectionNav (segmented controls) ----
  {
    id: "inactive tab",
    kind: "text",
    fg: "foreground/60",
    on: ["muted"],
    dark: { fg: "muted-foreground" },
    where: "TabsTrigger, SectionNav inactive",
  },
  {
    id: "active tab",
    kind: "text",
    fg: "foreground",
    on: ["background"],
    dark: { on: ["muted", "input/30"] },
    where: "TabsTrigger, SectionNav active",
  },

  // ---- Primary (per-app hue) ----
  {
    id: "primary button label",
    kind: "text",
    fg: "primary-foreground",
    on: ["primary"],
    where: "Button, Badge, pressed Toggle, Calendar selection, AppIcon default",
  },
  {
    id: "primary button label (hover)",
    kind: "text",
    fg: "primary-foreground",
    on: ["[color-mix(in oklab, var(--primary), var(--foreground) 10%)]"],
    where: "Button, Badge link and pressed Toggle hover",
  },
  ...onEach(
    {
      kind: "text",
      fg: "primary",
      where: "link Button and Badge, Item link hover",
    },
    "primary text",
    ["page", "card", "popover"]
  ),

  // ---- Status text ----
  ...onEach(
    {
      kind: "text",
      fg: "destructive",
      where: "field errors, Alert, menu item",
    },
    "destructive text",
    ["page", "card", "popover"]
  ),
  {
    id: "destructive button",
    kind: "text",
    fg: "destructive",
    on: ["card", "destructive/10"],
    where: "Button and Badge destructive, focused destructive menu item",
  },
  {
    id: "destructive button (hover)",
    kind: "text",
    fg: "destructive",
    on: ["card", "destructive/20"],
    dark: { on: ["card", "destructive/15"] },
    where: "Button and Badge link destructive hover",
  },
  {
    id: "destructive alert description",
    kind: "text",
    fg: "destructive/90",
    on: ["card"],
    where: "Alert destructive description",
  },
  ...onEach(
    { kind: "text", fg: "positive", where: "StatDelta, money gains" },
    "positive text",
    ["page", "card"]
  ),
  {
    id: "positive badge",
    kind: "text",
    fg: "positive",
    on: ["card", "positive/10"],
    dark: { on: ["card", "positive/20"] },
    where: "Badge positive",
  },
  ...onEach(
    { kind: "text", fg: "negative", where: "StatDelta, money losses" },
    "negative text",
    ["page", "card"]
  ),

  // ---- Controls (1.4.11: the part that identifies the control or state) ----
  ...onEach(
    {
      kind: "ui",
      fg: "muted-foreground",
      where: "Checkbox border and Switch track, unchecked",
    },
    "unchecked control edge",
    ["page", "card", "popover"]
  ),
  ...onEach(
    {
      kind: "ui",
      fg: "primary",
      where: "checked Checkbox and Switch, pressed Toggle, Progress, status ok",
    },
    "primary fill",
    ["page", "card", "popover"]
  ),
  {
    id: "checked switch thumb",
    kind: "ui",
    fg: "background",
    on: ["primary"],
    dark: { fg: "primary-foreground" },
    where: "Switch thumb on the checked track",
  },
  {
    id: "unchecked switch thumb",
    kind: "ui",
    fg: "background",
    on: ["muted-foreground"],
    where: "Switch thumb on the unchecked track",
  },
  {
    id: "progress indicator on track",
    kind: "ui",
    fg: "primary",
    on: ["muted"],
    where: "Progress",
  },
  ...onEach(
    { kind: "ui", fg: "ring", where: "focus-visible border" },
    "focus ring",
    ["page", "card", "popover"]
  ),
  {
    id: "sidebar focus ring",
    kind: "ui",
    fg: "sidebar-ring",
    on: ["sidebar"],
    where: "sidebar focus-visible ring",
  },

  // ---- Chart marks and status bars (graphics) ----
  ...[
    "chart-1",
    "chart-2",
    "chart-3",
    "chart-4",
    "chart-5",
    "chart-positive",
    "chart-negative",
    "destructive",
  ].map((token): Pair => ({
    id: `${token} mark`,
    kind: "ui",
    fg: token,
    on: ["card"],
    where: "ChartCard series, Sankey, StatusTimeline bars",
  })),
]

/*
 * AppIcon tiles use fixed Flexoki steps rather than tokens. The tile is
 * aria-hidden beside the app's name, so its initial is a graphic (3:1).
 */
export const APP_ICON_HUES = [
  "red",
  "orange",
  "yellow",
  "green",
  "cyan",
  "blue",
  "purple",
  "magenta",
]

export const appIconPairs = (theme: Theme) =>
  APP_ICON_HUES.map((hue) => ({
    id: `AppIcon ${hue}`,
    fg: theme === "light" ? "--flexoki-paper" : "--flexoki-black",
    on: [`--flexoki-${hue}-${theme === "light" ? 600 : 400}`],
  }))
