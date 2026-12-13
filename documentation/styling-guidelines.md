# Styling Guidelines

## Baseline

- Tailwind CSS v4 is the styling engine.
- Color tokens live in `src/routes/layout.css`; non-color sizing tokens
  (typography, spacing, radius, elevation, breakpoints, containers, icons) are
  defined in `src/shared/design/tokens/tokens.ts` and generated into the theme.
  See [`design-tokens.md`](./design-tokens.md).
- shadcn-svelte uses `new-york` style.
- shadcn-svelte primitives belong in `src/shared/ui/primitives`.
- Feature-specific UI belongs in modules unless it has a real shared contract.

## Tokens

Prefer semantic tokens:

- `bg-background`
- `text-foreground`
- `bg-card`
- `border-border`
- `text-muted-foreground`
- `bg-primary`
- `text-primary-foreground`
- `ring-ring`

Avoid raw color palette utilities in feature code. If a raw color is required for a one-off visual, keep it local and document the reason in the component only when the reason is not obvious.

## Shared palette — single source of truth

The semantic color tokens in `src/routes/layout.css` are kept in 1:1 sync with
the eDoctor mobile application, which is the **canonical source** (U-03.4). The
canonical values live in:

- `application/src/shared/preferences/theme/light/index.ts`
- `application/src/shared/preferences/theme/dark/index.ts`

Rule: **a colour changes in the application first, then is copied here.**
`tests/architecture/color-parity.test.ts` («U-03.4: …») reads both files and
fails on a missing, extra or reordered name, a different value (light and
dark) or a name `@theme inline` does not map to `--color-<name>`. The shared
names, in the application's order: `background`, `foreground`, `card`,
`card-foreground`, `popover`, `popover-foreground`, `primary`,
`primary-foreground`, `primary-text`, `secondary`, `secondary-foreground`,
`accent`, `accent-foreground`, `rating`, `muted`, `muted-foreground`, `chip`, `border`,
`line`, `line-2`, `input`, `ring`, `media-scrim`, `overlay`, `success`, `success-foreground`,
`success-text`, `warning`, `warning-foreground`, `warning-icon`, `danger`,
`danger-foreground`, `danger-text`, `destructive`, `destructive-foreground`.
The frontend stores them as hex (matching the application) so the two files can
be compared directly. Status read as **text** uses the `*-text` names
(`text-danger-text`, `text-success-text`), never the fill (`text-danger`).
`chart-1…5` and `sidebar-*` are web-only shadcn names without a consumer (the
guard ignores them; they are on the end-of-wave list).

`overlay` (`#00000080`, the same in light and dark) is the dimmed backdrop of the
dialog and the sheet: `bg-overlay`, the application's name (search-ux S-26.6),
never a static colour with an opacity such as `bg-black/50`.

Note: `accent` is the brand pink (`#BE185D`). It is reserved for intentional
brand elements (ratings, favorites, accent CTAs). shadcn primitives that use
`accent` only as a subtle hover/highlight surface (button `ghost`/`outline`,
select item) use `muted`/`foreground` instead so the brand pink is not applied
as a low-contrast background.

## Named tokens over raw values

No rem and no per-component sizes: every size is a named class from the central
scale (owner decision, search-ux S-05 … S-08). Arbitrary values (`text-[18px]`,
`h-[calc(…)]`, `ring-[3px]`), steps above 24px (`h-12`, `w-42`) and hidden
steps (`p-3.75`) are rejected by `tests/architecture/scale-vocabulary.test.ts`.

The scale is defined once, in `src/shared/design/tokens/tokens.ts` — a copy of
the application's canonical `values/index.ts`, kept identical by
`tests/architecture/scale-parity.test.ts` — and generated into the theme. Full
tables and rules in [`design-tokens.md`](./design-tokens.md):

- Step: `--spacing` 4px; numeric steps only 0–6 (≤ 24px) in halves.
- Typography: `text-display-* | heading-* | title-* | body-* | label-*`, never
  under 12px, running text `body-lg` (16). Each role bakes size + weight + line
  height; add `font-*` only for an intentional override.
- Line height: `leading-flat | tight | normal | relaxed | loose`, written after
  the role.
- Touch and controls: `touch` 48 (every target), `touch-gap` 8, visible shapes
  `control-xs/sm` 32/40, controls `control-md/lg/xl` 48/56/64, rows 56/72.
- Spacing roles: `inline` 8 · `rail` 12 · `list` 16 · `grid`/`card` 24 ·
  `section` 32 · `section-lg` 48; page gutters `gutter-sm/md/lg` 24/32/48.
- Containers: `narrow` 360 · `text` 480 · `form` 560 · `dialog` 568 ·
  `content` 760 · `listing` 1120 · `page` 1440 · `wide` 1920.
- Radii: `xs` 4 · `sm` 8 · `md` 12 · `lg` 16 · `xl` 24 (+ `full`/`none`) — the
  application's five steps, and ONE web-only sixth, `panel` 32 (`rounded-panel`,
  U-25.4): only the web's panels and windows from 744 (the search panel, the filters
  window); see `design-tokens.md`.
- Elevation: `shadow-raised | overlay | floating | soft | bar` — the only
  shadows: the generated theme resets `--shadow-*`, so Tailwind's
  `shadow-xs | sm | md | lg …` do not exist (U-03.4).
- Icons: `icon-xs` 12 · `icon-sm` 16 · `icon-md` 20 · `icon-lg` 24 · `icon-xl` 32.
- Container: `container-page` (centered, `max-w-page`, gutters per breakpoint);
  `container-bleed` for rails that run into the gutters.

When a dimension repeats or encodes a design decision, add a name to the
canonical file (shared) or to `platform` in `tokens/index.ts` (web-only) rather
than inlining a value.

## Shared control spec

Every interactive element is at least **48 × 48** (`touch`), with 8px
(`touch-gap`) between neighbouring targets; the visible shape may be smaller and
sits centered in the box (`size-touch` button around a `size-control-sm` circle,
a checkbox box, a switch track or a slider dot). This replaces the former
"compact" 28 / 32 / 36 control scale. The few exceptions (segments of one
control, calendar cells, the web switch track) are listed in
[`design-tokens.md`](./design-tokens.md) (touch targets).

Text inputs, selects, comboboxes and search controls share one look with the
application: `rounded-md`, a 1px `border-input`, `bg-card`, a border-color focus
(`focus-visible:border-ring`) and 16px text at every size (iOS Safari zooms into
a focused field under 16). The sizes are the application's (U-07.1): the bare
`Input` is `sm | md | lg` (`md` by default; 48 / 48 / 56 with `px-3 | px-3.5 |
px-4`, `inputSizes`) and the `Textarea` `sm | md | lg` (its min-heights and
insets). The field family (text, password, phone fields, the combobox and the
date of birth) is `FieldSize` = `default | lg | xl` (48 / 56 / 64): the box is
`fieldSizes` in `input.svelte`, the label `FloatingLabel` (below); the select
trigger keeps its own `default | lg | xl` map. A page that relied on the former
Input default keeps its look with an explicit size and class (declared per
consumer in the round's report). Buttons use the same heights (`default` 48, `lg` 56) and keep the
shadcn focus ring (`ring-3`); a round icon control is `IconButton` (48 × 48
touch box around the application's looks), not a button size. Its look is typed
as the application's (its delta R1): the `scrim` is the 48 circle only, the `tile`
the 48 or 64 square, the lift (`elevated`, `shadow-floating`, the application's
`shadowStyle`) only on a shape that is its own target (48 / 64), and a
`decorative` button draws its shape alone (no 48 box). The caller's `class`
places an icon button but never sizes it (`tests/architecture/touch-targets.test.ts`).

The overlays keep the application's sizes: `Dialog` without a `size` is
`max-w-text` (480) with 24 to the screen's edges on the phone (`inset-x-6`, the
application's backdrop `p-6`), a side `Sheet` `w-3/4 max-w-narrow` (360), and their
«×» is the 48 box in the panel's corner with the 16 glyph at 70 %. Every modal layer
(`Dialog`, `Sheet`, `Drawer`/`BottomSheet`, the modal templates) closes on a press on
ITS backdrop and on an Escape pressed inside it (`escapeKeydown`), never on a
pointer-down anywhere on the page: a Select, Popover or menu of its content (in a
portal) keeps it open, and a panel that takes Escape first (`preventDefault`) does
too. The layers that are not modal (popover, menu, combobox, tooltip: the
`dismissable` action, a capture listener on the document) take Escape first and
consume it, so with a popover open in a modal the first Escape closes the popover
and the second the modal. That order holds for one level: two `dismissable` layers
open one inside the other close the OUTER one first (their listeners run in the
order they opened), a known limit, not a regression (review R2, NIT-R2-2). Panels
can take the focus (`tabindex=-1`) and draw no browser outline (`outline-none`): a
modal layer that opens puts the focus on its panel, never on its «×» (U-09.7,
`focusTrap` `initialFocus: 'container'`, the default); the first Tab reaches the «×»
(first in the DOM), the trap and the focus given back on closing stay. Every
floating layer enters AND leaves (U-09.8), in CSS (U-12.2, «Motion» below): the backdrops fade,
a dialog, popover, menu, list or hover card grows from 95 % (a tooltip from 90 %) and
fades (250 ms, Airbnb's curve), a side `Sheet` (the `SiteNavbar` menu) slides in from
its side and back, a `Drawer` / `BottomSheet` rises and descends on 250 ms `expoOut`
(gorhom's Android curve, near its iOS spring of ~0.26 s), the modal templates zoom on
the application's 220 ms. They play whatever the device's motion setting (U-12.1).

`Button` is the application's `atoms/button` (U-03.1, card K1.1): `label`,
`tone` (`primary | secondary | accent | contrast | ghost | muted | outline`),
`size` (`default | lg`), `radius` (`sm | md | lg | full`, default `md`),
`labelCase` (`normal | uppercase`, default `normal`), `bordered`, a `leading`
snippet, `loading`, and `href` (renders `<a>`). An element that must stay
another component (an overlay's trigger or close) takes the same look with
`buttonClasses({ tone, size, radius })`.

The `stepper` molecule is the number control for forms, identical to the
application's `app-stepper` (search-ux S-26.4): its whole title above a 56 box
(`min-h-control-lg`), «−» left, the number centred (typed, `inputmode="numeric"`),
«+» right, both 48 × 48 (Ionicons `remove` / `add`) and disabled at their bound,
the helper/error line below. The input is the one `spinbutton` (ArrowUp/ArrowDown
step it; `aria-valuetext` is the number as shown and a blank box is the caller's
`emptyValueLabel`, never «0»); the buttons stay out of the Tab order. Their names
and the blank value are **required props** (`decreaseLabel` / `increaseLabel` /
`emptyValueLabel`): the shared UI reads no locale (U-02.1, U-03.5), so a page
passes `m.stepper_*({}, { locale })`. The former `number-field` is gone (owner,
U-06.12): the stepper is the one number control. Its `variant="counter"` (wave 3,
W8-Δ4, U-110.3: Airbnb's counters, the sign-up's floor) is the same control in
ONE 64 box (`min-h-control-xl`, its border inside the 64 as the prototype's
border-box): the title inside on the left (16), «−» value «+»
on the right — each «−» / «+» a 36 circle on a `muted-foreground` line drawn 6
inside its 48 target (`inset-1.5`), a third at its bound; the value 16/500, at
least 64 wide (`min-w-control-xl`) so the circles keep their place.

Each `slider` thumb says its value as the screen shows it: `aria-valuetext`
from `formatValue(value, thumbIndex)`, the plain number by default (search-ux
S-26.9, the application's name). The range-histogram passes its pills' text — the caller's
required `formatValue` (U-03.11: «80 €», «420+ €» at the ceiling) — and the stepped-range the stop's label.

Separately, several visual primitives and overlays expose an **opt-in**,
generic `size` prop (a distinct concept from the control sizes above, and from
the button scale). Where the application has the component, the names and the
geometry are its own (U-07.1): `Avatar` `sm | md | lg | xl`, `Checkbox`,
`RadioGroupItem` (ring 20 / 24 / 32, dot 10 / 12 / 16), `Switch` (the shared
`switchGeometry`), `Toggle` and `InputOTP` `sm | md | lg`, `Progress` `sm | md`,
all `md` by default. `Badge` is `sm | md`; the overlays are `sm | md | lg`
(`DialogSize`, `SheetSize`, `DrawerSize`, `PopoverSize`, `HoverCardSize`, R7-2: the
application's names; `Dialog` `sm` 480 by default, `HoverCard` `md` the application's
256); `SliderSize` keeps `sm | default | lg`; `Card` has no size (the application's
one shell, U-09.2). Each component owns its type and applies it
through a local size map whose values are named tokens. `size` scales
the visible parts together (box and glyph for checkbox/radio, track + thumb +
travel for switch and slider, panel width/height for dialog/sheet/drawer/popover/
hover-card); the touch box stays 48 at every size.

### Motion (U-12)

Every motion of the web is CSS of Tailwind on the `motion` tokens (`duration-<name>`
`ease-<name>`, `design-tokens.md`), never a JS library, a Svelte transition or a class
of `tw-animate-css` (U-12.2), and none of it reads the device's motion setting: no
`motion-reduce:` / `motion-safe:`, no `prefers-reduced-motion` (U-12.1, the owner's Mac
has «Reduce motion» on and must see them, as on flowbite). No coloured flash on what a link
or a choice lands on: it scrolls and opens, and nothing lights up (U-100,
`tests/architecture/no-focus-flash.test.ts`). `tests/architecture/motion.test.ts`
guards both.

- **A layer** (`Dialog`, `Sheet`, `Drawer` / `BottomSheet`, `ModalScreenSurface`,
  `Popover`, `DropdownMenu`, `Select`, `Combobox`'s list, `Tooltip`, `HoverCard`,
  `SearchPanel`) enters with `starting:` (`@starting-style`: its first style, which a
  node moved to `<body>` by `use:portal` gets again there) and leaves with
  `data-[state=closed]:`, through `transition-[…] duration-<token> ease-<token>`. The
  one helper is `Presence` (`$shared/lib/headless/presence.svelte.ts`): render while
  `present`, `data-state={state}`, `inert={closing}`, `use:presence.track` on each node
  that leaves; it removes the layer once each tracked node's OWN `transitionend` fired
  (a child's does not count), at once when nothing moves, or at the token's duration
  and a 50 ms grace (`leaveTimeout`). Opening again on the way out keeps the nodes, so
  the CSS turns back from where it is. The trap, Escape and the outside press let go as
  the leave starts (`enabled: presence.open`), which gives the focus back to the trigger
  then; the scroll lock goes with the node, when the leave ends (so with bars that take
  room the page under a backdrop still fading never shifts; opening again on the way out
  keeps the one lock). A `Drawer` slides on `translate` while a drag moves it on
  `transform`: a drag that closes it leaves from there, and its backdrop fades from the
  dimming the drag reached.
- **The modal surface's zoom** (`ModalScreenSurface`) measures where CSS drew it, writes
  the tapped control's place, size and corner into `--modal-zoom-from` / `--modal-zoom-radius`
  (the `modal-zoom-from` utility of `layout.css`) and puts the node back in its place,
  so `starting:modal-zoom-from` opens it from the control; on closing it measures again
  when it is at rest (mid-zoom its box carries the zoom, so it keeps the end of the opening)
  and `data-[state=closed]:modal-zoom-from` closes it there (220 ms, `ease-zoom-in`, then
  `ease-zoom-out`). Its panel rises 18 and fades in only past 35 % of the zoom
  (`ease-modal-panel-in | out`, the application's `panelStyle`).
- **A pill that moves** is ONE node whose `transform` (and size) changes, so its CSS
  transition carries it: `SegmentedControl` (180 ms `segment`, placed by CSS from the
  first render), `Tabs` (the same 180 ms, from the chosen tab's measured box with `offset*`
  and a `ResizeObserver`; until measured, or while its box is empty in a hidden parent, the
  chosen tab draws its own `bg-card shadow-raised` surface, then the pill takes it over in
  place, across or down; a vertical list stretches every tab to its own width, U-13.1) and
  `SearchBar` (250 ms `standard`, measured the same way; it fades
  in on its segment when the bar opens and out where it is when it closes, never sliding
  from a corner).
- **The `Accordion`** opens and closes its one grid row `0fr ⇔ 1fr` with the opacity
  (220 ms `accordion`), its cell `min-h-0 overflow-hidden`; the chevron turns 180°.
- **Every floating label** moves its `translate` / `scale` (and `left` beside a leading
  icon) on 200 ms `label`, the colour at once (`FloatingLabel`, below).
- **A photo that arrives** (`CollapsingHero`, U-14.1, the application's structure): its node (`<id>-reveal`, the
  photo and its «1 / N» pill, U-14.5) fades 0 ⇒ 1 on `transition-opacity duration-reveal ease-standard` (Airbnb's 0.8 s) once the photo's `load` fires
  (`data-loaded`), over the muted fill (`<id>-waiting`) that goes when that node's own `transitionend` fires or on the
  token's clock (`leaveTimeout('reveal')`). Every FIRST showing of an address fades in, even one the browser already
  decoded at mount (`complete` with a size: cache, or loaded before hydration); only an address shown before in the
  session (a module `Set`, the application's `loadedPhotos`, filled only in the browser) shows at once, without the
  fade or the fill (U-14.5). The node's style is committed at opacity 0 (`getBoundingClientRect`) before
  `data-loaded` turns it 1: `@starting-style` cannot give the start, as its `opacity: 0` loses to the more specific
  `data-[loaded=true]:` rule.

## Pressable (U-28.4)

What presses looks pressable, in the components (the owner, 29/10; Airbnb measured):

- **Cursor:** `src/routes/layout.css` `@layer base` gives `cursor: pointer` to `button:not(:disabled)`, the
  pressable roles (`button`, `radio`, `checkbox`, `switch`, `tab`, `option`, `menuitem*`, not while `:disabled` or
  `aria-disabled=true`), `summary`, `select:not(:disabled)` and a `label` that holds or sits beside (`for`) a
  pressable control, and `cursor: not-allowed` to `:disabled` / `[aria-disabled=true]` (Tailwind 4 draws buttons with
  the default cursor: its upgrade guide's own fix, widened). It is under every utility, so a cursor of the kit wins
  (`cursor-grab`, `cursor-text`); the menu, select and command items no longer write `cursor-default`. `Button`,
  `TextButton` and `TabsTrigger` no longer take `disabled:pointer-events-none` (a disabled button refuses its press
  by itself and shows `not-allowed`); a blocked link keeps `aria-disabled:pointer-events-none`. U-31.1 (the owner,
  29/10): a disabled `Toggle` / `ToggleGroup` item takes the pointer too (so `not-allowed`), its hover undone by
  `disabled:bg-transparent disabled:text-muted-foreground` (after `hover:`, before the pressed `data-[state=on]:` in
  Tailwind's variant order: the pressed look stays); a disabled day of the `Calendar` and a disabled `Slider`'s thumb
  keep letting the pointer through (no hover reaches them) and show `not-allowed` through their cell
  (`has-[:disabled]:cursor-not-allowed`) and the slider (`cursor-not-allowed`); an enabled thumb keeps `cursor-grab`.
- **Focus from the keyboard:** every control the keyboard reaches shows it — the uploader's «Προσθήκη περισσοτέρων»
  draws the kit's ring on its tile's corner (`rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50`, U-31.1);
  a field that drives a listbox with the arrows names the active option (`aria-activedescendant`, each option with
  its ONE id): `SearchField`, `SearchBar`, `Command` and the `Combobox` (U-31.1).
- **Hover**, only with a pointer (`can-hover:`), on `transition-colors duration-standard ease-standard`, never on
  the chosen or the disabled look (`enabled:` / `not-disabled:` / the state's own class): a bordered choice (outline
  chip, selectable card, checkbox box and row, radio ring, pill tab, day / time / date card, select trigger, the idle
  filter button, a bordered option row, the launcher field) darkens its border to `foreground`; a round icon control
  and the map's buttons take the light fill (`bg-foreground/5`; the photo's scrim its whole white, a tint one step
  stronger), as an unchosen segment, a row (`ListItem`, `OptionRow`, `InfoRow`), the stepper's «−» / «+», a banner's
  «×» and the action bar's secondary; a `Button` tone a shade lighter (`/90`) or a step stronger; a text action its
  underline (an underlined one twice as thick); a card that is a button (`StepCard`, the home's search pill) lifts;
  the heart over a photo grows 8 % (the map pin's). What already had a hover keeps it.
- **No hover, by the caller (wave 3, U-100, D-W3-27):** a component of the kit that draws a hover takes `hover`
  (`true` by default, the hover above); `hover={false}` draws no colour under the pointer and keeps every other state
  (the components are listed in `shared.md`, each spec guards both values). The booking's frame and buttons and the
  doctor's sign-up pass it everywhere, «Πίσω» / «Επόμενο» included. The availability picker the booking takes from the
  profile, the map's «+» / «−» and the search field's «×» keep their hover (D-W3-30; whether they lose it too is the
  owner's to decide).
- **Semantics:** every press is a `<a href>`, a `<button>`, an input or a role with its keys; a backdrop that closes
  on a press is `aria-hidden` (Escape is its key); the card's «🔒 Συνδεθείτε για κόστος» (`span role="button"`,
  U-27.4 f1b) is the known inline exception (`tests/architecture/pressable.test.ts`).

## Components

- Use the in-house primitives in `src/shared/ui/primitives` for common controls.
- Build new headless behaviour on `src/shared/lib/headless`; do not add an
  external UI component library (no Bits UI).
- Keep primitives low-level and domain-free.
- Put domain composition in module UI slices.
- Do not create nested card layouts unless the inner card is a repeated item, modal, or genuinely framed tool.

### Card kit (wave 0, dyad 3)

The application's cards, unit for unit (cards K3.1–K3.7); every word, number and
amount comes formatted from the caller (U-02.1: «4,9» / «4.9», «Από 40 €» /
«From €40», «Νέο», «0,1 χλμ» are the page's, S-31.1–S-31.3):

- `MediaCard` (organism) — the photo on top (`imageClass`, a `media` height such
  as `h-card-rail-media tablet:h-card-rail-media-lg`; the 4:3 `aspect` is an option
  a screen may choose, never the default), `loading="lazy"` unless the caller says
  `eager`, and the no-photo silhouette both without a photo and when it does not
  load (S-32.8 / S-32.13). Snippets `media` (a gallery instead of the photo),
  `badge`, `action`, `overlay`, `children`; `variant` `plain` or `framed` (`bg-card
shadow-raised rounded-xl p-3`). With `href` + `linkLabel` the WHOLE card is one
  link, as Airbnb's: an empty `<a>` under the photo and the words, which let a
  press through (`pointer-events-none`), while their own links and buttons (the
  heart, a «Συνδεθείτε για κόστος», a gallery) sit over it, outside the link.
- `PhotoCarousel` (organism) — a `scroll-snap` track, one photo a page; only the
  shown photo and its `neighborWindow` neighbours mount an `<img>`; dots over the
  photo, or a «2 / 5» counter (`counterLabel`); ‹ › only with `scrollLabels`, from
  `laptop:` (`controlsFrom`), the `Carousel`'s arrows (`carouselArrowClasses`, U-09.3): ON the photo, 12 from
  its sides, centred on its height, the 32 circle of the 90 % white scrim with a shadow and the 12 chevron; with
  a pointer (`can-hover:`) on hover or focus, on touch always; gone at the ends. A cover that
  does not load turns the whole gallery into one silhouette, without dots, counter
  or arrows (S-32.13). Inside a card link (`href`) every photo opens it too, as a
  pointer-only twin (`tabindex=-1`, `aria-hidden`).
- `ThumbnailCard` (molecule) — the profile's article card; a photo that does not
  load leaves the muted box, no silhouette (U-03.11).
- `Rating` (primitive) — `inline` (the card's star + score), `stat`, `value`,
  `stars`; stars in the `rating` colour (S-32.11); `aria-label` makes it one image.
- `LaurelScore` (molecule) — `normal`, `large`, `score`, `filled` laurels in the
  `rating` colour with the firmer stroke.
- `PriceLabel` (primitive) — `kind` `amount` · `action` · `note` in `placement`
  `card` · `card-list` · `bar` · `offer`: the application's twelve looks; the
  action is the kit's `TextButton` (48 box, `onAction` or `href`).
- `MapThumbnail` (primitive) — the decorative mini map, inert and hidden: the three roads at the
  application's angles (`rotate-[18deg]`, `-rotate-[12deg]`, `rotate-[10deg]`); angles are not lengths, so
  an arbitrary angle is allowed where a size never is (S-05.4).
- `MetaRow` (molecule) — the card's wrapping line of facts (glyph + words), with
  the application's tones (`primary` words are `primary-text`, S-32.19).
- `GuidanceCard` (organism, U-14.2) — the application's, class for class: the `Card` shell with `gap-6`, the
  `eyebrow` pill on the accent tint, the `heading` title, the body, then one tinted row per rule (primary, accent,
  muted; a fourth and later muted). Its API is the application's (`eyebrow`, `title`, `body`, `rules`, `class`); the
  words are the caller's and it gives no role (text, as the application's views).

### Search and filters kit (wave 0, dyad 4)

The application's search units (cards K4.1–K4.7) plus the web's Airbnb bar (U-05.4); every word, value and
count comes from the caller (U-02.1), the zones only by CSS (U-03.1):

- `SearchTrigger` (molecule) — the floating card pill, one line (search glyph + words) or two (title over a
  muted line); `onclick` without an action ⇒ inert; `layoutOf(element)` gives the rect a modal zooms out of.
  `hideFrom="tablet"` (default) hides it from 744, where `SearchBar` takes over; `none` keeps it everywhere.
- `SearchBar` (organism, web only) — from 744 (`hidden tablet:block`): the segments in one `min-h-search-pill`
  pill, from 950 Airbnb's 850 × 66 (`split:max-w-search-bar-w`, `split:min-h-search-bar-h`, U-05.5); the open
  segment is a card «island» on the muted bar — ONE white pill (`search-bar-pill`) measured from the open
  segment's box in the row, that moves as a whole (place, width, height) to the next segment either way (250 ms,
  Airbnb's curve, U-12.3), fades in on its segment when the bar opens and out in place when it closes, and keeps
  the panel's content while that fades out — its panel under the bar; the accent search button grows its words
  while a panel is open. A segment with `search` («Τι», «Πού») is typed in the bar while open (U-05.6): the
  island is the field's label, the `<input role="combobox">` drives the panel's listbox (`aria-activedescendant`,
  `handleListboxKeydown`; Enter commits through `search.onCommit`), the panel snippet gets
  `{ listboxId, activeId }` to wrap its `option` rows in. Choosing one step and moving on to the next (Airbnb's
  «Πού ⇒ Πότε») is the caller's `active`; the keyboard's focus follows it — the new segment's field or button,
  the closed one's button after Escape — unless the user took it outside the bar (MINOR-3). Wave 1.0 (U-23.2):
  the open bar is Airbnb's grey (`#ebeef2`, not the kit's beige `bg-muted`): the card with a 12 % tint of
  `muted-foreground` laid over it (`bg-card bg-linear-to-r from-muted-foreground/12 to-muted-foreground/12`,
  #ebedf0, no new colour name); a segment's value is one line cut by «…» where its room ends (`truncate`, the
  prototype's mid-word «Προσθήκη διαθε…» at 744); the pill is measured again when ANY segment's box changes; the
  panel is Airbnb's `tablet:w-search-panel-w` (424) × `tablet:rounded-panel` (32, U-25.4), at most
  `tablet:max-h-sheet-sm`, from the bar's left edge, the last segment's («Πότε») from its right (`data-align="end"`).
- `SearchPanel` (organism, web only) — the generic shell of a search panel: below 744 the whole screen with the
  search modal's header and a pinned footer (modal: focus trap, scroll lock), from 744 a dropdown card under its
  `relative` parent (not modal). CSS picks the shape; the panel reads its own computed `position` to know which
  behaviour applies (`coversScreen`), never the width. Escape and a press outside (not on `anchor`) close it, only
  while it is drawn (an open panel inside the bar hidden below 744 takes no key and no press of the page).
- `SearchSummaryBar` (molecule) — the results bar: «←», the two-line pill, the filters `IconButton` with its
  count; the pill and the filter button hand their rect to `onOpenSearch` / `onOpenFilters`; `testId` names the
  bar, `testIdPrefix` its three controls (the application's `testID` + `testIDPrefix`).
- `SearchField` (molecule) — typed per `variant`, as the application's: `launcher` (a button drawn as a field,
  `onclick`, no typing or clear), `active` (dark 2px, «‹» and the tinted clear, each with its name), `inset` (the
  former search input, glyph inside, bare clear named by the caller or `common_clear_search`; 16 text as every
  web field). With `listboxId` +
  `optionIds` it is a combobox: the arrows move `activeId` (`aria-activedescendant`, `handleListboxKeydown` in
  `src/shared/lib/headless`), Enter commits it, Home and End stay the caret's (APG), the focus stays in the field
  (the `command` precedent).
- `OptionRow` (molecule) — the 56 row with the 40 tile, the label (bold match with `query`), the muted line, the
  count and the check; `accessibilityRole` `button` · `radio` · `option` (web only: a row of a combobox list,
  `aria-selected` on the keyboard's row, drawn with the focus ring, a press keeps the focus in the field). Its
  name is the label alone (the application's `accessibilityLabel`), the muted line and the count its
  description. `SuggestionGroupHeader` names a group, above the listbox (only options inside it);
  `HighlightText` (primitive) folds case and Greek accents (`foldSearchText` in `src/shared/lib/text`).
  Wave 1.0 (U-21/U-23.2, Airbnb's search rows): `OptionRow size="xl"` (the 72 row, the 56 `size-tile` tile corner
  12, the 15 name in its regular weight, a 14 muted line that takes two lines before «…»), `tileTone="primary"`
  (the blue glyph on a blue tile, «Κοντά μου»), `queryMatch="word-start"` (bold only at the start of a word,
  `HighlightText match`); `OptionRowSkeleton size="xl"`; `SuggestionGroupHeader size="sm" tone="muted"` (12/600
  grey group words).
- `StepCard` (molecule, web, U-21/U-23.2) — Airbnb's search cards on the phone: closed, one 56 line on the card
  (corner 24) — the label muted left, the choice or the placeholder 600 right, cut by «…»; open (`expanded`), a
  `section` named by its 24/700 title over the caller's content, rising in on `starting:` (250 ms). One open at a
  time is the caller's. The search window's list scrolls inside the open card and fades at its lower edge
  (`edge-fade-bottom`, `layout.css`: a mask from the content to nothing over the last 15 %).
- `ActionBar primaryShape="pill"` — the full round of the search's «Αναζήτηση» (U-23.1, on purpose unlike Airbnb).
  Wave 1.0 (U-24.3): `primaryTone="contrast"` the dark `secondary` of the filters' «Εμφάνιση N γιατρών»;
  `singleLine` never wraps (16 a side and 8 between on the phone, 24 / 16 from 744, the labels `whitespace-nowrap`).
- 🔴 A third party's CSS outside every cascade layer (`maplibre-gl.css`) beats every Tailwind 4 utility
  (`@layer utilities`), whatever the specificity or order: a node a library manages takes no utility of a property
  its CSS sets (position, overflow, font) — it only fills (`size-full`) and a frame of ours places it (MAJOR-1 of
  D3 r1: the map's `absolute inset-0` became `position: relative`, 0 high).
- Results (wave 1.0, U-24.4): `MapView` (organism) — MapLibre made only in the browser once its box has a size
  (`import('maplibre-gl')` and its worker file, `remove()` with the page), the caller's `styleUrl` (the ONE
  `$shared/config/map`), `name:<labelLanguage>` first on the symbol layers that write a name, the attribution
  kept, the caller's `pin` snippet centred on each point (`isolate`: the page's layers stay above every pin), the
  camera fitted to the points. `MapPricePin` — the white 28 pill (13/700) or the 14 dark dot, `selected` dark (the
  dot accent) and 8 % bigger, `hot` bigger. `MapPinCard` — one link over the whole card (U-27.4: an empty `<a>`
  under the photo and the lines, as the `MediaCard`'s, so a button of the lines is its own target outside it; the
  link's focus ring is the card's own, `has-[…:focus-visible]:ring-3`), the 128 photo left, the lines, its own «×»,
  rising in on `starting:` (the page keys it by the pin). `MapSheet` (organism) — the phone's list over the map,
  `snap` `peek | half | full` on the `sheet` token (the first scroll ⇒ `full`, the handle ⇒ `half`; `peek` and
  `half` show the list from its top, `scrollTop = 0`), a plain column from 744 (no top room of its own). The handle
  is a control only at the strip (at half the grip is only drawn; pressed, the focus goes to the sheet), and at the
  strip below 744 only the header stays reachable: what follows it is `max-tablet:` invisible (NIT-7, app = web).
  U-27.1 (app = web, Airbnb's, measured): below 744 a finger (or the mouse on the 48 top strip) carries the sheet
  1:1 between full and the strip — from its top at every rest, and from its list off `full`, where the list does not
  scroll (`max-tablet:touch-none`); at `full` the list scrolls natively and a pull DOWN from the top strip, or from a
  list at its top, moves the sheet (the one non-passive `touchmove` listener stops that scroll at its first move).
  During the drag the sheet is the whole stage high, moved by `transform` alone, no transition; let go, it rests at
  `mapSheetRestFor(offset, velocity, rests)` (the application's rule: at least `MAP_SHEET_FLING_VELOCITY`, 500 px/s,
  ⇒ the next rest that way, else the nearest; `mapSheetOffsetOf` the three rests) on the `sheet` token from where it
  was let go; the click of a drag's release opens nothing. The wheel, the keys and assistive tech keep the old way
  (a scroll at half ⇒ `full`). From 744 nothing moves (the sheet reads its own computed `position`). `MapView`
  takes `fitKey` (the camera fits once per search, a next page leaves it) and `fitPadding` (the results keep the
  phone sheet's half clear, `MAP_SHEET_HALF_SHARE`); Escape and the pin card's «×» give the focus back to its pin.
  U-27.2: `zoomControls={{ zoomInLabel, zoomOutLabel }}` draws Airbnb's «+» / «−» from 744 (none below it: the
  phone pinches): ONE pill 40 × 81 (two 40 halves, a 1 px `border` line) 16 from the map's top and right,
  `bg-card/92.5` (the theme's card), `rounded-full`, `shadow-overlay` + a 1 px `ring-foreground/2`, `icon-sm`
  glyphs, drawn once behind two 48 targets (`size-touch`, none over the other) with the kit's ring on the focused
  half; each steps MapLibre's zoom on its own motion (`zoomIn` / `zoomOut` with `essential: true`, so the device's
  motion setting never skips it, U-12.1) and is `disabled` at its limit (`getMaxZoom()`, `getMinZoom(true)`: the
  world fitting the box), read on `load`, `zoom` and `resize`; they sit above the pins, inside the map's `isolate`.
  While they show (from 744) a fit keeps their column clear: at least 72 on the right (16 + 40 + 16,
  `withZoomColumn`), the caller's room on the other sides; below 744 the room is the caller's alone (f1b).
  U-28.2 (Airbnb, measured at 1128 · 1440 · 1920): `expandControl={{ expanded, expandLabel, collapseLabel,
onExpandedChange }}` draws, from 1128 only, the round «⤢» (`expand-outline`) as the right column's first target —
  the zoom's look in a 40 circle 16 from the top and the right — and the zoom follows 8 under its 48 box (its pill at
  72; below 1128 the circle is not drawn and the zoom is back at 16); while `expanded` the SAME node is the «×»
  (`close`, the caller's `collapseLabel`), so the focus stays on it. `hideControl={{ label, onHide }}` draws the
  «Απόκρυψη χάρτη» pill at the top left (16 / 16, 40 high, 14/600, the same look), from 1128 only and never while
  expanded; while it shows a fit keeps its band (72 at the top, `withHideBand`). The caller owns the state and lays
  the map out; the profile's map passes neither. The results (U-28.1): from 1128 the list on 2/3 and the map on 1/3
  (`laptop:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]`, 24 apart), the list's columns 2 · 3 · 4 from 1128 · 1440 · 1920;
  expanded, the map on the whole stage (the sheet with the count, the cards and the legal line `laptop:hidden`, the
  page at its top); hidden, no map and the list 3 · 4 · 5 with the floating «Εμφάνιση χάρτη» of 744–1127 drawn from
  1128 too. Every class the three states change is a `laptop:` one; the state is the page's (no address, no storage).
  From 1128 the pin's card is at most 360 and keeps 12 from the map's sides (`laptop:inset-x-3 laptop:mx-auto
laptop:max-w-narrow`).
  `FilterButton` — `circle` (its own 40 circle in the 48 box: the whole 1 `border` hairline at rest, §7.3, the 2
  dark ring + the count badge with filters) or `pill` («⚙ Φίλτρα [2]», the inset 2 ring + the dark badge).
  `Chip variant="outline"` and the selected `SelectableCard` read 2 dark through an inset `ring-1` inside the 1
  border (nothing reflows); a chip's count sits on its label's baseline. U-28.3: `SelectableCards size` /
  `SelectableCard size` — `md` (the default, the application's: `p-6`, the `title-md` title 4 over the line, the cards
  12 apart) or `sm` (the web filters' «Ταξινόμηση»: `px-4 py-3`, the 16/600 title 2 over the 14 muted line, both
  `leading-tight`, the cards 8 apart, a card of ~66; `selectableCardSizes`); the caller's glyph keeps its size
  (`icon-md` beside `sm`). `FullscreenModalTemplate shape="sheet"` —
  the filters: a sheet 12 under the top with the 24 corner and the dimmed page below 744, the 568 / 32 window at
  most `max-h-window` (the screen less 80) from 744, its header Airbnb's (`ModalHeader plain`: a bare «×», a
  hairline under it). `SelectableCards labelledBy` (web only) names the group by the caller's own heading. The results' layout per zone is CSS only (`max-tablet:`,
  `tablet:max-laptop:`, `laptop:`; `map-pane-sticky` in `layout.css`).
- `Accordion` (primitive) — the application's API: `collapsible` and `showChevron` off by default,
  `toggleOnClick`, 220 ms, the height and the opacity together (one grid row `0fr ⇔ 1fr` in CSS, U-12.6), the
  chevron turning 180° on the same 220 ms (`duration-accordion ease-accordion`, U-09.11);
  `AccordionItem variant="card"` the criteria cards: the frame over the default item's
  classes (its `last:border-b-0` kept, as the application's), the trigger's and the content's 16 inset after the
  caller's classes. The item clips (`overflow-hidden`, the application's) at the trigger's edges, so the trigger's
  ring is inset (on the card `rounded-lg`, the card's corners), as the rows inside it (`CheckboxRow`).
- `CheckboxRow` (a count of `''` is drawn), `SegmentedControl` (a radio group; the thumb placed by CSS from the
  first render, without a slide, then sliding to the chosen segment in the application's 180 ms `out(cubic)`,
  `duration-segment ease-segment`, U-09.1),
  `SelectableCards` (`options`, the application's 1px card) and `RangeHistogram` (`formatValue` required,
  U-03.11) — molecules.
- The filters dialog is no unit (U-05.1): the page composes `FullscreenModalTemplate`, `Section
variant="divided"` and `ActionBar preset="filters"` (`Showcases/Filters dialog`).

### Dates and profile kit (wave 0, dyad 5)

The application's profile units (cards K5.1–K5.11) plus the web's Airbnb photo grid (U-05.7); every word, date, time,
score and amount comes formatted from the caller (U-02.1, S-31.2, S-32.9), the zones only by CSS (U-03.1). No page uses
them yet (U-01.2). The map: MapLibre is in the web since wave 1.0 (U-26.3, the results' `MapView` on the ONE
`$shared/config/map`); the profile's `MapPreview` (K5.12) comes with the profile in wave 1.5.

- `DateStrip` (molecule) — every day in ONE sideways row (S-26.1): the application's card (`min-w-day-card-min-w`,
  `rounded-lg border`, the chosen one `border-foreground` and semibold, a closed one `opacity-40` and disabled), as wide
  as `toDayCardWidth(stripWidth)` once the strip measures its OWN width (whole cards and half the next one). It opens on
  the chosen day once, without motion, as soon as that day is drawn (days that load later too); a press ends that.
  Buttons with `aria-pressed` in a group named by the required `aria-label` (the
  `ToggleGroup` pattern): one Tab stop, the arrows, Home and End only move the focus, Enter, Space or a press choose.
  ‹ › only with `scrollLabels`, from `laptop:` (`controlsFrom`, as `Rail`), off until measured, a page = the whole
  cards in view.
- `TimeSlotGrid` (molecule) — a radio group of 48 chips named by the required `aria-label` (the arrows choose), the
  chosen one the solid `bg-primary` as
  the application's; `columns` a count or one per zone (the `ResponsiveGrid` classes, `gap-rail`); no time ⇒ the
  caller's `emptyText`. A CSS grid keeps the last row's width, so there are no spacer cells (no `-time-spacer` id).
- `DateCard` (primitive) — the 64 day card of a grid, `onclick` or `href`, named «title, subtitle» unless the caller
  names it. `PillTabs` (molecule) — content-sized pills in a scrolling `tablist` (automatic activation, as `Tabs`),
  named by its `heading` or `aria-label`; no tabs draw nothing. In a scrolling row the focus ring is inset
  (`ring-inset`), so the scroller never clips it.
- `CollapsingHero` (organism) + `OverlapSheet` (molecule) — below 744 the application's hero (`hero-h` 360 /
  `hero-h-lg` 468, the «1 / N» pill on the 75 % secondary scrim above the 32 overlap, the silhouette without or after
  a failed photo, S-32.8 / S-32.13) and the sheet that rises over it. The page drives the motion through `imageStyle`
  (on the photo and on the muted fill that waits for it) / `overlayStyle`. `loading` (U-14.1, the application's name)
  draws the kit's breathing `Skeleton` over the whole frame (`<id>-skeleton`, square as the photo it stands for, U-14.5),
  without the pill or the silhouette; the photo then fades in on `reveal` (Motion, above), its «1 / N» pill in the same
  node, so the pill lights up with it (U-14.5). The `<img>`'s own `loading`
  is `imageLoading` (`eager` by default). From 744 the hero hides (`hideFrom`, default `tablet`) and the sheet is a plain column
  (`flatFrom`, default `tablet`); `none` keeps the application's look at every width.
- `PhotoGrid` (organism, web only, U-05.7) — from 744 Airbnb's listing grid: one large photo over two columns and rows
  and a 2 × 2 block, 8 apart, `aspect-2/1`, the corners only outside (`overflow-hidden rounded-xl`); a missing or failed
  photo leaves the silhouette in its slot, none at all is one silhouette; «show all photos» (`showAll`) is the outline
  `Button` on the card surface at the bottom right; `onOpen` makes each photo a pointer-only twin and type-checks only
  with `showAll`, the keyboard's way in (WCAG 2.1.1).
- `InfoRow` (molecule) — the four rows of study D4 (`circled`, `plain`, `plain-wide`, `inline`); only `inline` acts
  (`onclick` or a `tel:` `href`), named «title value».
- `StatStrip` (molecule) — cells between hairlines, the `wrap` cell taking the rest; when a word of it overflows its
  cell (the browser does not break words, the application's text does), it takes its own line above the others
  (S-26.2). A new width of the strip itself, new `wrap.text` or a font that arrives (`document.fonts` `loadingdone`)
  try the row again; while it is the row, any change of the strip's or the wrap cell's box checks the words again (a
  `ResizeObserver` on both, never the screen).
- `ProfileSummaryCard`, `ReviewSummary`, `ReviewCard` (`rail` cut at three lines with the «more» row reserved, `list`
  whole with the aspects; the body is measured, not a hidden twin, again when its box changes or a font arrives),
  `ProfileSummaryCard`'s stats column `min-w-0` so a long label is cut (Yoga's `minWidth: 0`), `RatingDistribution`
  (accent bars named by their star; the categories' row scrolls and takes the focus, a group named by the required
  `categoriesLabel`; `bleed` `gutter-sm` | `zone`), `OfferingCard` (the caller's
  `price` snippet), `BadgeGroup` and `NumberedList` (lists the title names), `StatHighlight`, `IconButtonRow`
  (`start` 48 / `centered` 40 circles; a link with `external` opens a new tab with `rel="noreferrer"`) — molecules.
- `Avatar` takes the application's `xl` (64, initials `text-title-sm`) and `Progress` its `tone` (the indicator a
  slid pill, so its end is round as the application's).

### States kit (wave 0, dyad 6)

The application's state units (cards K6.1–K6.4) and its `Banner`, class for class; every word comes from the caller
(U-02.1), the zones only by CSS (U-03.1). The site's error page (`routes/+error.svelte`, wave 1.5 screen 9) is the
organism `StatusPage` with its own pictures (`StatusArt`); a list's empty or failed state is `StatePanel`, with
«Δοκιμάστε ξανά» (U-61.2).

- The application's `Card` is ONE shell, `cardShellClasses` of the `Card` primitive (`rounded-xl border
border-border/70 bg-card/95 p-6 shadow-soft`, a column); the state cards draw it with their own inset after it
  (`cn(cardShellClasses, 'gap-2 p-5')`). The `Card` compound is that shell too (U-09.2): its header, content
  and footer add no inset of their own (the card's 24 holds them); a caller that wants the former shadcn look says
  so with its classes (`DoctorCard`).
- `StateGlyph` (molecule, MINOR-6 of U-29) — the glyph over an empty or failed state's words, the `icon` of
  `EmptyState` / `ErrorState`: the 24 glyph in the 56 round tile on the 5 % tint (the application's `StateGlyph`, `bg-foreground/5`, U-03.4),
  decorative; the home and the results draw theirs with it.
- `EmptyState` (molecule) — a title (`titleAs`, `p` unless the page names its level), a line and at most one way on:
  the sentence-case outlined `Button` (`radius="md"`, `text-body-md`, S-32.3) with `onActionPress` (the
  application's) or, web only, `actionHref`; words without either draw no button (a type error too). `framed` sets
  the column in the card with the 8 inset (`p-2`) and the `testId` on the card. `ErrorState` (molecule) — the empty
  state with the ONE retry the caller owns (`actionLabel` + `onActionPress` required); `plain` pads it (`py-6`).
- `InlineNotice` (molecule) — `muted` (an empty or failed list), `tint` (a note on the soft fill), `danger` (a refusal
  in `danger-text`); the action is the kit's `TextButton` (48 box, underlined but in `danger`), shown only with both
  `actionLabel` and `onAction`. Its live role follows the look (`muted` `status`, `danger` `alert`, `tint` none); the
  caller's `role` wins (`null` = none).
- `ResultsCount` (molecule) — the count over an optional muted line in the card (`gap-2 p-5`), a polite live region
  read whole (`aria-live="polite"`, `aria-atomic`). `KeyValueList` (molecule) — an optional title over a description
  list (`dt`/`dd`) in the card (`gap-4 p-5`); the label keeps its width (`shrink-0`, as a React Native view), the value
  is cut on one line (`min-w-0 flex-1 truncate`).
- Placeholders (molecules) — `OptionRowSkeleton` (still rows, study D6), `SkeletonLines` (`lines` of `height` /
  `width` classes of the scale, `h-6` and `w-4/5` for the application's `'6'` and `'4/5'`: a numeric height in code is
  a size the scale guard refuses; `shape` `line` | `block`, `startsGroup`; the caller's `class` replaces the default
  `gap-2`), `SkeletonCard` (`carousel` | `list`), `SkeletonRail` and `SkeletonSection`. Each is `aria-hidden`; the region
  that waits sets `aria-busy` (the caller's). They breathe through the `Skeleton` primitive, whatever the
  device's motion setting (U-12.1). A row that the application's screen cuts is `overflow-hidden` on the web, so the page
  never scrolls sideways.
- 🔴 D13: `cardSizeOf(layout)` (`SkeletonCard`) is the ONE size map of a media card and its placeholder: `{ mediaClass,
widthClass }` with the tablet step as a `tablet:` class. A page's card passes it to `MediaCard` (`imageClass`,
  `class`), so the placeholder is always the size of what replaces it.
- `Banner` (molecule) — the application's banner as it is: the tone's glyph (`information-circle`,
  `checkmark-circle`, `warning`, `alert-circle`), a semibold title over an optional line in the tone's soft tint;
  `solid` fills the status tones (`info` keeps its tint, S-34.1); a dismissable one (`onDismiss` + the required
  `dismissLabel`) has its «×» in the 48 box. Its live role follows the tone: `danger` an `alert` (it interrupts the
  reader), `warning`, `info` and `success` a polite `status`; the caller's `role` wins (`alert` when it is urgent,
  `null` for none). The application writes `accessibilityRole="alert"` on every tone, but there it announces
  nothing (no live region on iOS or Android); on the web an `alert` is assertive, so a static banner would cut in.

### Owner review, round 1 (U-06, sections 1–4)

The web takes the application's stories for every shared unit (U-06.1: the same list, order, names and Greek
words; the web's own idiom only where the platform needs it, e.g. an `aria-label` on a bare control):

- **Nothing runs past the 375 phone** (U-06.2). A story never sets a fixed width wider than the canvas without a
  cap: `w-full max-w-narrow`, never `w-narrow` (`tests/architecture/story-widths.test.ts`). In the kit a
  content-width trigger is capped (`Select`: `max-w-full`, the words `min-w-0 truncate`), the `Slider`'s thumbs sit
  on a rail inset by half the 48 touch box (`mx-6`), so a thumb at either end stays inside, and the
  `SteppedRange` ticks and labels and the `RangeHistogram` bars sit on that rail; the `CookieConsent` actions stack
  on the phone. A cap counts only when it fits the phone itself (`max-w-full`, `max-w-screen` or a name no wider
  than the 343 canvas): `w-form max-w-form` is still 560.
- **No visible bar on a sideways row** (U-06.4): every `overflow-x-auto|scroll` of the kit takes the shared
  `scrollbar-none` utility of `src/routes/layout.css` (touch, wheel and keys scroll; the `Rail` adds ‹ › from 1128).
  `ScrollArea` is the one exception: it draws its own thin bar (`tests/architecture/scroll-rows.test.ts`).
- `Label` is the application's (`label`, `required` with the danger «\*» read as `common_required`, `disabled`;
  `text-label-lg font-medium`). `FormField` (molecule) is the application's: label, the control from the
  `children` snippet with `{ id, aria-describedby, aria-invalid }`, one plain line (the error, polite, else the
  helper).
- `FloatingLabel` (primitive) is the application's atom: `floated` (focus or a value), `focused`, `error`,
  `insideBorder`, `leading`, `size`; the text, phone-inline and combobox fields draw their label with it, with the
  classes they drew by CSS before, and an input the browser autofilled floats it by CSS (`peer-autofill:`). It
  moves as the application's (U-12.5): `transition-[translate,scale,left] duration-label ease-label` (200 ms
  `inOut(quad)`), the colour at once; every field keeps the same `<label>` while it floats and rests, so the
  transition runs (`floating-label.consumers.test.ts`), and a first draw with a value is floated with no motion.
- `StepProgress` (`thickness` `sm | md | lg` = `h-0.5 | h-1 | h-1.5`, U-06.9) and `UploadRing` (the indeterminate
  quarter arc turns every 900 ms, `animate-upload-ring`) are the application's.
- `RunningLine` (primitive, D-W62-C6; the application's `atoms/running-line`, same name and states): the line of a wait — `running` (two fifths run across the `bg-chip` track once a
  second, `animate-mode-run`, always: U-12), `done` (full, `bg-foreground`), `still` (the track alone); 4 high, the
  caller's width and corners. Screen 64's `ModeTransition` draws it round at `w-cta-w`, screen 113's card edge to edge.
- `QrCode` (primitive, D-W62-E6; screen 115): a QR drawn in the page as SVG by our own encoder (`$shared/lib/qr`) — dark
  modules on a white square in BOTH themes (a scanner reads dark on light): the square `fill-media-scrim` (the white of
  both themes), the modules `fill-foreground` / `dark:fill-background`; a quiet zone of four modules; `role="img"` named by
  the caller; the caller's square size (`size-qr-code`, 112). A text no version holds draws nothing.
- **A print of part of a page** (D-W62-E9, screen 115's «Εκτύπωση»): the part is drawn in a _print sheet_ — an element
  with `data-print-sheet`, `hidden print:block`, moved to the body (`use:portal`) only while it prints. `layout.css`
  (`@layer base`, `@media print`) gives the printer that sheet ALONE while it stands in the body (every other child of the
  body `display: none !important`, the body white `media-scrim`) on its A4 page (`@page print-sheet`); without a sheet a
  print of the site is unchanged. Its colours are the document's own (`style:` from checked `#rrggbb` values, never the
  theme's: the paper is white in both themes); no frame, no new window, no HTML. 🔴 D-W63-6A (screen 129): the page has
  NO margin (`margin: 0`: no room for the browser's header / footer with the page's title and address) and the sheet keeps
  the `section-lg` inside itself on every printed page (`padding`, `box-decoration-break: clone`); the sheet — never the
  body — prints its colours as they are (`print-color-adjust: exact`, inherited by the paper).
- `MediaBadge` `width="badge"` is a minimum (`min-w-badge-w`): it grows with its words to the photo less its insets
  (`besideAction`: a touch box short of the end), two lines, then «…»; its whole words are its `title` (U-06.3).
- The vertical `Divider` has the same 16 on both sides of its line (`mx-4`, U-06.6).
- `SteppedRange` labels never touch (U-06.10): measured, then placed by `pickStepLabels` (the chosen ones first, the
  second moved out or merged into one «A – B», then the ends, then the rest; one hidden when the room is under 8);
  none shows before it is measured. A press or a drag on a slider draws no ring, the keyboard's ring is unchanged:
  the press focuses the thumb with `focus({ preventScroll: true, focusVisible: false })`, because Chrome lets a
  scripted focus match `:focus-visible` even after a pointer, and the arrows still move the thumb after a drag.
- `Command` draws a line between its shown groups and hides a group none of whose items matches; `MultiSelection`
  takes the application's `max`; `Toggle` / `ToggleGroup` the application's look (`label-md`, the accent pressed
  fill with the secondary foreground, the `sm` corner) with the group's corners per `orientation`; `Combobox` has no
  search glyph by default (the application's look, U-07.3) and its trailing glyph is `icon-md`, as the
  application's; `FavoriteButton` defaults to the application's `lg` heart and `md` inset.
- `Text` breaks a word wider than its line (`wrap-break-word`, = `break-words`: overflow-wrap, never `break-all`),
  as React Native does (U-06.2); words that fit never break.
- Known limits (R1 review, for the field family's design): `FormField` and `FieldMessage` add `aria-live` with the
  message itself, so a screen reader may not announce a new error (NIT-2); inside a `MediaCard` link the badge lets
  the press through (`pointer-events-none`), so its `title` shows no tooltip — its words are in the DOM (NIT-4).

- **A photo of the profile** (`RevealingPhoto`, U-14 / U-14.6(α), the application's): the theme keyframe
  `animate-reveal` (`layout.css`: opacity 0 ⇒ 1 in `--transition-duration-reveal`, 0.8 s, on `ease-standard`, fill
  `both`). A photo of the server's page takes it from the first paint — so it is seen without JavaScript and is never
  hidden until hydration, and the fade still plays every time (U-12); the server's markup is told by a
  hydration-stable `$props.id()` already in the document when the script runs. A photo mounted in the browser waits
  at `opacity-0` until its `load`, then takes the keyframe; one this session showed (ONE module memory for the
  gallery, the tour and the viewer, `wasPhotoShown`) shows at once.

### Frame and home kit (wave 1.0, D1)

- `AppHeader` (organism) — `brand`, `nav`, `compact` + `compactOn` (the page's small search pill takes the links'
  place: the links fade out, the pill grows in from 92 %, 0.25 s on the standard curve; the hidden one is `inert`),
  `actions`, `showFrom` (`tablet` | `none`), `frame` (`box` | `page` | `split-page`, 🔴 U-215.3: the 1024 box, the
  page's frame always, or the page's frame beside a `SplitView` — see «The page's frame» under «Responsive UI»).
- `BottomNav` (organism) — the glass capsule; `items` (`href` link or `onclick` button, `icon` / `activeIcon`,
  `current`), `hideFrom` (default `tablet`).
- `SiteFooter` (organism) — `popular` (a snippet over the columns), `columns`, `actions` (the row above the rights
  line: the language and the networks), `legalNote`, `legalLinks`, `reserveBottomNav` (default `tablet`),
  `reservePageBar` (default `false`: the room of a bar the page pins to the bottom, `pb-page-bar`, until its zone);
  on the grey band (`bg-background`), one column with rules on the phone, three from 744.
- `LinkDirectory` (molecule) — Airbnb's popular searches: `title` (22/600), `headingAs`, `tabs`
  (`{ id, label, links: { label, description?, href }[] }`, underlined 2 when chosen, the arrows move and choose),
  a grid of 2 · 4 · 6 columns, `initialCount` + `moreLabel` («Εμφάνιση περισσότερων ⌄» as the grid's last cell, at
  most the cell's width: one line where it fits, two where not, as Airbnb's — never past the page; the focus moves
  to the first new link), `testId`.
- `CookieConsent` (organism) — the floating card: `title`, `description` (text, or text with inline
  `{ label, href }` links), `acceptLabel` and `rejectLabel` in the same dark look (`tone="contrast"`, the 8 corner),
  `manageLabel` + `onManage` (a link-styled third way), stacked on the phone, one row of three from 744; it rises
  in and fades out by CSS (`Presence`) in Airbnb's 0.4 s (`duration-consent`). The caller places it and stores the
  choice.
- `MediaCard` — `aspect="1/1"` (the home's square photo), `reveal` (the photo lights up on arrival, 0.8 s
  `duration-reveal`, over the muted frame; a photo shown before in the session shows at once) and `photoFallback`
  (what stands in for a missing or broken photo in the muted frame — the article's page glyph — instead of the
  silhouette).
- `SearchTrigger` — `variant="pill"` (web only): the home's phone pill of the wave record, 56 high
  (`min-h-control-lg`) with a hairline rim, the glyph and the 14/600 words in the middle; `card` (the default) stays
  the application's pill.
- The home's drop of its `SearchBar` from the top bar's pill is the theme keyframe `animate-search-drop`
  (`layout.css`): the bar already exists, and an existing element has no `@starting-style`, so `starting:` would never
  play there (U-12.2 allows a theme keyframe).
- `FavoriteButton` — `appearance="overlay"`: Airbnb's white outline over a dark see-through fill (the accent when
  saved), for a heart over a photo; the default stays the application's bare heart. The web adds no text shadow
  (shadows are the elevation scale only). The doctor card draws it at `size="card-heart"`, 28, which draws Airbnb's
  22,5 wide, 12 off the corner of the home's card and 16 off the results' (U-100).
- `IconButton` — `iconSize="sm"` (the 16 glyph of the rails' 32 circle). `ErrorState` — an `icon` snippet above the
  words (the application's).

### Profile kit (wave 1.5, screen 5)

- `MediaGallery` (organism, U-41.1, the application's name and props) — `images` (addresses, the first the cover),
  `photoLabel(index, total)`, `counterLabel` («1 / N» by default), `moreLabel`, `onOpenPhoto(index, event)`,
  `onOpenAll(event)`, `loading`, `testId`, and the web's `photoHref(index)` / `moreHref` (a press is a link, before
  JavaScript too). The phone's ONE square inside the margins that swipes (`snap-x`, `scrollbar-none`) with its pill;
  from 744 a column of up to `MEDIA_GALLERY_PREVIEWS` (5) thumbnails of 56 (`size-gallery-thumb`, the shown one ringed
  2, the fifth «+N») beside the square of `w-gallery-fluid` (`layout.css`: `clamp(260, 26vw, 360)`, the prototype's);
  no photo or a broken cover, the silhouette alone (S-32.8, S-32.13).
- `RevealingPhoto` (molecule) — `url`, `alt`, `fit` (`cover` | `contain`), `eager`, `onError`, `testId` (`-media`
  the image); see «Motion». A photo of the server's page still loading when the page comes alive waits transparent
  and lights up at its `load` (`pending`, U-14.1(γ)), never its 0.8 s on an empty frame.
- `TwoColumnDetail` — `from` (`split` 950 by default | `tablet` 744: the profile is two columns already at 744, 7 + 1
  - 4 of 12, Airbnb's).
- `StickyActionBar` — `zone` (`split` by default | `tablet`: pinned below 744 and nothing from 744, where the page has
  its own card), `layout` (`row` | `stack`: the statement over the full-width call to action and a `secondary`
  snippet under it, U-42.2), `supportingAction` (the last line becomes an underlined 48 button), `cta.icon`,
  `cta.onclick(event)`, and `room` (`inline` by default: a spacer where the bar is drawn | `page`: no spacer, the
  measured height as `--page-bar-room` on the document while the bar lives — the room of the footer's `pb-page-bar`
  utility, `layout.css`, the shared `bar-booking` before hydration; the profile, MINOR-8 of r1).
- `MapView` — `scrollZoom` (default on; the profile's map lets the wheel scroll the page), `fitAnimate` (a later fit
  glides, `essential`: the profile's pin moving to another office), and `expandControl.from` (`laptop` by default |
  `tablet`: the profile's «⤢» from 744).

## Icons

The kit draws the application's glyphs (U-03.3): **Ionicons**, as local SVG
paths in `src/shared/ui/icons/ionicon/glyphs.ts` (only the names the kit uses,
taken from the application's installed font; MIT, see `icons/ionicon/LICENSE.md`),
with the application's names:

```svelte
<Ionicon name="heart-outline" class="icon-md" />
```

`Ionicon` is `aria-hidden` unless it gets a `label`, fills with `currentColor`
and sizes with the `icon-*` scale. Brand marks are components of the same
bucket (`BrandApple`, `BrandAppleLeftAligned`, `BrandGoogle`, the laurel halves).
Apple's two marks are its official files, unmodified (U-95, under the Developer
Artwork License Agreement for Sign in with Apple): whole, at the height of their
button, never `currentColor`, and white with a black mark on both themes (U-96).
The two colours live in one place,
`shared/preferences/theme/sign-in-provider-colors.ts`; the sign-in tiles pass the
surface as `tileColor`, which a press marks on the border instead of darkening it.
«Συνέχεια με Google» and «Συνέχεια με Apple» centre the mark and the title together,
48 high at 16/500, as Airbnb's buttons (U-100).
A new glyph is added to
`glyphs.ts` from the application's font, never downloaded. Older screens still
use Icones virtual imports (`~icons/lucide/*`, no new package); they move to
`Ionicon` as their units are rebuilt. Do not import icon component packages such
as `@lucide/svelte`.

## Themes

- Theme preference is `system | light | dark`.
- The resolved theme is `light | dark`.
- Theme state lives in the shared preferences layer.
- Persisted preference keys are env-scoped through `edoctor.<appEnv>.preferences.v1`.
- The pre-paint script in `src/app.html` reads that same snapshot (`themePreference`)
  before the first paint, so a saved theme never flashes the other one on load.
  `src/hooks.server.ts` writes the key into the `%edoctor.preferences.key%`
  placeholder, next to the Paraglide `lang`/`dir` placeholders.

## Responsive UI

Breakpoints (mobile-first; base styles target the 375px phone design):

- `tablet:` 744 · `split:` 950 · `laptop:` 1128 · `desktop:` 1440 · `wide:` 1920.
  The old `sm: md: lg: xl: 2xl:` prefixes no longer compile. A rule of the phone
  alone takes `max-tablet:` (`max-tablet:leading-tight` beside a `tablet:` role,
  so the phone's leading never outlives the tablet's role).
- Content is centered with a max width of 1440 (`max-w-page` via
  `container-page`), 1920 from 1920 (`wide:max-w-wide`, U-04.1); the side margins
  grow beyond it. Gutters: 24 below 950, 32 from 950, 48 from 1440.
- The frame (wave 1.0, U-16/U-17): **below 744 no top bar** — the glass capsule `BottomNav` (384 in the middle and
  never closer than 8 to the sides, `w-tab-capsule-w max-w-tab-capsule`; 16 over the safe area: `bottom-safe-area`,
  white 50 % `backdrop-blur-glass backdrop-saturate-180`, a 65 % white rim, five tabs «Εξερευνήστε · Αγαπημένα ·
  Ραντεβού · Μηνύματα · Προφίλ» since wave 4.0 (U-134.6), their words `narrow-phone:tracking-tight` below 360, the
  current one in the 7 % bubble), hidden from 744
  (`hideFrom="tablet"`, the default). **From 744** apple.com's `AppHeader` (`showFrom="tablet"`): sticky 64, white
  80 % `backdrop-blur-bar backdrop-saturate-180`, the hairline only once the page scrolls (`data-scrolled`), its
  content in the 1024 box with 22 a side (`max-w-bar-content px-5.5`). The footer reserves the capsule's room
  until 744 (`pb-bar-bottom tablet:pb-0`). The language and the theme live only in the «Ρυθμίσεις» dialog (U-16.1).
- **The page's frame** (🔴 U-215.3, wave 5.2 · step 0): a page with a side column and its bar share ONE frame — as
  wide as the page, 1920 at most (`max-w-wide`) and centred beyond it, 24 from its edges and 48 from 1128 — so the
  mark stands right over the column. The `SplitView` takes it from its zone (`solo` too). The doctor's bar takes it on
  every page (`AppHeader frame="page"`, its tabs in the exact middle from 1128). The patient's bar takes it from 950
  only on a page that has a `SplitView` (`frame="split-page"`), and there its links stand together in the middle, 12
  apart: the variant `split-page:` (`@custom-variant split-page (body:has([data-slot='split-view']) &)` in
  `layout.css`) decides in CSS alone — never a list of routes, never state — and stacks with the zones
  (`split:split-page:max-w-wide`, `laptop:split-page:px-pane-inset`). Every other page keeps the 1024 box. A list
  beside what it opened starts under the mark (`laptop:pl-pane-inset`); a menu's column is `max(420, 30 %)` with the
  menu of 324 in its middle (`laptop:px-menu-centred`), and folds to a rail only where its caller gives one
  (`SplitView` `rail`, `SplitViewFoldButton`; «Το προφίλ μου»). No «‹» on the wide web (U-217.1).

- The layout kit (wave 0, dyad 2) switches with the zone **only through CSS** —
  the zone prefixes and the container names, never `innerWidth`, a width
  `matchMedia` or `MediaQuery` (`tests/architecture/css-zones.test.ts`, «U-03.1»),
  so the server renders the right zone:
  - `Container` — the centred column (`width`, `widthByZone`, `gutter`; `full` no cap, the application's).
  - `ResponsiveGrid` — equal cells, `columns` a count or one per zone
    (`{ phone: 1, tablet: 2, split: 3, laptop: 4, desktop: 5 }`, written as whole
    classes), `gap` a spacing role.
  - `Rail` — the home rails (`gap`, with `children`), `separated` (with `items` +
    `renderItem`: the application's 16 / 20 slot and 1 px line sit between two
    cards, outside both), `scroll-snap`, an optional `bleed` into the gutters,
    ‹ › only from `laptop:` (`controlsFrom`), off until measured (on scroll, a
    resize and a change of the cells), `aria-controls` the row. The row holds a
    card's focus ring (Airbnb's carousel, W-LIVE-2): 4 of padding above and at the
    sides, given back by a −4 margin, and the 4 below it always had, so no card moves;
    `scroll-px-1` keeps the snap and an arrow's page. With `bleed` the gutters hold
    the sides. Its sides reach 4 into the parent's padding: a rail sits in a gutter. Without a `title` it is the
    row alone (no header, no arrows); `separated` ends with the application's `endPadding` (`sm` 12 · `md` 18).
    Its `trailing` is the application's since U-20: the 32 soft circle right after the title (`icon-sm`, a link
    with `href`), the ‹ › at the header's end; `trailingAt="end"` keeps the 40 card circle at the end (the
    application's `CarouselSection`). `perView={RAIL_CARDS_PER_VIEW}` (the application's name and table, U-20, the
    `gap` row only) sizes every cell by the zone — `w-4/9` (~2.3) on the phone with the row into the gutters, 1/4 ·
    1/5 · 1/6 · 1/7 from 744 · 950 · 1128 · 1440, 12 apart (each cell's 6 a side); Tailwind reads no built class, so
    it takes that one table.
  - `CarouselSection` (organism) — the application's titled sideways row: a thin `Rail` (`gap`, `trailingAt="end"`)
    with `title`, `subtitle`, `trailing` (`{ icon?, label, onclick }`) and `itemsClass`.
  - `Carousel` (primitive) — the slides with the U-09.3 arrows over them (12 from the sides, centred, gone at an
    end without `loop`), `autoPlay` / `autoPlayIntervalMs` (4000, the application's), paused while the pointer is
    over it or the keyboard's focus is in it (`:focus-visible`; a press on an arrow or a dot re-arms the timer, as
    the application's, U-11.3), whatever the motion setting (U-12.1); the track slides 250 ms on Airbnb's curve. The root is
    `relative`: a caller's own `absolute` parts sit on the carousel.
  - `ListItem` (molecule) — the application's row: `title`, `subtitle`, `leading` / `trailing`, `onclick` (a
    button) or none (a `div`), `disabled`, `query` (bold match), `titleTone`.
  - `Section` / `SectionHeader` — `plain` (rails), `ruled` (profile), `divided`
    (filters); the header only with a `title` (`divided`: a title or a subtitle). In `plain` the `trailing`
    snippet sits right after the title (`data-slot="section-title-row"`, the application's since U-20) and the
    web-only `end` snippet at the row's end (a rail's ‹ ›).
  - `TwoColumnDetail` — one column below 950, from 950 a 12-column grid: main 7,
    one column of air, a sticky aside 4 (`top-bar-top`), at the `end` or `start`.
  - `StickyTopBar` (pinned over the hero, its surface fading in by the caller's
    opacity) and `StickyActionBar` (pinned to the bottom edge below 950, keeping
    the `bar-booking` room at the page end; the aside's card from 950).
  - `ModalScreenTemplate` / `FullscreenModalTemplate` — one surface in two shapes
    by CSS: the whole screen below 744, from 744 the Airbnb dialog
    (`max-w-dialog` 568, `rounded-xl` 24 — Airbnb's 32 is the web's `panel`, U-25.4, for
    the windows that take it: the filters window, `shape="sheet"` —, `max-h-sheet-xl`, centred by `h-fit` +
    auto margins so a zoom owns `transform`). The full-screen template zooms out
    of `sourceLayout` (the pressed control's rect, 220 ms, open `out(cubic)` and
    close `in(cubic)`, in CSS, U-12.2); its `contentGap`
    `tight | loose` and an `overlay` snippet drawn over the content.
  - `GeneralScreenTemplate` (back-nav page), `ActionBar` (presets `default`,
    `filters`, `plain`), `ModalHeader`, `BottomSheet` (the drawer from the bottom,
    `dismissOnBackdropPress`, `scrollable`, `snapPoints` — its first point the panel's height, `'50%'` ⇒ `50dvh`
    —, `onDismiss` on every close). `DropdownMenuItem` takes the application's `icon` (an Ionicon name) and, web
    only, an `href` (a `role="menuitem"` link in the arrows' order; choosing it closes the menu).
- Define stable dimensions for fixed-format UI such as toolbars, controls, counters, boards, and icon buttons — always with named tokens.
- Elements that hold text use `min-h-*`, not `h-*`, so they grow at 200% zoom and with text-spacing overrides (WCAG 1.4.4 / 1.4.12).
- Do not scale font size with viewport width.
- Keep letter spacing at `0` unless a specific brand treatment requires otherwise.
- Text must fit its container on mobile and desktop.
