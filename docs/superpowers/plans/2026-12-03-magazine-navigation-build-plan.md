# Uncut: navigation build plan

For the building agent. This turns one accepted sketch into the real site. Read the whole file before touching code.

- **Accepted sketch (the source of truth):** `.superpowers/sketches/a7b.html`. Open it in a browser (`python3 -m http.server 8099` from `.superpowers/sketches/`, then `http://127.0.0.1:8099/a7b.html`). It is one self-contained file. If this plan and the sketch disagree, the sketch wins, then tell the owner.
- **Readable sources of that sketch:** `.superpowers/sketches/a7-src/` (`body.html` markup, `a2-base.html` base styles and engine, `extra.css`, `sheet.css`, `sheet7.css`, `script.js`, `sheet7.js`, `year.py`, `build7.py`). `build7.py` is the assembler that produced `a7b.html`. `.superpowers/` is gitignored, so these files are local only.
- **Paper rules (must also be read):** `docs/superpowers/specs/2026-12-03-magazine-philosophy.md`. Sections "Color, and the big word" and "Finding your place" are binding.
- **Variant not chosen:** `a7.html` makes the page number the way to the sheet. The owner picked the **Contents tab** (`a7b`). Do not build the number variant.

## Decisions confirmed by the owner

- **Build target:** the magazine replaces the projector. It becomes `index.html` and `src/`. The lamp, the gate, and the reel go away. Do not leave the old UI beside it.
- **Copy:** dummy, taken from the sketch’s stand-in pages and not rewritten. Real pieces replace those files later. Do not invent new sentences, and do not treat the dummy as the author’s voice.
- **Filling it later:** one markdown file per page, in `content/vol-iv/`, read in filename order. The author adds a page by adding a file. Folios are assigned from that order. The deck, the tabs, and the sheet read that list. There is no second list of titles. Details are in the cursor plan and in section 7 below.
- **Still not in this build:** a phone-only contents tree, a line per year inside Reviews, and any commit.

## 0. Decisions already made. Do not reopen

1. The site is one printed object, a magazine called **Uncut**. Aesthetic is the top priority. Nothing may look like a web app.
2. Two ways to move, and no third:
   - **Turn the page** sideways, one full sheet at a time.
   - **The uncut sheet**, an overview of the whole issue, reached from the Contents tab.
3. **Fore-edge index**: narrow coloured tabs down the right edge, one per section. This is the only persistent element and it reads as the edge of the paper.
4. **Contents is the sheet.** It is not a page in the sideways strip. Turning, dragging and arrow keys never land on it.
5. **One motion** between a page and the sheet: lift the page straight up (open sheet) and let it back down from above (choose a page). Transform only. Nothing scales. Nothing is clipped or masked.
6. No navbar, cards, pills, drawers, sliders, search box, floating buttons, "see all" stamps, or extra "all pages" tab.
7. Not to be built or mentioned: night field (`b.html`), the old Vite "projector" UI, a running-head word nav, a bottom strip of ticks, a turned corner, a page-number-as-button.
8. **Nothing is committed unless the owner asks.**

### Photosensitive safety (locked, non-negotiable)

No strobe. No full-frame flash. No snap to white. No brightness flicker. No high-contrast oscillation. No very short title cards. Every movement is a slow, single, eased move (about one second). Jumps of more than one sheet are **cuts** (instant), so loud grounds are never run past the eye. With `prefers-reduced-motion: reduce`, the page stays still: all glides become cuts, the sheet appears with no lift, and no rule travels.

### Copyright and voice

Do not embed copyrighted film frames, clips or soundtracks. The sample copy in the sketch (journal text, reviews, project blurbs) is stand-in copy and must not be treated as the author's voice. Replace it from `content/`, never invent it.

## 1. What the user sees (behaviour)

### Pages (sideways strip)

- A signature of about 8 to 16 sheets per issue, full viewport each, one ground colour edge to edge. Sketch has 24 for demonstration.
- Move by: drag (mouse, not on text or controls), touch swipe, left/right arrow keys, the coloured **edge buttons** (the neighbour's ground colour already showing, labelled with the neighbour's name), and the fore-edge tabs.
- Scroll-snap, `scroll-snap-type: x mandatory` on the `.deck`. A turn of one sheet glides. A jump of more than one sheet is an instant cut.
- Each sheet's address is its id as the hash (`#journal`, `#book`). Jumps push history state so browser Back returns. First load with no hash replaces to `#cover`.
- Non-current sheets are `inert`. Focus moves to the sheet's heading when a sheet is chosen.
- Page numbers (folios) are plain printed numbers. They are **not** links in the chosen variant.

### Fore-edge tabs

- Fixed, full height, right edge. Width `--thumb: 26px` (22px under 800px wide). Background ink between tabs.
- One tab per section, in order, each in its section colour, label set vertical (`writing-mode: vertical-rl`), gothic, uppercase, `0.625rem`, letter-spacing `0.22em`:
  - Contents: yellow bg, ink text. **This is the way to the sheet.**
  - Journal: green, ink
  - Reviews: blue, cream
  - Year: paper, ink
  - Work: red, cream
  - Colophon: ink, cream (cream hairline on its left)
- The tab for the current section is pulled out `margin-left: -12px` and bold (`aria-current="true"`).
- Tabs go to the first sheet of their section (`#journal`, `#book`, `#year`, `#tally`, `#colophon`). `#contents` opens the sheet.
- Every sheet's right padding is increased by `--thumb` so content never sits under the tabs.

### The sheet (Contents)

Opening it from any page:

1. Press the **Contents** tab (or `Escape`, or the skip link). The hash becomes `#contents`.
2. The page you are holding **lifts straight up and off**, translating up by its full height. Underneath, the sheet is already printed and static.
3. The sheet is a cream field. Top: a **yellow band** carrying the cropped word **CONTENTS** in red serif, uppercase, cropped by the right and bottom of the band. Left of it small, a red square and the Japanese word 目次. Over the band at the top: the press line (registration mark, "Uncut · Vol. IV · December 2026", "Press sheet 1 of 1 · N pages · printed one side", registration mark).
4. Under the band, one **row per section**. Each row starts with a coloured **label block** (section name in gothic, big serif count of pieces at the bottom) in that section's colour, then that section's pieces left to right, wrapping.
5. Each **piece** is the opening page at thumbnail size. A piece of several pages is **one stack**: later pages are offset right by 7px each, behind the first. Under each piece a **caption**: folio number, a middle dot, the piece's title from the contents list, and ` · N pp` when it has several pages.
6. At the bottom, the press foot: registration marks and a six-ink colour bar, the line "Trim to marks. Choose a page to hold it."
7. Page you came from gets only a thin ink outline, like all the others. **No stamp, no red highlight.**

Choosing a page:

1. Click a page (or focus it and press `Enter` or `Space`).
2. That page, full size, is **let down from above** onto the sheet. Same slow motion as the lift, in reverse.
3. When it has landed, the real deck is restored underneath, scrolled to that sheet, focus goes to its heading, and the veil is removed. The hash becomes that sheet's id.

Leaving without choosing: `Escape` while on the sheet returns to the page you left. Browser Back does the same.

### Grouping rules for the sheet

Sections, in order, with colours:

| Group | Includes | Label block bg / text |
| --- | --- | --- |
| The issue | cover, colophon | yellow `#ffe14a` / ink |
| Journal | journal pieces | green `#0c9a4a` / ink |
| Reviews | book, film, painting, record | blue `#1a3bff` / cream |
| Year | the year-end list pages | paper `#f3e2c4` / ink |
| Work | each project | red `#e10600` / cream |

- A sheet with `data-label="Continued"` or a `data-cont` attribute belongs to the previous piece's stack.
- The contents spread itself is not a piece on the sheet. It is the sheet.
- Scale: sections will grow (four years of reviews, many projects). Because pieces are grouped and stacked, ninety pages become about forty pieces. If a section gets very long, add rows. Do **not** shrink labels or invent sub-navigation. The sheet scrolls vertically (this is the one place a vertical scroll is allowed).

## 2. Architecture

The sketch is a single static HTML document using plain DOM and CSS, with no framework. The real site can use any framework as long as the DOM and behaviour below are preserved. Recommended structure:

```
<html data-nav="edge">
  <body>
    <a class="skip" href="#contents">Skip to contents</a>
    <button class="edge edge-prev" id="prev">…</button>
    <button class="edge edge-next" id="next">…</button>
    <nav class="thumb" id="thumb" aria-label="Sections">  <!-- the fore-edge -->
      <a class="t-contents" href="#contents" data-section="contents"><span>Contents</span></a>
      <a class="t-journal" href="#journal" data-section="journal"><span>Journal</span></a>
      <a class="t-reviews" href="#book" data-section="reviews"><span>Reviews</span></a>
      <a class="t-year" href="#year" data-section="year"><span>Year</span></a>
      <a class="t-work" href="#tally" data-section="work"><span>Work</span></a>
      <a class="t-colophon" href="#colophon" data-section="colophon"><span>Colophon</span></a>
    </nav>
    <div class="deck" id="deck" aria-label="Magazine pages">
      <p class="press-head">…</p>
      <section class="spread …" id="cover" data-label="Cover" data-section="cover" data-ground="red" data-ink="cream">…</section>
      … one <section class="spread"> per page, in reading order, NO contents section …
      <p class="press-foot">…</p>
    </div>
    <p id="status" role="status" aria-live="polite" class="sr-only"></p>
  </body>
</html>
```

Each `.spread` needs: `id`, `role="group"`, `aria-roledescription="page"`, `data-label` (name for the edge button and caption), `data-section` (cover, journal, reviews, year, work, colophon), `data-ground` (red, yellow, paper, blue, green, ink), `data-ink` (ink or cream, the text colour on that ground).

`data-ground` and `data-ink` drive the colour of the neighbour edge buttons. Keep them correct.

### Why the contents is detached

In the sketch the original contents `<section id="contents">` is removed from the document before the deck is read, and its list of links is kept in a detached `<div>` (`contentsDoc`). Titles for the sheet's captions are read from that list's `.index a` links, so the sheet and the printed contents list never disagree. In the real site, take titles from the content source (front matter) directly. The `#contents` id is then given to the sheet's band element so the hash, the tab and the skip link resolve to something real.

## 3. State and algorithm

Constants and state:

```js
var sheet = false;     // true while the uncut sheet is open
var busy = false;      // true while a motion runs. Ignore input while true.
var here = 0;          // index of the page you left (used when opening)
var pos = [];          // per page: {x, y, z} slot on the sheet
var sc = 1;            // sheet scale (page → thumbnail)
var thumbH = 0;        // thumbnail height
var contentH = 0;      // total sheet height
```

`index()` is `round(deck.scrollLeft / deck.clientWidth)` clamped to `[0, n-1]`.

### `go(id, how)`

1. **First**, before looking up the element: if `id === "contents"`, then if not `sheet`, call `openSheet(how === "load")`, and return. (`how === "load"` is first paint or a Back/popstate and means do it instantly with no veil.)
2. Find the element. If it is missing or not a spread, return.
3. If `sheet` is true, call `closeSheet(index)` and return.
4. Otherwise a normal page move. Far jump (more than one sheet away) or `load`: `behavior: "instant"`. A one-sheet turn: `smooth`, unless reduced motion (then `instant`). Update `history.replaceState` to `#id`, focus the heading, and finish.

### Link handling

A document-level click handler takes any `a[href^='#']` whose target exists. It calls `preventDefault`, `pushState` (if the target is not the current sheet), then `go(id)`. The `.skip` link is excluded and has its own handler calling `go("contents")`.

`popstate` calls `go(location.hash.slice(1) || "cover", "load")`.

### `finish()` and settle

`finish()` returns immediately while `sheet` is true. Otherwise it sets the hash, repaints the edge buttons and tabs, applies `inert` to non-current sheets, stops the sound if not on the record page, and (after the first interaction) announces `label, N of M` in the status region. Call it when a scroll settles (`scrollend`, with an 80ms timeout fallback).

### `measure()`: the sheet layout

All numbers are CSS pixels and come from the viewport:

```
W = innerWidth;  H = innerHeight              // page height H (no strip)
narrow = W < 640
cols  = W >= 1000 ? 7 : narrow ? 3 : 5
pad   = narrow ? 14 : 36
lab   = narrow ? 0 : 96                       // width of the label column
gx    = narrow ? 12 : 18                      // gap between pieces
fan   = 7                                     // offset of each stacked page
s     = (W - 2*pad - lab - (cols-1)*gx - 5*fan) / (cols * W)   // scale
tw    = W*s;  th = H*s;  rowH = th + 44       // thumb size, row pitch
bandH = round(max(150, min(innerHeight*0.36, 320)))
word font-size = round(bandH * 0.72)
y     = bandH + 40
```

For each group in order:

- Place the label block at `left: pad`, `top: y`, `width: lab-14`, `height: th` (or, when narrow, a flat 22px bar across the full width and `y += 30`).
- `x = pad + lab`. For each piece, its width is `tw + fan*(pages-1)`. If it would pass `W - pad`, wrap: `x = pad+lab`, `y += rowH`.
- Each page of the piece: `pos[n] = {x: x + fan*k, y, z: 40 - k}` (stack: first page on top). The caption sits at `top: y + th + 6`, `left: x`, `width: pieceWidth`.
- `x += pieceWidth + gx`. After the group: `y += rowH + 6`.

After all groups: place the press foot at `y`, `contentH = y + 40`, and set a spacer to that height so the deck can scroll.

### `flat()`

For every page with a slot: `transform: translate(x px, y px) scale(s)` with `transform-origin: 0 0`, `z-index: pos.z`. Pages are absolutely positioned, each full viewport size, and scaled down. The page itself is the thumbnail. No separate image.

### `veil(n)`: the moving copy

A full-size, fixed copy of page `n`, laid over everything, used only for the motion:

```js
var c = spreads[n].cloneNode(true);
c.removeAttribute("style"); c.removeAttribute("id"); c.removeAttribute("tabindex");
c.classList.remove("is-here"); c.classList.add("veil");
c.setAttribute("aria-hidden", "true"); c.inert = true;
// strip every id inside it (avoid duplicates) and remove any <audio>
document.body.appendChild(c);
```

### `openSheet(instant)`

1. Return if already `sheet` or `busy`. `here = index()`. Stop any sound.
2. Make the veil of `here` **before** changing any classes (unless `instant === true` or reduced motion, then none).
3. `sheet = true`; add `is-sheet` to `<body>`; `deck.scrollLeft = 0`; make every spread focusable and not inert; `measure()`.
4. Scroll the sheet so the page you left is vertically centred: `top = clamp(0, contentH - innerHeight, pos[here].y - (innerHeight - thumbH)/2)`. If `here === 0` use `0`.
5. `flat()`. Replace the hash with `#contents`. Update the status text: "Contents. The uncut sheet, N pages. Choose one."
6. No veil: add `is-flat` (labels visible) and stop.
7. With a veil: `busy = true`. Set `will-change: transform`. After **160 ms** (so the sheet has been drawn and decoded under the page), set `transition: transform 1s cubic-bezier(0.6, 0, 0.2, 1)` and `transform: translateY(-101%)`. At **700 ms** add `is-flat` (labels fade in, see below). At **1250 ms** remove the veil, `busy = false`.

### `closeSheet(i)`

1. Return if not `sheet` or `busy`. Make the veil of page `i` (none under reduced motion).
2. `done()` does: `sheet = false`, `busy = false`; remove `is-sheet`, `is-flat`; clear every spread's inline `transform`, `z-index`, `tabindex` and `is-here`; `deck.scrollTop = 0`; `deck.scrollTo({left: i * clientWidth, behavior: "instant"})`; `finish()`; focus the heading of page `i`; then remove the veil after two animation frames.
3. No veil: call `done()` now.
4. Veil: `busy = true`. Start it at `translateY(-101%)`, `will-change: transform`. After **80 ms** set `transition: transform 0.95s cubic-bezier(0.6, 0, 0.2, 1)` and `transform: translateY(0)`. At **1100 ms** call `done()`.

### Keyboard on the sheet

- `Escape` toggles: on the sheet, `closeSheet(here)`. On a page, `openSheet()`.
- On the sheet: `Enter` or `Space` on a focused page chooses it. Arrow keys do nothing.
- On a page: `ArrowRight` and `ArrowLeft` turn. Do not hijack arrows inside inputs or a horizontally scrollable table.

## 4. CSS essentials (copy values from the sketch)

Colours, only these six:

```
--red #e10600   --yellow #ffe14a   --blue #1a3bff
--green #0c9a4a --ink #16120c      --paper #f3e2c4   (cream text on dark: #fff6e4)
```

Sheet mode, `body.is-sheet`:

- `.deck` becomes `display: block; position: relative; overflow-y: auto; overflow-x: hidden; scroll-snap-type: none; background: var(--cream); height: 100dvh`.
- `.spread` becomes `position: absolute; left: 0; top: 0; width: 100vw; height: 100dvh; transform-origin: 0 0; overflow: hidden; cursor: pointer; outline: calc(1px / var(--s)) solid var(--ink)`. Children get `pointer-events: none` so the page is one click target. Hover and focus: outline `calc(3px / var(--s))`. `--s` is set on `.deck` by `measure()`.
- Hide the edge buttons and the fore-edge while on the sheet (`opacity: 0; visibility: hidden; pointer-events: none`, `transition: opacity 0.3s, visibility 0.3s`).
- Labels (`.grp`, `.cap`, `.press-head`, `.press-foot`) start at `opacity: 0`. When `is-flat` is set they fade to `1` over 0.4s after a 0.5s delay.
- `.cword`, the band: `position: absolute; left: 0; top: 0; width: 100vw; overflow: hidden; background: var(--yellow); color: var(--red)`. Its word: serif, weight 400, uppercase, `line-height: 0.78`, `letter-spacing: -0.04em`, `left: -0.04em; bottom: -0.14em`, `white-space: nowrap`. Font size is set inline by `measure()`.
- `.grp` label block: gothic `0.6875rem`, `letter-spacing: 0.16em`, uppercase, inset 1px ink border. The count `<b>` is serif `2.6rem`, `line-height: 0.9`.
- `.cap`: gothic `0.625rem`, `line-height: 1.3`, `letter-spacing: 0.12em`, uppercase, ink.
- `.press-head`, `.press-foot`: flex, `gap: 1.2rem`, gothic `0.6875rem`, `letter-spacing: 0.18em`, uppercase. `.reg` registration marks are 13px circles with a cross. The colour bar is six 1.5rem × 0.7rem blocks in a 1px ink border.

The veil:

```css
.veil.spread { display: block; position: fixed; z-index: 100; left: 0; top: 0;
  width: 100vw; height: 100dvh; transform: none; outline: none;
  overflow: hidden; pointer-events: none; cursor: default; }
```

Specificity matters. The sheet-mode rule for `.spread` would otherwise apply to the veil. Keep `.is-sheet .spread.veil` to override it.

Hide the original Contents section's content on the sheet, and keep the `.herestamp` element hidden. Reduced motion: `.veil { display: none !important }`, no transitions.

Fonts, type and the rest of the page styling are in `a2-base.html` (the base styles) and `extra.css`. They are unchanged by this work and must be ported as they are. The pages keep their existing design.

## 5. Performance rules (learned the hard way)

- **Only animate `transform`.** An earlier version animated `clip-path` (a window opening from the page's slot) and felt sloppy. It redraws the whole page every frame. Do not reintroduce it.
- **Draw before moving.** The sheet is laid out and rasterised under the veil, and the motion starts after a short delay (160 ms on open, 80 ms on close). Do not start the move in the same frame as the layout change.
- The veil is a clone of one page, so only one large layer moves. The 20+ scaled pages stay static.
- Measured in the sketch (in-app browser): open, slowest frame 26 ms with none over 33 ms; close, none over 30 ms on a warm run, one 467 ms stall on a cold first run (suspected first-time image decode). Re-measure on the real build with a `requestAnimationFrame` delta logger around both motions.
- Images: give them intrinsic sizes and decode them before the sheet is first opened (or accept the cold stall and preload).

## 6. Accessibility

- Every spread is a `role="group"` with `aria-roledescription="page"` and `aria-label` "Label, N of M". Non-current spreads are `inert`.
- Edge buttons have `aria-label` "Next page, {label}" and "Previous page, {label}", and are hidden at the ends.
- The fore-edge is a `<nav aria-label="Sections">`, current tab `aria-current="true"`.
- A visually hidden live region announces `label, N of M` after a move, and the sheet's open message.
- On the sheet each page is focusable (`tabindex="0"`) with its label, and `Enter` or `Space` opens it. The skip link goes to the sheet.
- Visible focus styles on every control. Forced-colors: tabs and sleeve use `Canvas` and `CanvasText` with a 1px border.
- Colour is never the only signal: tabs and edges carry their names.

## 7. Content model for the real site

Per issue: an ordered list of pieces. Each piece has a title, a section (`journal`, `reviews`, `year`, `work`), a date, and one or more sheets (opener plus continuation sheets). Section colour and ground follow the paper rules (see `docs/superpowers/specs/2026-12-03-magazine-philosophy.md`):

- A loud ground for a poster sheet (opener, contents, cover), paper ground with one narrow band for reading sheets, a loud ground for a short review, black only for a sheet with a picture.
- **Neighbours never match.** Two touching sheets must not share a ground, except two paper sheets inside one continued piece. Validate this when building the sequence, and fail the build if it breaks.
- Titles come from the piece. The sheet caption is the folio, a dot, the title, and ` · N pp` if multi-page.
- Folio numbers are the printed page number of each sheet in order. The cover is `01`.

Sheet types allowed: cover, contents (the sheet), opener, reading, review, report, plate, colophon. Do not invent a ninth.

Archive: an issue stays short (about 8 to 16 sheets). Past issues are reached by a line on the sheet or the colophon, which opens that issue at its cover. Do not let one issue grow forever.

## 8. Build order

1. **Port the base.** Bring the page styling and sheets from `a2-base.html`, `body.html` and `extra.css` over, wired to real content. No navigation changes yet. Check the pages match the sketch.
2. **Deck and turning.** Scroll-snap deck, drag, arrows, edge buttons with neighbour ground, `inert`, hashes, history, far-jump cuts, reduced motion. Source: `script.js`.
3. **Fore-edge tabs.** Tabs with section colours, current tab pulled out, link targets.
4. **Remove Contents from the strip.** Detach it, keep titles for the sheet, give `#contents` to the band.
5. **The sheet.** `measure()`, `flat()`, grouping, stacks, captions, label blocks, band, press head and foot. Source: `sheet7.js`, `sheet.css`, `sheet7.css`. Check it statically first (open with `#contents`).
6. **The motion.** Veil, lift and let-down, timings from section 3, reduced-motion cuts.
7. **Edge cases and a11y**, section 9 and 6.
8. **Verify** against section 10. Show the owner before calling it done.

## 9. Edge cases to handle

- Load with `#contents`: open the sheet instantly, no veil.
- Load with a page id: show that page, no motion.
- Back and Forward across sheet and pages: always `go(..., "load")`, no animation.
- `busy` while a motion runs: ignore clicks, keys and wheel.
- Resize while the sheet is open and not busy: re-run `measure()` and `flat()`.
- The record page's sound must stop when you leave it, and when the sheet opens.
- A multi-page piece inside the sheet opens its first page when its stack is chosen.
- A narrow viewport (under 640px): 3 columns, section labels become thin full-width bars. **This is not yet verified in the sketch.** Test it, and expect the work.
- A very short viewport: the band is at least 150px, so check the first row is still reachable.
- Do not let the cover's `next` edge or an arrow key ever land on Contents. The first sheet after the cover is the first page.
- Drag scrolling must not start from text, tables, controls or links.

## 10. Acceptance checklist

Behaviour:

- [ ] Cover, arrow right, drag, edge button and swipe all go to the first page, and never to a Contents page. No console errors.
- [ ] Contents tab opens the sheet from every page, including the cover, with the page lifting up and off.
- [ ] Choosing any page on the sheet lets that page down from above and lands on the right sheet, hash and focus correct.
- [ ] `Escape` toggles. Back returns. A reload on `#contents` shows the sheet.
- [ ] Sheet shows every piece grouped by section, counts correct, multi-page pieces are one stack, captions match printed folios.
- [ ] Neighbour ground rule validated across the whole sequence.
- [ ] Reduced motion: no glide, no lift, no travelling rule. Everything cuts.
- [ ] Far jumps are cuts.

Look:

- [ ] Only the six inks. Flat. No gradient, shadow, blur, radius or transparency anywhere.
- [ ] The cropped word on the band, and on the poster sheets, is cropped by its edge, not shrunk to fit.
- [ ] No navbar, card, pill, drawer or floating control exists anywhere.
- [ ] No stamp on the sheet.

Performance and safety:

- [ ] Frame timing during open and close shows no frame over 50 ms on a warm run.
- [ ] No brightness flicker or flash in any frame. The lift is a single eased move.
- [ ] Only `transform` is animated for the page motion.

Phone:

- [ ] Fore-edge, sheet and motion checked at 375px width.

## 11. Known gaps and risks

- **Motion was judged only from stills and frame timing.** The owner judged the final version acceptable ("keep it as a tab"), but real-device feel and a phone have not been tested.
- **Phone width is unchecked** for the sheet and the fore-edge. The owner said earlier that if the phone is a problem, the old tree (contents, section, list, piece) could be used on phone and the sheet on desktop. This has not been decided.
- **Four years of reviews** is not sketched. Proposal, not accepted: one line per year in the Reviews row. Ask the owner before building it.
- A transcript sample on the Tally page does not hold its columns (proportional type). Fix when the real project pages are built.
- The sketch has a spare "Continued" label convention for stacked pages. Make that a real field in the content model.
- The owner confirmed the build target: the magazine replaces the projector in `src/` and `index.html`.
- The owner confirmed the copy: dummy pages from the sketch, behind a markdown page list that is easy to replace later. See “Decisions confirmed by the owner.”
- Nothing from this work is committed.

## 12. Files

| What | Where |
| --- | --- |
| Accepted sketch | `.superpowers/sketches/a7b.html` |
| Readable source and assembler | `.superpowers/sketches/a7-src/` |
| Sketch images and sound | `.superpowers/sketches/` (`ice.jpg`, `sea.jpg`, `room.jpg`, `dunes.jpg`, `green.jpg`, `wind.m4a`) |
| Variant not chosen (number is the way in) | `.superpowers/sketches/a7.html` |
| Paper rules | `docs/superpowers/specs/2026-12-03-magazine-philosophy.md` |
| This plan | `docs/superpowers/plans/2026-12-03-magazine-navigation-build-plan.md` |
