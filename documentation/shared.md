# Shared Layer

## Purpose

`src/shared` contains app-wide contracts that are stable enough to be reused across screens and modules. Shared code must be boring, explicit, and difficult to misuse.

## Promotion rule

Keep code feature-local first. Promote to shared only when one of these is true:

- at least two real consumers need the same behavior
- the behavior is an app-wide contract, such as config, env, theme, locale, query, storage, or providers
- the behavior is a design-system primitive

Do not promote speculative abstractions.

## Folder map

```txt
src/shared/
  config/       app env, variants, public config parsing (`env`, `api`, `support`, `map`: the ONE map look,
                `time-zone`: the product's zone, Europe/Athens; `consentStorageKey` beside `preferencesStorageKey`)
  design/       design assets, tokens, and design-system helpers (`scroll-controls`: the rows' ‹ › zones, Π2)
  lib/          pure framework-agnostic helpers (`format`: clocks, numbers, amounts and counts per locale,
                `calendar-day`: `formatCalendarDay`, `formatCalendarDayParts`, the application's, `format-day-time`:
                the ONE «Σήμερα · 10:00» phrase of the cards and the profile, `debounce`, `location`,
                `query-state`, `server-clock`, `rich-text`: the CMS document as allowlisted blocks and the
                headings' ids, the application's `createAnchorIds`, `seo`: `jsonLdScript`, `text`: the search's
                fold, words and highlight runs, `http`: `httpGet` and `httpGetWithMeta` (the envelope's `meta`),
                since wave 5.1 (card w51-w2, D-W51-27: the patient's pages and the doctor's «Σήμερα» say them alike,
                and a module never imports another) `appointment-when`: an appointment's hours on its office's clock,
                `appointment-status`: the states' words and tones (the patient's, and the doctor's
                `doctorAppointmentStatusPill`), `relative-words`: the ONE helper of a relationship's word (U-139.5,
                and `bookerWordLabel`, «Το έκλεισε: … (γονέας)»), `instant`: the ONE reader of a server instant,
                `relative-time`: «σε {n} λεπτά», …; card w51-w3, D-W51-29: `near-end`, the ONE `nearEnd` action
                of a list's next page — screen 50's and the doctor's «Ιστορικό» — that calls back each time the
                end shows), and the runes-based building blocks in `.svelte.ts` (`form`, `headless`, `debounce`)
  preferences/ theme, language, and preferences resolution
  providers/   root and subtree providers
  query/       TanStack Svelte Query setup (`personalQueryMeta`, `removePersonalQueries`, `resetPersonalQueries`,
                `removeMutations`: a sign-out or another account takes every write's body too, D-W3-37)
  state/       app-wide local state: a tab's module state written only in the browser (`device-location`, the
                visit's position of «Κοντά μου»), or a context scoped to the page tree (`search-dock`, `session`:
                who is signed in and `requireSignIn`, `site-dialogs`: the frame's windows a page may ask for);
                `session`'s `openSignOutChannel`: a sign-out reaches the browser's other tabs, the event only
                (`BroadcastChannel` `edoctor.<appEnv>.session.v1`, the one word `signed-out`, D-W3-37)
  storage/     browser/server-safe storage adapters (`consent-storage`, `till-office-storage`)
  ui/          reusable UI hierarchy
```

Create-on-demand folders (not present; add one only when an existing folder is insufficient, Β4 of U-30): `hooks/`
for app-wide Svelte hooks, and `ui/atoms/`.

## UI hierarchy

```txt
src/shared/ui/
  primitives/  shadcn-svelte and low-level wrappers
  molecules/   composed controls
  organisms/   larger reusable sections
  templates/   reusable layouts
  icons/       the application's Ionicons (`ionicon/`) and brand marks (U-03.3)
```

shadcn-svelte generated components belong in `primitives`. Feature-specific composition belongs in `src/modules/<feature>`.

The text pages and the lists of wave 1.5 (screens 6–10, common v2) share: `templates/document-page` (`DocumentPage`:
breadcrumbs, eyebrow, h1, meta, notices, the ToC — right ≥1128, box 744–1127, row + sheet below 744 — the cards, «↑»),
`organisms/page-bar` (the phone's «‹» bar, its title rising with the page's; `ground="background"` on a
grey screen, unused since U-63 put the articles' list on white), `organisms/list-header` (the centred h1, search and chips from 744; below 744 the
application's: the name in the bar, the chips on a dragging row with the `chosen` one brought into view),
`organisms/status-page` (the 404/error page and its own inline pictures, `StatusArt`), `molecules/search-pill` (the
combobox with grouped suggestions in an APG grouped listbox, ↑↓/Enter/Esc, `keep` for the address without JavaScript;
below 744 the application's `SearchField` `inset` pill), `molecules/rich-text` (`RichText`, variants
`article | document | legal | answer`, `highlight` for a search's words), `molecules/link-rows`,
`molecules/state-panel`, the `Chip`'s `phoneVariant` (the application's outline below 744), `AccordionDetails`'s
`highlight` and `Banner`'s `actionLabel`/`actionHref` and `inline`.

The windows of wave 2 (screens 11–13) share: `templates/info-dialog` (`InfoDialog`: a title, its blocks and links, a
second level over another window; the 568 window from 744, the draggable sheet below it, one element by CSS),
`molecules/expandable-text` (four lines and «Εμφάνιση περισσότερων», opening in place), `molecules/review-toolbar` (the
count, the order, the round search that grows over the row), `molecules/mention-chips` (`MentionChips`: a heading, «×
Καθαρισμός», one row of toggles with a glyph, words and a count, the «‹ ›» from 744), `molecules/weekly-hours`, `molecules/breadcrumbs` (the text
pages' own), `lib/directions` (`buildDirectionsUrl`) and `RatingDistribution`'s `scrollLabels` (the «‹ ›» from 744).

Screens 14–16 and 24 add: `molecules/list-row` (`ListRow`: a row that opens, or goes on with «›», its end beside it from a
520 box and its `meta` under the title below that), `molecules/timeline` (`Timeline`: a life's work in time, then
«Εμφάνιση όλων (N)» in place), `molecules/stat-card`, `ProfileSummaryCard`'s `layout="page"`, `InfoDialog`'s `intro` runs
and rows, `ExpandableText`'s `lines`/`chevron` and `TextButton`'s `chevron`.

Screens 18 + 21 add: `molecules/conversation-row` (`ConversationRow`: a row of an inbox), `molecules/message-bubble`
(`MessageBubble`: a message, its words only ever a text node, never a link), `molecules/composer` (`Composer`: the pill
that grows, the application's numbers below 744 and the prototype's six lines from 744, its counter in code points), `templates/action-dialog` (`ActionDialog`: a small title with its rows or
buttons; the 480 window from 744, the draggable sheet below it), `BottomNavItem`'s `badge`, `$shared/lib/headless`
`SheetDrag` (what `InfoDialog` and `ActionDialog` share), `$shared/lib/http` `httpSessionFile` and `$shared/lib/text`
`countCodePoints`, `withDoctorTitle` (U-99.1: «Dr. …» inside a sentence, never doubled).

Wave 3 (the booking 30–31, the doctor's sign-up 33–42) adds, each generic and optional (the default is what was there):

- `templates/wizard-screen` (`WizardScreen`: the steps' frame — the header with the caller's mark and pills, a column of
  628, the fixed bar with `StepProgress` and `ActionBar`, or a `footer` snippet; the page and its bar on `bg-card`, the
  prototype's `--page`, W8-Δ3); the web-only tokens `wizard-column`,
  `wizard-top`, `wizard-pill` and the booking's `checkout-*` (`design-tokens.md`), `layout.css` `grid-checkout`.
- `hover` (default `true`) on `Button`, `ActionBar`, `SelectableCard` / `SelectableCards`, `Checkbox`, `CheckboxRow`,
  `Switch`, `Chip` and `Stepper`; the rule (`hover={false}`, U-100, D-W3-27) is `styling-guidelines.md` «Pressable»,
  and each component's spec guards both values.
- `SelectableCards`' `details` (a snippet under a chosen card, the application's), `Stepper`'s `valueLabel` (words for
  the number, read-only: «Ισόγειο», «3ος») and `variant="counter"` (one 64 box, the title inside, 36 circles: W8-Δ4),
  `DateOfBirthField`'s `allowFuture` and `bind:typed` (a date typed half),
  `phone-field` / `phone-field-inline`'s `maxlength`.
- `MapView`'s `zoomAround="center"`, `zoomControlsFrom="phone"`, `onMoveStart` / `onMoveEnd(center, { byUser })` (a fixed
  pin over a moving map) and `attributionLabel` (the «i»'s name).
- `icons/brand-google-calendar` (Google's official mark, its own colours, U-111.1) and `icons/brand-microsoft-outlook`
  (one colour, `currentColor`); the Ionicons `swap-vertical-outline` and `bus-outline` (the office page's elevator and
  transport, extracted from the application's font by the task's tooling, as every glyph of `glyphs.ts`).
- `lib/navigation`: `useSiteBack` (moved from the doctor module), `readHistoryDepth` / `HistoryDepthFlow` (how many steps
  of a flow lie behind an entry of the history, also after a reload: every `goto` that counts steps asks for `persistState: true`; `gotoTop`: a move to the top with the focus kept),
  `isPlainClick` (a press the page may take over: the main button, no modifier, not already handled; moved from the
  booking's `use-navigation`, review w4-w4 R1 NIT-1 — a rule of the click, no word of a feature's).
- `lib/location`'s `resolveDeviceLocation({ highAccuracy })`, `lib/http`'s `httpSessionPatch`.
- U-129 (each screen as its own prototype, through a variant): `TimeSlotGrid`'s `variant` (`solid`, the default, the
  profile's filled time; `outline`, the booking's: a 2 px `foreground` border on `muted`, its words `foreground` 600),
  passed by `AvailabilityPicker`'s `slotVariant`; `DateOfBirthField`'s `variant="single"` (one `type="date"` field in
  the text field's box, its label always up; `typed` is also the browser's `badInput`); `Checkbox` / `CheckboxRow`'s
  `tone` (`primary` default, `foreground`: the doctor sign-up's tick, `secondary`: the register form's);
  `icons/house-cross` (the doctor sign-up prototype's own «clinic», path for path); the application's `chip` and
  `line-2` colours.
- `lib/form`'s `Validators.lettersOnly` (one word of Latin or Greek letters once trimmed, `LETTERS_ONLY_PATTERN`: the
  server's `onlyCharactersSchema`, U-121.2), `Validators.amkaDate` and `Validators.afmCheckDigit` (after a `pattern` of
  11 / 9 digits, the date and the check digit of the server's `GreekIdPolicy`, U-121.3), over `greekIdDigits` (the id
  as the server reads it: trimmed, its digits 0–9 alone) and the ONE `AMKA_LENGTH` / `AFM_LENGTH`. Each leaves an empty
  value to `required` and another length to `pattern`; `tests/architecture/server-rules.test.ts` holds them to the
  backend's files.
- `preferences/i18n`'s `canonicalGreekPath` (the `/el/…` redirect's target, D-W3-38: `architecture-pattern.md` i18n).
- `lib/api-client`'s `ApiRequestBody<operationId>` / `ApiResponseData<operationId, status>`: a write's body and answer
  as the generated contract has them (W-4).
- `lib/http`'s `requestLanguageHeaders()` (🔴 D-W3-39): every request of `lib/http` and of the `api-client` (at each
  request's own moment) says the PAGE's language in `Accept-Language` — the address's (`/en/…` English, else Greek) in
  the browser, Paraglide's on the server — never the browser's own list. A call that mails a code names it in
  `?lang=` as well (`startAccess`, `resendAccessCode`, `initSetPassword`, `sendDoctorOnboardingEmailCode`).

Wave 4.0 (the patient's appointments, screens 50–55) adds:

- `templates/split-view` (`SplitView`, D-W4-52: the inbox's two columns made a template, the inbox its first reader):
  below 950 the `list` snippet or what it opened (`open`), both always in the page; from 950 side by side, each
  scrolling on its own under the bar (`h-split`), the list `widths="wide"` 420 / 460 (`grid-split`) or `"inbox"`
  380 / 400 (`grid-inbox`); 🔴 `solo` (U-139.1) is one 640 column in the middle when nothing goes on the right;
  optional `listLabel` / `paneLabel` make the columns regions; `bind:paneRef` is the right column's scrolling box — a
  reader that scrolls in it is handed that box (the inbox's conversation, `scroller`), never looks it up by the
  template's own attributes.
- `molecules/star-input` (`StarInput`, D-W4-27, U-138.2): stars to give a rating, 0–10 (one point a half star): a
  press whole, the same star again half; ONE `role="slider"` a row, ← ↓ / → ↑ half a star, Home / End, its words
  (`valueText`: «4,5 στα 5») and its name (`aria-label`, required) the caller's; each star a 48 box with the 32
  glyph; no hover colour, no tap flash, no double-tap zoom (U-100). Its rules `toggleStar` and `starInputKey` are
  exported, and stay its own: the rating's `lib/` holds no copy (a press is the component's).
- `lib/csp` (🔴 U-243.2), used by `src/hooks.server.ts`, which gives the policy its run-time origins (`development-workflow.md` «Content-Security-Policy»):
  - `policyOrigin(address)`: the bare origin of an http(s) address, or `null` for anything else;
  - `withPolicyOrigins(policy, directives, origins)`: adds those origins, once each, to the named directives that a policy header already lists. It never creates a directive, and it drops anything that is not a bare http(s) origin, so a `;`, a space, a path or a keyword cannot change the policy.
- `lib/local-visit` (`siteAddressOfLocalVisit`), used by `src/hooks.server.ts`: the site's own address of a page asked on
  `localhost` while the site lives on another host, or `null` (`development-workflow.md` «The web in the local Kubernetes»).
- `lib/save-file` (`saveFile`, moved from the messages with its one reader): a file handed to the browser by a `blob:`
  address revoked at once, named by the caller by a date, never a person (the inbox's copy, the appointment's `.ics`).
- `lib/office` (`officeFloorValue`, `officeDialNumber`, moved from `modules/doctor/lib/detail/labels`, P-W4 Σ-26): an
  office's floor in words and its phone for `tel:`, for the doctor's profile, a patient's appointment and the sign-up's
  office step — ONE set of words, the application's `doctor_detail_office_floor_*` (the older `doctor_office_floor_*`,
  left without a reader, were taken out of the catalogs at the wave's close, D-W4-74). `officePhoneLabel` (🔴 D-W4-36.3): the phone as an appointment reads it, the
  prototype's «210 321 0101» — the national groups joined by no-break spaces, only the digits kept; a number from
  elsewhere whole with its «+»; what is dialled stays `officeDialNumber`'s.
- `lib/text`'s `clampTextLength` (🔴 D-W4-36.8): a text cut to a bound the server counts in UTF-16 code units (its Joi
  `.max`, the browser's `maxlength`), never through an emoji — the booking's and screen 52's note, screen 53's words;
  the review's 2000 is checked in the same units.
- `lib/navigation`'s `HistoryDepthFlow` takes the new `App.PageState` flows `appointment` and `relatives`.
- `lib/ids` (`isUuid`, U-65.6): whether an address's segment is a server id (every id of the API is a UUID), read by
  the closed lists of `/appointments/[...path]`, `/ratings/[invitationId]` and `/profile/[...path]` before a route
  takes it.
- `organisms/bottom-nav`: five tabs since U-134.6 — 384 (`w-tab-capsule-w`) and never closer than 8 to the sides
  (`max-w-tab-capsule`), the words `narrow-phone:tracking-tight` below 360 (D-W4-53). 🔴 D-W4-65 / D-W4-73 (two live
  checks): FIVE tabs are packed at every width — each tab as wide as its own word (never under the 48 target), the room
  left shared out as equal gaps never under 4 (`justify-between gap-1`; five equal shares of the 384 are narrower than
  «Εξερευνήστε» at 12) — and their words are 11 (`text-tab-label`, a role of the web alone, outside the shared scale)
  only in a capsule narrower than its 384 (`capsule-narrow:`, a screen under 400 = `tab-capsule-fit`), 12 from it. Four
  tabs keep equal shares at 12.
- `primitives/chip`'s `size="tab"` (D-W4-66, screen 50's «Επερχόμενα / Ιστορικό»): 36 high, 14 (`min-h-chip-tab`), the
  web's own third size beside the application's 32 and 40.
- `templates/split-view`'s `solo` column is white to the screen's end from 950 too (`split:min-h-page`, D-W4-66).
  Wave 5.2 (screen 77): a `solo` list that opens nothing yet hands in no right column at all (`children` is optional);
  the pane stays in the page, empty and hidden.
- `molecules/phone-field-inline`'s `autocomplete` (default `tel-national`): a relative's mobile says `off`, as every
  other field of a person who is not the reader (security review of the web, NIT-1).
- `lib/http`'s `sessionRequest` and `httpSessionFile` ask with `cache: 'no-store'` (🔴 D-W4-60): a personal answer is
  never kept in the browser's HTTP cache past the sign-out.
- `primitives/chip`'s `variant="contrast"` (D-W4-28, screen 50's `.a-chip.on`): the chosen pill filled dark
  (`bg-foreground`), its words `text-card`; the inbox's chips keep `outline` (U-131.4), both held by
  `tests/architecture/prototype-looks.test.ts`.

Wave 4.5 (the account, screens 56–63) adds:

- `lib/notification-preferences` (card w45-w3, screen 60): the account's notification centre
  (`GET` / `PUT /notification/preferences/me`) has two real consumers in two modules — «Ειδοποιήσεις» of the account's
  settings (`modules/notifications`) and «Ρυθμίσεις μηνυμάτων» of the inbox (`modules/messages`) — and a module never
  imports another, so its ONE read, ONE write and ONE cache key live here (the promotion rule's first case):
  `notificationPreferencesKey`, `getNotificationPreferences(signal)` (the `GET`, for a module's `queryFn`),
  `saveNotificationPreferences(client, cells)` (the patch, its answer written under the key, marked personal first)
  and `previewNotificationPreferences(client, cells)` (the cells in their new place before the answer, and the way
  back). Each module's `api/` builds its OWN query on that key and that read — its `select`, its `enabled` / `retry`,
  and 🔴 the sign-out's mark said in its own file (`meta: personalQueryMeta`; the inbox's guard
  `tests/architecture/messages-privacy.test.ts` reads it there). The server's answer reaches only a module's `api/`,
  which maps it: no wire type leaves an `api/` (W-4).
- `templates/split-view`'s `widths="menu"` and `centred` (🔴 U-167, D-W45-08, screen 57): `menu` is a menu of sections
  on the left, 340 from 950 and, from 1128, 30 % of the frame and never under 420 (`grid-menu`; 🔴 U-215.3, wave 5.2),
  which the template also insets from 950 (32 over, 24 a side, 48 under; from 1128 40 over and the menu of 324 in the
  middle of its column, `px-menu-centred`) — a list of the other widths insets itself, as before. `centred`
  puts what the right column shows in a box of at most 640 (`split-solo`) in the MIDDLE of that column, inside the
  column's own inset (32 over, 40 from 1128; 48 a side; 64 under) — never against the line between the columns. The
  default is `false`: the messages fill their column (Airbnb's), and the appointments and the relatives (wave 4.0) keep
  their own widths — 720 the appointment, 656 / 688 / 704 a change screen — so they centre their own box in the column
  (`mx-auto`, 🔴 U-167 · D-W45-56, card w45-w9) instead of taking the template's 640. A caller's content draws its own
  sides only below 950 (`split:p-0`).
- `molecules/editable-row` (`EditableRow`, D-W45-09): a row that is edited in its place. Closed: `title` (15 / 600,
  `titleAs` `h2` by default) over `value` (14 muted, optional) and the link `actionLabel` (14 / 600 underlined) on the
  right, a line under it, 20 over and under. Open (`bind:open`, `onOpenChange`): the title, the link `closeLabel`, an
  optional `help` line and the caller's `children` (fields, choices, a button), which come in with a short CSS move
  that always shows (U-12). `dimmed` — another row of the list is open — fades it and takes its press away
  (`aria-disabled`). The focus goes to the first thing in the content when it opens and back to the action's link
  when it closes, however it closed (its link, Escape, the caller after a choice). Every word is the caller's and a
  text node (U-65.6); no colour under the pointer (U-100). Read by screen 61 («Γλώσσα και θέμα»); the 58 and the 59
  put their fields and «Αποθήκευση» in it. `lockedNote` (D-W52-50): the row no longer changes here — it has no link
  and never opens (whatever the caller binds), and under what it holds a lock glyph with the caller's reason (14
  muted); `data-locked`, `<testId>-locked`. The 58's «Ονοματεπώνυμο» of a doctor whose first licence locked the name.
- `icons/ionicon`: `shield-outline` joins the glyphs (the application's «Σύνδεση και ασφάλεια»), extracted from the
  same font by the same script as the others; so does `log-out-outline` (screen 56's «Αποσύνδεση» row), and
  `laptop-outline` and `tablet-portrait-outline` (screen 59's devices, beside `phone-portrait-outline`);
  `checkmark-circle-outline`, `sync-outline` (Ionicons) and `calendar-remove-outline` (MaterialCommunityIcons, as the
  application draws it) for the doctor's notifications (screen 75, card w51-w11), from the same fonts with the same
  script (it gives back `ribbon-outline`, `calendar-outline`, `checkmark-circle`, `bone`, `tooth-outline` exactly).
- `state/consent` (`ConsentDecision`, card w45-w4, screen 62): the tracking decision this browser keeps, as the page
  tree reads it — `snapshot`, `loaded`, `load()` (the storage, once, in the browser) and `save(next)`. One per tree
  (context, set by the frame beside `SiteDialogs`; SSR-safe: the server knows no decision). It exists because the
  cookie card (the frame) and the page «Εργαλεία τρίτων και cookies» (a page under `/profile`) are two surfaces of
  one decision in two places of the tree; `storage/consent-storage` stays the one reader and writer of the storage.
- `state/notification-badge` (`NotificationBadge`, card w45-w7, screen 63; D-W45-17): «a notification is new» as the
  page tree reads it — `count`, `hasNew`. One per tree (context, set by the notifications module's `unread-host` in
  the root layout): the module owns the one read, the frame (the menu's row, the pill's dot) and the «Προφίλ»'s bell
  only draw it. The `InboxBadge` pattern, beside it — the two dots are told apart by whoever draws them.
  Since screen 75 (D-W51-89) the count is of the side of the page's mode (the doctor's dashboard his own lines).
- `lib/mode-side` (`modeSideOfPath`, `ModeSide`; card w51-w11, D-W51-77 / 89): the side of the mode a page is in, by
  its path without the language — the doctor's dashboard (`/doctor/**`, the sign-up aside) the doctor's, every other
  page the patient's. The ONE rule of the messages' badge and of the notifications' dots (moved here from
  `messages/lib/paths` `messagesSideOfPath`).
- `lib/notification-inbox` (`notificationInboxKey`, `notificationInboxSideKey`, `refreshNotificationInboxSide`; card
  w51-w11, D-W51-81 / 91): the ONE place of each side of the notifications' list in TanStack's cache, so the
  `doctor-dashboard` hooks ask the doctor's side again after an answer (U-200.1) without importing the notifications
  module (the `notification-preferences` way).
- `ui/molecules/empty-state`: `actionTestId` (card w45-w7) names the state's one way on — its button or its link —
  for a test that presses it; `testId` still names the column.
- `src/app.d.ts` (card w45-w7): an overload `resolve(route: Pathname)` of `$app/paths`. TypeScript relates a value
  typed as the WHOLE `Pathname` union to SvelteKit's `resolve` (one argument list per route) only while the site has
  at most 25 pathnames; `/notifications` was the 26th, and every `resolve(localizeHref(…) as Pathname)` stopped
  compiling. The overload says what those calls mean (a pathname as it stands, no parameters). Types only — remove it
  if SvelteKit's own signature comes to accept the union.
- `state/session`: `SessionMember` carries `lastName`, `maskedLoginEmail`, `maskedLoginPhone` (screen 56, 🔴 U-168:
  the server's masks, never a whole value) and `maskedAmka`, `maskedAfm` (screen 58, the same way);
  `Session.accountDeleted()` and the source's `deleted` (screen 62, D-W45-30) end the session of an account that was
  deleted, with no sign-out of their own. `Session.retryRead()` returns a promise that resolves once the source's
  read is back (the source's `retry` may return one) and never rejects: a page that changed the person's own details
  waits for it before it shows them again (screen 58).
- `primitives/inline-link-text`: `tail` — what ends the sentence after the link (its full stop), set against the link.

Wave 5.1 (the doctor's dashboard, card w51-w2, screen 66 «Σήμερα», D-W51-27) adds, each generic:

- `molecules/visit-card` (`VisitCard`): screen 66's card — the initials' circle (48, `visitInitials`), when (with an
  optional `soon` beside it), who, `meta`, `byline`, `quote`, a `deadline` with its warm dot, a quiet `footnote`, the
  state's pill (`tag`), `dim` (over and done) and an `actions` snippet under it all, the card's whole width. Since
  screen 68 (D-W51-36) `href` makes the whole card a link (its `<a>` stretched over the card, screen 50's way; the
  `actions` lie above it, each its own press), `selected` gives the one open beside a list the dark border from the
  caller's breakpoint (`selectFrom`: `split` 950, `laptop` 1128) and `aria-current`, and `inPlace` keeps the page's
  scroll and the focus (the router's own attributes). Every word the caller's, a text node (U-65.6); no colour under
  the pointer (U-100).
- `molecules/button-stack` (`ButtonStack`): 1–3 answers one under the other at EVERY width (🔴 U-190.1), round, the
  whole width, 48 high, the outlined ones in their order and the `emphasis` (dark) one LAST whatever its place
  (🔴 U-189.1); `loading` swaps a button's words for the busy indicator and refuses its presses.
- `molecules/status-pill` (`StatusPill`): a state's pill (warm, green, neutral; the approved `.a-st`; 🔴 D-W52-102
  `refused` in the accent's outline, `sw.css` `.a-st.no`); the patient's
  `modules/appointments/ui/status-pill` draws it with the patient's words.
- `molecules/pill-tabs`: `variant="solid"` — Airbnb's «Σήμερα · Επερχόμενα» (the chip's fill, the chosen one filled
  dark with light words and a shadow; no hover colour); `outline` stays the default.

Wave 5.1 · screen 67 «Ραντεβού» (card w51-w3, D-W51-29) adds:

- `primitives/chip`: `countLook="bubble"` — the count as a 20 round bubble (`64-switch/sw.css:148-149` `.l-n`: the chip's
  grey when idle, the page's fill on the chosen dark chip), screen 67's «Αιτήματα 2»; `text` (the results' filters)
  stays the default.

Wave 5.1 · screen 68 «Το ραντεβού», the doctor's side (card w51-w4, D-W51-36 / D-W51-37: what the 68 takes from the
patient's 51 moved here, and the 51 draws it unchanged):

- `templates/split-view`: `from?: 'split' | 'laptop'` — where the two columns begin. `split` (950) is the default and
  changes nothing for any list until 5.1 (the 50, the inbox, the menus); `laptop` (1128) is screen 67 with screen 68
  beside it: one column up to 1127, the list of 460 and the rest from 1128, every class written whole per breakpoint.
- `molecules/change-link` (`ChangeLink`, moved from `modules/appointments/ui/change-screen`): «Αλλαγή» / «Προσθήκη» as
  a link to a new screen (U-102), `data-slot="change-link"`.
- `molecules/fact-row` (`FactRow`): one fact of a card — its label, values (`emphasis` for an amount), a phone that
  calls, labelled `pairs` (a mobile dials), the amounts and their total, a muted `hint`, its `change` (a `ChangeLink`).
  The 51's card and the 68's box draw their rows with it.
- `molecules/status-heading` (`StatusHeading`): the state's pill, the day and the time (the caller's separator from 744) and how near / how long — the head of the 51 and the 68.
- `molecules/info-band` (`InfoBand`): a quiet band of terms (its name, the first line bold, the rest muted) — the 51's
  «Όροι του γιατρού», the 68's «Οι όροι σας». The 51's notices are the existing `NoticeCard` (its `action` the call).
- `lib/office`: `OfficeAddress`, `officeAddressIn` / `officeAddressLine` / `officeAddressJoin` (the address in the
  page's language, one translation whole or none), `officeFloorLine` («2ος όροφος»), `officePhoneLine` (an office's
  phone as read and dialled) and `mobilePhoneLine` (🔴 U-182.7: a person's mobile WHOLE, «+30 697 765 4321», dialled
  with its country).
- `lib/appointment-reasons`: `cancelReasonLabel` (moved from `modules/appointments/lib/cancel`).
- `lib/relative-time`: `withinDayLabel` — «Σε 20 λεπτά», «Σε 5 ώρες», «Πριν από 2 ώρες» within a day, else `null`.

Wave 5.1 · screen 69 «Απόρριψη αιτήματος» / «Ακύρωση ραντεβού» (card w51-w5, D-W51-50: what the doctor's 69 takes from
the patient's 53 moved here, every word and test id the caller's; the 53 and the patient's «Αλλαγή» screens draw it
unchanged):

- `templates/step-screen` (`StepScreen`, the implementation of `modules/appointments/ui/change-screen`'s
  `ChangeFrame`, which is now its patient wrapper with the booking's words and test ids): a step screen of its own
  (U-102) — «←» / «‹» (`backIcon`), the title, the content, «Άκυρο / action» pinned below 744 and in the flow from it
  (`cancelLabel: null` one way on, `bar: false` none), a `footer`. `placement`: `page` · `pane` (the 50's split from 950) · `solo` · `centred` (the right column of `SplitView from="laptop" centred`: `solo` below 1128, the split's 640
  centre from it). `data-slot="step-screen"` / `"step-screen-bar"`. `barNote` (D-W52-59α): a line that must ALWAYS be
  in sight — a limit a long content reached — in the bar over «Άκυρο / action», inside an `aria-live="polite"` place
  (`data-slot="step-screen-bar-note"`) that is there before its words (`''` keeps it ready and empty, left out there
  is none); while it has words the bar holds the bottom of the screen from 744 too (`tablet:sticky`, `data-noted`) and
  below 744 the content ends a line higher (`step-screen-note-room`). The muted line of the kit, text alone.
- `molecules/radio-rows` (`RadioRows`, moved): one choice as whole rows (U-112), `frame` `phone` | `always`.
- `molecules/note-field` (`NoteField`, moved): the words with «n/max» under them; `maxLength` is the caller's (no
  default of a feature's), `height` `note` | `short` | `review`, `data-slot="note-field"`.
- `molecules/round-link` (`RoundLink`, moved): the round 40 link in its 48 target, `data-slot="round-link"`.
- `molecules/context-card` (`ContextCard`): what a step screen is about — a `leading` circle (a photo, initials), the
  word, the strong line, the muted lines (empty ones left out). The patient's `ChangeContext` draws it with the
  doctor's photo.
- `molecules/bullet-list` (`BulletList`): «Τι θα γίνει», short muted lines with their dot.
- `lib/article-text` (wave 5.2 · screen 85, D-W52-99 / 103 / 104): the closed schema of an article's text as the server
  checks it — `ARTICLE_TEXT_LIMITS`, `articleLinkIssue` (`https:` only), `readArticleVideoUrl` (YouTube / Vimeo ⇒ provider
  and id), `articleVideoEmbedUrl` (the ONE frame template: `youtube-nocookie.com`, Vimeo `dnt`), `articleTextStats` /
  `articleTextOverLimit`, `readArticleText` (a strict reading with a stack: a document of the schema, else `null`),
  `cleanArticleTextDoc` (an editor's document as the server stores it: each text cleaned, only the schema's keys,
  nothing to send ⇒ `null`).
- `lib/rich-text` `buildArticleRichText(doc, images)` and `molecules/rich-text` (D-W52-104): the blocks of the closed
  schema — underline, strike, highlight, line breaks, a quote, «Σημαντικό», a rule, an uploaded image with its caption,
  a video (`rich-text-video.svelte`: no frame until pressed, then one sandboxed frame), a table; a node outside the list
  is not drawn. `RichText` `userContent`: an outside link opens in a new tab with `rel="nofollow ugc noopener
noreferrer"`. A picture that does not load leaves its place (`data-slot="rich-text-image-missing"`, 16:9 on `muted`,
  at most `figure-max` 320, the `Picture` glyph, named by its words; the caption stays). The tolerant reader of the CMS
  texts is unchanged.
- `icons/picture` (`Picture`, wave 5.2 · screen 85, round 2): the article prototype's picture (`64-switch/sw.js:679`,
  `AR_PIC`), path for path — 40 (`figure-glyph`) at the 1.4 stroke, in the text's colour; `PICTURE_GLYPH` its lines for
  a caller that draws without Svelte (the editor's own node).
- `molecules/radio-rows` `notePlace="under"` (screen 85, `sw.css:627-628` `.w-arkind`): an option's note on its own
  line under the label, 13 muted, 2 apart (`after`, the default, keeps it beside the label).
- `molecules/note-field` `labelLook="section"` (screen 85, `sw.css:527` `.w-slh`): the label as a section's quiet name,
  15/600 muted (`title`, the default, keeps the field's 16/600 heading).
- `molecules/link-card` (`LinkCard`, wave 5.2 · screen 84): a framed link to what a card is about — a muted glyph, the
  small word over a strong line (`title`, or the caller's `body` snippet: stars and a day), «›»; `name` says the whole
  link aloud, `onclick` lets the caller take a plain press over (a step of its history). Used by a review's «Το
  ραντεβού · …» and by the row «Η κριτική του ασθενή» of screen 68. No colour under the pointer (U-100).
- `molecules/notice-card`: `detail` — a last line of the caller's own (words with a `tel:` link inside); `icon`
  (wave 5.2, screen 77's status) — a 24 glyph before the words, decorative, none by default.
- `molecules/button-stack`: an action's `href` makes it a link in the same look (its `onPress(event)` first: a caller
  may take the plain press over); `disabled` / `loading` lock it.
- `lib/navigation`: `useHistorySteps(flow)` — the step screens' history (`open(href, depth)`, `leave(fallback)`: back
  the steps it was opened with, else replace with the page it belongs to); `useAppointmentSteps` is its patient
  wrapper. `App.PageState.doctorAppointment` counts the doctor's 69.
- `lib/visit-length` (🔴 D-W52-10, U-212.4): `VISIT_LENGTHS` — 15, 20, then every quarter to two hours, the ONE list of
  the sign-up and of a doctor's services — `isVisitLength`, and `formatVisitLength(minutes, locale, 'long' | 'short')`:
  under an hour in minutes, from one hour in hours («1 ώρα και 30 λεπτά» / «1 ώρα 30′», «2 ώρες»).
- `lib/appointment-when`: `appointmentDayMonthLabel` («22 Οκτωβρίου»); `lib/relative-words`: `relativeGenderLabel`.

Wave 5.1 · screen 70 «Αλλαγή ώρας» / «Υπηρεσίες και κόστος» (card w51-w6, D-W51-51 / 52; every word and test id the
caller's):

- `molecules/diff-box` (`DiffBox`): the 52's «Ήταν / Νέα ώρα» box — rows of a muted label and a value (bold, or
  struck through for what it was, `struck`), a `note` under a thin line. The patient's `TimeDiff` is now its wrapper
  (same classes, `appointment-time-diff`); the 70 draws «Ήταν / Νέα ώρα» and «Διάρκεια · Σύνολο υπηρεσιών» with it.
- `molecules/check-rows` (`CheckRows`): MANY choices as whole rows (U-112, never tiles) — the words over a muted line,
  the dark box with its tick on the right (the checkbox primitive's `foreground` tone), `role="checkbox"` rows in a
  `group`; a press names the row's value, the caller keeps what is chosen. An option's `disabled` (D-W52-59: a limit
  the caller keeps is reached, screen 80's three) holds its row back: dimmed, `aria-disabled` — never the `disabled`
  attribute, so it keeps its place in the keyboard's order — and its press names nothing. An option's `followed`
  (D-W53-58, screen 88) ends the row closer and draws the caller's `after` snippet under it, inside the frame and above
  the next row's line — a line with a press of its own (a link or a button), never inside the row's button.
- `molecules/amount-field` (`AmountField`): an amount with its sign (the caller's «€»), `inputmode="decimal"`, the
  caller's `maxLength`, its own `error` under it (`role="alert"`, the field red); the caller reads the text.
- `molecules/action-offer` (`ActionOffer`, moved from `modules/appointments/ui/cancel/components/offer`): «Θέλετε
  απλώς άλλη ώρα;» — the words on the left, an outlined link on the right (`onOpen` takes the plain press). The 53
  passes its own test ids; the doctor's 69 offers screen 70 with it.
- `molecules/fact-row`: `notes` — muted lines of what the fact is now («Τελική τιμή που ορίσατε.»), before the hint.
- `lib/http`: a refusal keeps its flat `details` (`ApiError.details`, strings / finite numbers / booleans / nulls,
  16 keys and 200 characters at most; anything nested is none) — the 409 «Δεν χωράει» reads them.
- `lib/calendar-day`: `calendarDayStripLabels` («Δευ 16» over «Νοε», «Δευ 16 Νοε» its name; the profile's strip
  delegates to it) and `addCalendarDays`.

Wave 5.1 · screen 71 «Διόρθωση έκβασης» (card w51-w7, D-W51-62; every word and test id the caller's):

- `molecules/terms-box` (`TermsBox`, moved from `modules/appointments/ui/cancel/components/terms`): the 53's `.a-terms`
  band — its name small and muted, each row its strong words over the muted ones, a thin line between
  (`data-slot="terms-box"`). The 53 draws «Προθεσμία ακύρωσης» with it (its own `appointment-cancel-terms`, `mb-4`), the
  71 «Τώρα».
- `molecules/radio-rows`: an option's `note` — a quiet word after its label («όπως είναι τώρα», 12 muted, part of the
  row's name; `data-slot="radio-rows-note"`).

Wave 5.1 · screen 72 «Νέο ραντεβού» and the page of the cancel link `/a/<token>` (card w51-w8, D-W51-70 / 72; every
word and test id the caller's):

- `molecules/person-rows` (`PersonRows`): people as whole rows in one framed list (U-112) — the initials in their
  circle, or the caller's sign on the chip's fill (`glyph`, «Νέος ασθενής»), the name over muted lines, a quiet `note`
  («Χωρίς λογαριασμό eDoctor», `data-slot="person-rows-note"`), the «›» on the right; 72 high, one line between rows,
  no colour under the pointer (U-100). A press names the row's `id`; `label` or `labelledby` names the list.
- `molecules/radio-rows`: an option's `detail` — a muted line under its label (the 72's «30′ · 50 €» of a service;
  `data-slot="radio-rows-detail"`, the row 64 high).
- `molecules/context-card`: a `trailing` snippet on the right (the 72's «Αλλαγή» of the chosen patient) and the
  caller's `class` (its own margin).
- `templates/step-screen`: `backHref: null` draws no «←» (a page with nowhere behind it, the cancel link's).
- `lib/http`: `httpPublicPost` — a public write without cookies (`credentials: 'omit'`), the envelope and `ApiError`
  as `httpPost` reads them; the cancel link writes with it.

Wave 5.1 · screen 73 «Οι ασθενείς μου» (card w51-w9, D-W51-03 / 74 / 75; every word and test id the caller's):

- `molecules/person-rows`: `look="lines"` — the 55's rows of a list of people (no frame, a line under each row, the
  circle 48, the name 16), a row with `href` is ONE link (`onSelect(id, event)` may open it in place), and
  `selectedId` fills the open person's row from 1128 (`laptop:bg-chip`, `aria-current="page"`). `framed` (the 72's)
  stays the default; `onSelect` now also hands the press after the id.
  Wave 7.1 (screen 142): `fillFrom="split"` fills it from 950, for a list that splits there.
- `molecules/status-row` (`StatusRow`, new): a thing with a state as ONE link row — the title 15/600 over its muted
  line, the state's `StatusPill` and «›» at the end, a line under it; in a box narrower than 520 (`row-wide`) the pill
  goes under the texts. The 73's appointments of a patient.
- `molecules/fact-row`: `muted` draws the values in the muted colour (what was never given, «Δεν έχει δοθεί»).

Everything under `src/shared/ui` is generic (U-02.1, guarded by
`tests/architecture/shared-ui-generic.test.ts`): words, hrefs and the locale
come from the caller as props, a Paraglide key is only `common_*` or the
component's own name (`date_of_birth_field_*`, `image_uploader_*`), and the
product's frame lives in `src/modules/shell`.

Wave 5.2 · screen 78, a picture picked and cut on the device (card w52-w2; D-W52-06, D-W52-38, D-W52-40 — what the
doctor's photos use first and the articles' cover and pictures after them):

- `lib/image` (no page's word, nobody's picture): `checkImageFile(file, rules, measure?)` — a picked file against its
  `ImageFileRules` in the order that costs least (the type the browser names, the weight, then the pixels by
  `measureImageFile` = `createImageBitmap`, the camera's rotation applied); the first failure is the answer (`type` |
  `size` | `dimensions`), a file that cannot be read as a picture is not of the types, a browser that cannot measure
  leaves the pixels to the server. `readAsDataUri` (the `data:` text a JSON body carries). The cut:
  `maxImageCropZoom`, `imageCropRect`, `clampImageCrop`, `panImageCrop` over an `ImageCrop` (`zoom`, and the cut's
  middle as fractions of the picture) and `ImageCropRules` (`aspect`, the least pixels) — pure, whole pixels, always
  inside the picture, never under the least; `null` zoom for a picture too small to cut. `loadImage(url)` (with
  `crossOrigin = 'anonymous'`, or the canvas could never be read back) and `cutImageToJpeg(image, rect)` (a canvas of
  exactly the cut's pixels).
- `molecules/image-cropper` (`ImageCropper`; `src`, `source`, `rules`, `bind:crop`, `label`, `describedBy`,
  `zoomLabel`, `disabled`, `testId`): a frame of the cut's shape that shows exactly what is kept — the picture placed
  by percentages of the cut, so no size of the screen is read — dragged to move it (the arrows too) and the kit's
  `Slider` to go in (`+` / `−` on the frame too). One control named by the caller; no colour under the pointer.
  `data-slot="image-cropper"`, `"image-cropper-frame"` (`data-dragging`), `"image-cropper-image"`.
- `lib/http` `httpSessionUpload(method, path, { body, signal, onProgress })`: the session write that tells how much of
  its body has been sent — `XMLHttpRequest`, because `fetch` cannot — under the rules of every session call: the
  cookies, the page's language, JSON in and out, the envelope's `data`, a refusal with its status, code and `details`,
  a lost or abandoned request as status 0.
- `templates/step-screen`: the placement `menu` — the right column of a MENU of sections that splits from 950 and
  centres what a section opens (`SplitView widths="menu" centred`): the `solo` column below 950, from 950 the split's
  own box and the section's smaller title; with `besideList` no «‹» there. `subtitleId` gives the subtitle an id for a
  control it describes.

Wave 5.2 · step 0, the wide web's layout (card w52-w0; 🔴 U-215.3, U-216.2, D-W52-11 … 14 — ONE frame for the bar and
the page):

- `templates/split-view`: from its zone (`split:` or `laptop:`, by `from`) the root stands in the page's frame —
  `w-full max-w-wide mx-auto`, 1920 at most and centred beyond it — with `solo` too. A list's own column starts under
  the bar's mark: its caller gives it `laptop:pl-pane-inset` (48 from 1128; 24 at 950–1127) only where it stands
  beside what it opened, never in the one column (`solo`, below the zone).
- `templates/split-view`'s menu from 1128: the column is `max(420, 30 %)` of the frame and the menu of 324
  (`split-menu`) stands in its middle, never closer than 48 to its edges (`laptop:px-menu-centred`); 950–1127 as before
  (340, 24 a side).
- `templates/split-view`'s fold (`widths="menu"` only): `rail?: Snippet` is what the menu folds to — a rail of icons
  the caller draws — and `bind:folded` its state. With a `rail` the column glides between `grid-menu` and `grid-rail`
  (72, 120 from 1128: the frame's inset on each side of the bar's mark) in 0.32 s, the menu (ONE width while it
  glides: 292, 324 from 1128, `w-menu-fixed`) leaves in 0.12 s before the rail arrives (0.2 s after 0.14 s), and back
  (the menu 0.2 s after 0.12 s) — CSS transitions on the root's `data-folded` alone, whatever the device's motion
  setting. The menu and the rail are both always in the page (`data-slot="split-view-menu"`, `"split-view-rail"`), each
  scrolling on its own, the hidden one `inert`; pressing changes only the state (no class changes, nothing is drawn
  again). Below the zone, and with `solo`, there is no rail and no button and the state is not read: every class of
  the fold waits for the zone, and `inert` follows the rail's own box (a `ResizeObserver` on it — the zone itself is
  never read in JS), so a screen turned narrower keeps its menu live.
- `SplitViewFoldButton` (same folder; `label`, `class`): the button of the fold — the caller puts one in the menu
  (beside its title) and one in the rail, each with its own name («Σύμπτυξη του μενού», «Άνοιγμα του μενού»). A real
  `<button>` of 48 with `aria-expanded`, `data-slot="split-view-fold"`, no colour under the pointer (U-100); it reads
  the template's context and draws nothing outside a `SplitView` whose menu folds. After a press the template moves
  the focus to the button of the part that shows.
- `organisms/app-header`: `frame?: 'box' | 'page' | 'split-page'` (`AppHeaderFrame`, `data-frame`). `box` (the default)
  is apple.com's 1024 in the middle. `page` is always the page's frame: from 744 `max-w-wide`, 24 a side and 48 from
  1128, where the navigation stands in the exact middle (out of the row, as `compact`). `split-page` takes that frame
  from 950 only on a page that stands on a `SplitView` — the `split-page:` variant of `layout.css`
  (`body:has([data-slot='split-view']) &`), CSS alone: right in the server's HTML, one source, and with `solo` too.

Wave 5.3 · screen 86 «Ιατρεία» (card w53-w1; 🔴 D-W53-03, D-W53-21 — the sign-up's address flow, ONE code for the
sign-up and a new office of the doctor's dashboard; a module never imports another, so it moved here, the sign-up's
tests unchanged in meaning):

- `lib/address-search`: the client of the address search our server proxies to Google Places (moved from
  `modules/doctor-onboarding/api/{address-search,town}` and `ui/steps/hooks/use-address-search.svelte.ts`) —
  `searchAddressSuggestions` / `pickAddressDetails` (the details' mapper inside the endpoint), `readAddressSearchFailure`,
  `addressSuggestionsQuery` (never retried, never asked again for the same words, gone with the screen: Σ17), the
  hook `useAddressSearch` (the session token in its closure alone, D-W3-02), a typed town's centre
  (`townPointQuery`, our own catalogue, no Google), the keys `addressSearchQueryKeys` (`['address-search', …]`, every
  read with the sign-out's mark), the limits `ADDRESS_*` and the maps `ADDRESS_MAP`, the fields' rules
  (`isValidStreetLine`, `isValidPostalCode`, `keepPostalCodeInput`, `formatPostalCode`, `isCompleteAddress`,
  `formatAddressLine`; the sign-up's `lib/validation` re-exports them by the same names) and the draft of an address on
  its way (`AddressDraft`, `addressDraftOf{Details,Device,Manual}`, `toAddressBody`: the `address` body of the server's
  office writes, D-W3-33).
- `molecules/address-row` (`AddressRow`, moved from the sign-up's `components/address-row`): the 48 tile with its glyph
  and the words beside it, busy with a spinner.
- `molecules/address-fields` (`AddressFields`): the joined fields of an address — the country read only, the street
  line, the postal code (digits and a space alone, «5 ψηφία» until it has them), the town; every word the caller's,
  test ids by a prefix.
- `organisms/address-search` (`AddressSearch`): the field and what shows under it — the device's position below two
  letters, the suggestions with the manual row and the credit, none / a failure, a notice; every word the caller's.
- `organisms/pin-map` (`PinMap`, moved from the sign-up's `components/map-box`): the map with a pin of an address,
  still (`inert`) or live (the pin fixed in the middle, «+» / «−», the hint until the first move); the map library only
  through `MapView`'s `import()` (U-24.4). `data-slot="pin-map"`, its pin `pin-map-marker`.
- `molecules/action-bar`: `primaryLabel: null` — the secondary alone at the row's start; `templates/step-screen`:
  `saveLabel: null` (the bar with «Άκυρο» alone: a step whose way on is a row of its content) and `eyebrow` (a muted
  line over the title, «Νέο ιατρείο · 1 από 3»).
- `molecules/menu-row`: `icon` takes `house-cross` too (`MenuRowIcon`, the application's `MenuRowIconName`) — the row
  «Ρυθμίσεις ιατρείου» of the doctor's «Μενού».

Wave 5.3 · screen 87 «Το ιατρείο» (card w53-w2; 🔴 D-W53-39 — the sign-up's own pieces of an office, ONE code for the
sign-up's screen 38 and the pages of «Το ιατρείο»; a module never imports another, so they moved here, the sign-up's
tests unchanged):

- `lib/office-form`: the rules of an office's facts — `OFFICE_PHONE_MAX_LENGTH` (16), `OFFICE_GETTING_THERE_MAX_LENGTH`
  (1000), `OFFICE_FLOOR` (−1 … 20, the ground floor first), `OFFICE_PARKING_KINDS`, `OFFICE_PAYMENT_OPTIONS` (the five,
  U-111.2), `isValidOfficePhone`, `keepGettingThere`, `officeFloorOf`, the amenities with their parents
  (`withOfficeAmenityParents`, `officeAmenitiesAfterChoice`, `officeAmenityChoicesOf`, `toggleOfficeParkingKind`; Ε6),
  `officePaymentOptionsOf`, and the words of the three pieces (`officeAmenityWords`, `officePaymentWords`,
  `officeDetailsWords`: the registration's keys). The sign-up's `lib/validation` / `lib/payload` / `lib/office` call them
  by their old names; its `config` keeps only the contact phone's 16.
- `molecules/textarea-field` (`TextareaField`, from the sign-up's `components/directions-field`): an optional text under
  its name, «49/1000» under it, cut at its bound in the box too; the counter `${testId}-counter`.
- `molecules/checkbox-list` (`CheckboxList`, from the sign-up's `components/amenity-details`): a small heading and its
  checkbox rows, ticked dark (U-129.1), each row `${testId}-${id}`.
- `organisms/place-details` (`PlaceDetails`): the phone (its error and help the caller's), the floor as Airbnb's counter
  and the directions — the sign-up's «Πώς θα σας βρουν οι ασθενείς;» and «Πώς θα σας βρουν» of screen 87.
- `organisms/amenity-picker` (`AmenityPicker`): the four cards one under the other with the details under Parking and
  the access, the elevator only off the ground floor; every change sent with its parents.
- `organisms/payment-picker` (`PaymentPicker`): the five ways as cards, only the five ever sent, in their order.

Wave 5.3 · screen 89 «Ώρες διαθεσιμότητας» (card w53-w4; 🔴 D-W53-67 — the prototype's own looks, generic):

- `primitives/switch` (`Switch`): `tone` — `contrast` (the default since 26/12/2026, owner: never blue), the track on in
  the page's ink, or `primary` by name (`sw.css` `.w-hrsw`: the hours' «Δέχεστε ραντεβού online εδώ», «Ανοιχτά», «Με ημερομηνία λήξης»); the off track,
  the sizes and `hover` as they were.
- `molecules/date-of-birth-field` (`DateOfBirthField`): `min` of the `single` variant — the first day the browser's
  calendar offers (`YYYY-MM-DD`, today for a day ahead: «Μία ημέρα», «Διακοπές», «Περίοδος»); none without it.
- `molecules/select` (`Select`, round 2, D-W53-73): `align` (`start`, the default, or `center`) and `indicator`
  (`true`, the default; `false` draws no chevron — `primitives/select` `SelectTrigger`'s `indicator`): a value alone in
  the middle of its box (`sw.css` `.w-hrrange select`, the hours' «Από» – «Έως»); the list, its keys and its name as
  they were.
- `primitives/chip` (`Chip`, round 2, D-W53-73): `variant="ring"` — the chosen pill ringed 2 in the words' colour
  (border and inset ring, no reflow), NO fill, its words bold; idle the thin `line-2` border (`sw.css` `.w-hr .b-pill`,
  the step of 89). `outline` (its band fill) stays as it is for the filters and the sign-up.

Wave 5.3 · screen 91 «Ρυθμίσεις κρατήσεων» (card w53-w6; 🔴 D-W53-90 — the prototype's own looks, generic):

- `molecules/switch-card` (`SwitchCard`, new — 89's `ToggleCard` promoted with its second consumer): a switch of a page
  in its framed card (`sw.css` `.w-hrcard`) — the title 16/600 over a muted 14 line, the `contrast` `Switch` on the right
  without a check; it shows what the caller holds (`checked`) and asks for the other value (`onChange`), `disabled`
  holds it. 89's «Δέχεστε ραντεβού online εδώ», «Ανοιχτά», «Με ημερομηνία λήξης» and 91's «Δέχεστε ραντεβού online».
  🔴 D-W53-104.3 (wave 5.3, screen 93, card w53-w8): `look="row"` — no frame, one row of a list of switches (`sw.css`
  `.w-ntsw`: 72 high, a line under it, the title 15/600 over a muted 13 line); `card` by default, every other consumer as
  it was. 93's four SMS to the patient.
- `molecules/select` (`Select`): `label` — a quiet name INSIDE the box over the chosen words (`appt.css` `.r-fld`: 12 muted
  over 16; 91's «Σε κάποιο ιατρείο διαφορετικά», a field per office); it names the trigger unless the caller does. None by
  default: every other consumer as it was.
- `molecules/radio-rows` (`RadioRows`): `strong` — every label 15/600 in a row of 64, without a detail too (`sw.css`
  `.w-chkrow`: 91's choices in words, «Έως 8 ώρες πριν»); by default a plain row stays 56 with its label 14/500.

Wave 5.3 · screen 92 «Σύνδεση ημερολογίου» (card w53-w7; 🔴 D-W53-100.9):

- `lib/http` `httpSessionEnvelope(method, path, options)` (new, generic): a session call (the cookies, `no-store`, the
  page's language, a refusal of HTTP an `ApiError` as every session call's) that answers the WHOLE envelope —
  `{ status, message, data }`, each word `null` when it is none — for a module that answers a refusal of its own with
  `200` and names it in `message` (`calendar-sync`: `status: 'error'`, `message: 'REAUTH_REQUIRED'`, `data: []`). The
  caller reads the words against its own closed list (U-65.6). `httpSessionGet` / `Post` / `Put` / `Patch` / `Delete`
  answer the `data` as they did.
- `design/tokens` (web names): `provider-tile` 44 — the tile of a provider's mark on its card (`sw.css` `.w-ckic`).

Wave 6.1 · screen 99 «Στοιχεία επιχείρησης» (card w61-w2; 🔴 D-W61-2J / 2K):

- `templates/step-screen` (`StepScreen`): `cancelDisabled` — «Άκυρο» muted and refused (the `ActionBar`'s own
  `secondaryDisabled`), for a form whose «Άκυρο» puts the saved values back and has nothing to put back while nothing
  changed (`99-business` `till.js` `.a-text[disabled]`). Pressable by default: every other consumer as it was.
- `molecules/radio-rows` (`RadioRows`): `disabled` — the choice shown and never changed (a page that reads only, an ended
  licence of the till): every row refused, no arrow, NOT dimmed (`till.css` `.k-biz .a-radio[disabled]`). None by default.

Wave 6.1 · screen 100 «Έδρα και ιατρεία» (card w61-w3; 🔴 D-W61-39 / 3C):

- `primitives/text-button` (`TextButton`): tone `accent` — the colour of a destructive link of the doctor's settings (87's
  «Διαγραφή ιατρείου»); with `underline` it is «Αφαίρεση ταμείου» (U-255.1: underlined, so it reads as something to
  press). Under a pointer only its line grows (U-28.4), never a colour (U-100).
- `templates/step-screen` (`StepScreen`): `eyebrowBesideList` — the line over the title names the menu's section the
  screen stands beside, so it shows only from 950 (beside the list, where «←» is gone, `till.js` `.w-ofeye`); below 950
  «←» says where the page is. At every width by default: every other consumer as it was.

Wave 6.1 · screen 101 «Σύνδεση με τον πάροχο» (card w61-w4; 🔴 D-W61-40 / 4F):

- `molecules/text-field` (`TextField`): `placeholderAtRest` — the placeholder stands in the EMPTY field at rest too, the
  label floated over it, for a stored value told without ever being the field's value (a masked name the server answers,
  «Αποθηκευμένο · γράψτε μόνο για να αλλάξει»); what is typed replaces it. Only while focused by default: every other
  consumer as it was.
- `molecules/password-field` (`PasswordField`): passes `placeholderAtRest`, `readonly`, `inputClass`, `spellcheck` and
  `autocapitalize` on to its `TextField` — a secret of a third system is a `new-password` with no spell checking, shown
  read only with an ended licence (D-W61-2N's muted words). Nothing changes for a caller that does not name them.
- `icons/ionicon`: `key-outline` (Ionicons) and `power-plug-outline` (MaterialCommunityIcons, the prototype's plug, which
  Ionicons has none of) — extracted from the application's fonts, byte for byte the way of `w0-b1-web-ionicons.py`.

Wave 6.1 · screen 102 «Σειρές παραστατικών» (card w61-w5; 🔴 D-W61-5A / 5C):

- `templates/choice-picker` (`ChoicePicker`, `ChoiceDialog`, type `ChoicePickerOption`): screen 89's «Ιατρείο» box and its
  window, lifted from the doctor's module so two modules draw the SAME one (89's hours, 102's series; `sw.css`
  `.w-hrpick`): the 40 tile with the caller's glyph (`icon` snippet), the small word over the chosen label (16 / 600, cut
  on one line), «⌄», and the window of `ActionDialog` (a sheet below 744, the window from 744) with the choices one under
  the other as `RadioRows` (`frame="always"`, a label and a muted `detail`). A press of another choice closes it and hands
  the value on (the chosen one again hands on nothing). `ChoiceDialog` is the window alone — an optional `lead` line,
  `wrapTitle` for a question, `closeOnPick={false}` when the caller closes it once its write is done, `disabled` while it
  is on its way (102's «Η «Νέα απόδειξη» ανοίγει με»). A template because it composes `ActionDialog` (a layer never
  imports one above it). Every word comes in by props (U-02.1).

Wave 6.2 · screen 120 «Τρόποι πληρωμής» (card w62-w1; 🔴 D-W62-14):

- `templates/choice-picker`: `ChoiceDialog` and `ChoicePicker` take an optional `note`, a muted line UNDER the choices —
  what another choice would cost (120's «Οι αλλαγές που δεν αποθηκεύσατε σε αυτό το ιατρείο χάνονται.», `sale.js`
  `pmSheet` `.w-php`); the window's `lead` stays the line over them. Nothing changes for a caller that does not name it.
- `icons/ionicon`: `wallet-outline` (Ionicons, the prototype's wallet of the row «Τρόποι πληρωμής»), extracted from the
  application's font the same way (`tooling/scripts/w61-w4-glyph-extract.py`, checked byte for byte on `card-outline` and
  `cash-outline` first).

Wave 6.2 · screen 121 «Τερματικά καρτών» (card w62-w2; 🔴 D-W62-2D):

- `icons/ionicon`: `calculator-outline` (Ionicons, the prototype's terminal `pos` of the row «Τερματικά καρτών»: a device
  with its screen and its keys), extracted from the application's font the same way (checked byte for byte on
  `card-outline` first).

Wave 6.2 · screen 108 «Προσθήκη στην απόδειξη» (card w62-w7; 🔴 D-W62-78, U-273):

- `molecules/numeric-keypad` (`NumericKeypad`): the amount typed on the phone — twelve keys in three columns (1 … 9, the
  caller's decimal sign, 0, ⌫), each 64 high, fully round, the figures 28 (U-273's 26 is not on the scale: the nearest
  above, `heading-lg`), the chip's fill, a press dims, no colour under the pointer (U-100). Controlled (`value`,
  `onChange` only when a key changed it), `maxDigits` (every digit counted, 7 by default) and `maxDecimals` (2); the
  names of ⌫ and of the group are the caller's. No word of a till: 112 takes it again. Story «Playground», «Dot As The
  Sign».
- `lib/amount`: `typeAmountKey(value, key, rules)` (the keypad's rules: a digit past the digits or the decimals is not
  taken, the sign once, «0,» first, a lone «0» gives way) and `keepAmountTyped(raw, rules)` (the same rules over a field's
  whole text: a comma or a dot is the sign, anything else left out) — a field and the keypad keep the same amounts.
- `molecules/amount-field`: `size="lg"` — the amount alone on its page (the whole column, its name shown over the figure,
  30 / 600, the 16 corner; `symbol=""` draws no sign); and the field now shows what the caller KEPT of a keystroke (a
  letter it refused leaves nothing). Story «Large».
- `templates/choice-picker`: `ChoiceDialog` takes `after` (what stands under the rows, a box that goes with the choice)
  and `footer` (the window's own buttons, `ActionDialog`'s footer) — with `closeOnPick={false}` a press only chooses and
  the buttons decide. Story «A Choice With A Box And Buttons».
- `templates/step-screen`: `backNarrow` — «‹» below 744 only (U-243.1), for a form whose «Άκυρο» is the way back on the
  wide web (105's form inside the sale).

Wave 6.2 · screen 115 «Εκδόθηκε» (card w62-w14; 🔴 D-W62-E6):

- `lib/qr` (`encodeQr(text)`, `qrVersionFor(text)`): our own QR encoder, no dependency — ISO/IEC 18004 in byte mode (the
  text's UTF-8 bytes), level M, versions 1 … 40 (a link of the server's 1 000 characters fits: version 26), the mask of the
  lowest penalty by the rules of the encoder the application draws with, so the same text draws the same symbol on both
  sides (`qr-reference.fixture.json`: 12 reference matrices, equal cell by cell); a text no version holds is `null`.
- `primitives/qr-code` (`QrCode`): the symbol as SVG in the page — dark on a white square in both themes, a quiet zone of
  four modules, `role="img"` named by the caller, the caller's square size; nothing for `null`. Stories «Playground»,
  «Lengths».
- `design/tokens` (web names): `qr-code` 112 — the receipt's QR (`sale.css:279` `.q-dqr`).

Wave 6.1 · screen 103 «Η σειρά» (card w61-w6; 🔴 D-W61-6G / 6C):

- `lib/amount` (`readAmountInCents(text, maxCents)`, `readAmount(text, max)`): the site's ONE reader of an amount typed —
  euros with a comma or a dot and at most two decimals, 0 to the caller's bound, `null` for anything else (a sign, a
  third decimal, a grouping, a letter); never rounded, cents whole. Moved from the doctor's charges (screen 70), which
  read it now with their own bound (`readDoctorAmount`, the same behaviour and tests); the till reads the threshold of a
  tax with it (`TILL_TAX_THRESHOLD_MAX_CENTS`, the column's `Int`).
- `icons/ionicon`: `receipt-text-outline` (MaterialCommunityIcons, the prototype's receipt with its lines: the card of
  what a series issued) — extracted from the application's font with the stdlib twin of the extraction script, which
  reproduces the existing `receipt-text-plus-outline` byte for byte.

Wave 6.1 · screen 105 «Το είδος» (card w61-w8; 🔴 D-W61-89):

- `templates/step-screen` (`StepScreen`): `titleClamp` — a title of words the person typed (an item's description, 500 at
  most) on two lines at most, cut after them (`line-clamp-2`, `105-item` `till.css` `.k-ftitle`); on as many lines as it
  takes by default: every other consumer as it was. Story «A Typed Title, Two Lines At Most».
- The item's form reads an amount with `lib/amount` (the final price and the price limit in the column's cents, the
  quantity limit with `readAmount`) and opens its lists with `templates/choice-picker` `ChoiceDialog` (a lead line, the
  choices one under the other with their detail) and its archive with `templates/action-dialog`, as they are.

Wave 6.1 · screen 106 «Από τις υπηρεσίες μου» (card w61-w9; 🔴 D-W61-94):

- `molecules/check-rows` (`CheckRows`): an option's `trailing` — a figure at the row's end, between its words and its box
  (15 / 600, figures of one width: an amount) — and `trailingMuted`, words in the figure's place (13 / 500, muted, in the
  `price-min-w` column: «Τιμή στην απόδειξη»); the group's `mutedUnchecked` makes a row left out read muted (its words and
  its figure 500, `till.css` `.k-mrow.off`), for a list where every row starts chosen. Without them every consumer is as it
  was. Story «With Figures».

Wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» (card w61-w10; 🔴 D-W61-A6): nothing new under `src/shared`. The wizard
uses the sign-up's `templates/wizard-screen` (`WizardScreen`, its three stages, «Πίσω» / «Επόμενο», the pills on top),
`molecules/selectable-cards` (the offices and the ways of payment, one under the other), `molecules/check-rows`,
`molecules/switch-card`, `molecules/notice-card`, `templates/choice-picker` `ChoiceDialog`, `primitives/text-button` and
`primitives/button` as they are.

Wave 6.3 · screen 124 «Συσκευές και εκτυπωτές» (card w63-w1; 🔴 D-W63-13, U-301.1):

- `lib/user-agent` (`readUserAgent(userAgent, maxTouchPoints)`, `readThisUserAgent()`, `userAgentLabel(facts, locale)`):
  which browser this is and on what, read against closed lists from the browser's own user agent (its first 512
  characters) — `browser` (Chrome, Safari, Firefox, Edge, Opera, Samsung Internet), `system` (Mac, Windows, Linux,
  ChromeOS, iPhone, iPad, Android; a «Macintosh» with a touch screen of more than one point is an iPad) and `handheld`
  (iPhone, iPad, Android: «Αυτός ο browser» rather than «Αυτός ο υπολογιστής»). Said as «Chrome σε Mac» («Chrome on
  Mac»), «Browser σε Mac», the browser alone or «Browser». Read and said in the browser alone: nothing of it is sent,
  stored or logged (U-65.6); on the server there is no browser (all `null`).
- `icons/ionicon`: `print-outline` (Ionicons, the prototype's printer of the row «Συσκευές και εκτυπωτές»), extracted from
  the application's font the same way (`tooling/scripts/w61-w4-glyph-extract.py`, checked byte for byte on
  `card-outline` first).

Wave 6.3 · screen 127 «Εμφάνιση απόδειξης» (card w63-w4; 🔴 D-W63-41 · D-W63-43):

- `molecules/file-drop` (`FileDrop`): a file of the device dropped on the zone or chosen through it — ONE button (an upload
  glyph, the caller's line, the underlined way to the files) over a hidden chooser of the caller's types (`accept`), the
  first file alone unless `multiple`; the border darkens while a file is held over it (`data-drag-over`, a state, never a
  flash: U-100); nothing is read or sent by it. Story `Molecules/FileDrop`.
- `lib/http`: `httpSessionUpload` takes a `PUT` too (a write that puts the one picture of its address in place, with its
  progress); `httpSessionFile(path, signal, params)` asks a file its query names (escaped as every read's).
- `icons/ionicon`: `receipt-outline` (Ionicons, the prototype's receipt of the row «Εμφάνιση απόδειξης»), extracted the
  same way.
- `design/tokens` (`platform.spacing`): the preview's column (`receipt-preview` 340, `receipt-preview-gap` 40,
  `receipt-preview-top` 88), the roll as the page draws it (`receipt-roll` 220, `receipt-roll-lg` 300), the A4 sheet as it
  prints (`receipt-a4` 792) and its miniature (`receipt-a4-preview` 288), the A4 paper's edge to its words on the screen
  (`receipt-a4-edge` 72: the page margin 48 and the paper's 24, the room «Μοντέρνα»'s band runs over, D-W63-4D), the logo
  on the A4 paper (`receipt-logo` 80).

Wave 6.3 · screen 128 «Αποστολή με email και SMS» (card w63-w5; 🔴 D-W63-56 · D-W63-58):

- `icons/ionicon`: `send-outline` (Ionicons, the prototype's paper plane of the row «Αποστολή με email και SMS»),
  extracted the same way (the script reproduced `receipt-outline` byte for byte first).
- `design/tokens` (`platform.spacing`): the receipt's email drawn at a mail's width (`receipt-mail` 384, its words on the
  shared scale) and shown at the prototype's 300 (`receipt-mail-preview`, the zoom between them), the phone of its SMS
  (`receipt-sms` 260).

Wave 6.4 · screen 130 «Παραστατικά» (card w64-w1; 🔴 D-W64-03, U-323):

- `icons/ionicon`: `till-register-outline` and `till-register` (selected) — eDoctor's own cash register, the approved
  drawing of `review/wave6/136-notify/icon.html` (no font has it): traced from its 24 strokes (2 wide, round) to ONE
  filled outline on the 512 artboard, whole numbers and `M` / `L` / `Z` only (the kit's form), by
  `tooling/scripts/w64-w1-till-register-glyph.py`. The tab «Ταμείο» (filled when current) and the row «Ρυθμίσεις
  ταμείου»; `card-outline` stays the card's («πληρωμή με κάρτα»). Story «Till register» of `Icons/Ionicon`.

## Provider access

Provider internals stay private. Screens and modules consume provider state through exported hooks, context helpers, or explicit props.

Root providers belong in `src/shared/providers` and are composed from `src/routes/+layout.svelte` or a route group layout.

## Storage and preferences

Persist only small, sanitized preference snapshots. The shared storage keys are (`$shared/config`
`preferencesStorageKey`, `consentStorageKey`):

```txt
edoctor.<appEnv>.preferences.v1
edoctor.<appEnv>.consent.v1
edoctor.<appEnv>.consent-recorded.v1
edoctor.<appEnv>.helpful.v1
edoctor.<appEnv>.favorite-pending.v1
edoctor.<appEnv>.till-office.v1
edoctor.<appEnv>.staff-activity.v1
edoctor.<appEnv>.staff-renewal.v1
```

`till-office.v1` (wave 6.1, screen 96, U-251.3, D-W61-B5; `storage/till-office-storage`): the office this device's till
opens in — `{ v: 1, officeId }`, a server id only (`sanitizeTillOffice`), written by a choice of the office alone, never
sent to the server, forgotten at a sign-out (`forgetTillOffice`, the standing host).

`staff-activity.v1` and `staff-renewal.v1` (wave 7.1, screen 141; `storage/staff-session-storage`): WHEN somebody last moved
in a backoffice tab of this browser, and WHEN the team's session was last given new cookies in it — each `{ v: 1, at }`, one
instant for all its tabs and their reloads, never who and never a token; one of the future or of another shape is none
(`sanitizeStaffInstant`), and the end of the session forgets both (the team's frame).

Do not persist TanStack Query caches, auth sessions, or large business payloads in the preferences store.

## Imports

- Use `$shared/<area>/<leaf>` imports.
- Export explicit named APIs from folder entrypoints.
- Avoid wildcard parent barrels for runtime code.
- Shared code must not depend on feature modules.

## Generated Code

Generated output lives under `src/generated`, not `src/shared`.

```txt
src/generated/
  paraglide/   Paraglide i18n output, imported through $paraglide
  api/         OpenAPI codegen: the vendored spec (openapi.json) and the
               generated wire types (schema.ts), imported through $generated/api
  design-tokens.css
```

Paraglide output is generated into `src/generated/paraglide` and imported through `$paraglide`. Do not edit generated files by hand.

The backend's OpenAPI 3.1 contract is vendored and codegen'd into
`src/generated/api` (see `documentation/framework-stack.md` for the scripts).
The generated types are tracked, never hand-edited, and exempt from the barrel,
Prettier, and ESLint rules (like the Paraglide output). Feature modules may not
import `$generated/api` directly; the wire types they need are re-exported
through the shared client layer at `src/shared/lib/api-client` and consumed via
`$shared`, so the module allowed-import list stays intact.

## Shared API Client

`src/shared/lib/api-client` is the generic building block for the typed
`openapi-fetch` client, mirroring `src/shared/lib/http`. It owns:

- the client base URL (`getApiBaseUrl()`; every contract path carries its module
  segment, e.g. `/doctor/public/doctors`) so request URLs match the hand-written
  `http` client exactly,
- the SSR `fetch` injection seam,
- the response envelope/error guard (`unwrapEnvelope`, reusing `ApiError` from
  `src/shared/lib/http`), since `openapi-fetch` does no runtime validation,
- the `$shared` re-export of the generated wire types: the views by name, and since wave 3 a write's JSON body and an
  answer's `data` by the operation's id (`ApiRequestBody<'createAppointment'>`,
  `ApiResponseData<'addPatientRelative', 201>`). Only a feature's own `api/` narrows them, and only facts leave it
  (`architecture-pattern.md` «Wire ⇒ facts (W-4)», the rule and its guard),
- the page's language on every request (`requestLanguageHeaders`, D-W3-39), as `$shared/lib/http` says it.
