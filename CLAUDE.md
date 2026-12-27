# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Uncut": a personal portfolio built as a printed magazine. Each markdown file is one full-viewport sheet, turned sideways. The public site is plain TypeScript and DOM; React is used only by the local editor ("press desk").

## Commands

```bash
npm run dev                            # site at /, press desk editor at /admin
npm run build                          # tsc (typecheck only, strict) then vite build
npm test                               # vitest run
npx vitest run -t 'round-trips'        # tests matching a name
npx vitest run src/pages.test.ts       # one file
npx tsc                                # typecheck alone; there is no linter
```

Pushing to `main` tests, builds and publishes to Cloudflare Pages (`.github/workflows/deploy.yml`), so a push is a production deploy.

## Architecture

**Content to screen.** `content/<issue>/NN-slug.md` → `parsePage` (`src/pages.ts`) → `Page` with `blocks` → `renderIssue` (`src/render.ts`) → `startMagazine` (`src/engine.ts`: turning, edge buttons, hashes, `inert`, the Contents overview). `src/main.ts` wires these together. `content/issues.json` chooses the active issue; only that one is rendered.

- Filename order is the page order. Folios are computed from it, and skip 02 because the Contents sheet ("the uncut sheet") is 02 and has no file. The engine builds Contents itself; it is not a page in the strip.
- `neighbourError` throws at startup if adjacent sheets share a `ground`. The one exception is paper followed by paper with `continues: true`. Adding, removing or reordering sheets can trip this.
- `continues: true` (or the label `Continued`) stacks a sheet under the previous piece in Contents.

**Two content formats, one model.** Format 2 has YAML front matter with a `blocks` array. Format 1 has flat `key: value` lines plus a body whose syntax depends on `form` (`@ ` margins, `| key | value` facts, ` | `-separated album lines). V1 is converted by `legacyPageToBlocks`, so rendering only ever reads blocks. Conversely, v2 pages have `prose`, `facts`, `albums` etc. back-filled from their blocks. Both formats exist in the content folder; the editor always writes v2.

**Blocks.** `src/blocks.ts` defines the block union, the empty-block factory, the catalog and the sheet presets. `split` holds leaf blocks only. A new block type or field also needs changes in `src/render.ts`, `src/admin/editors/BlockEditors.tsx` and `normalizeLeaf` in `src/content-io.ts`. `normalizeLeaf` lists fields explicitly, so a field missing there is silently dropped on save, and `verifyWrite` won't report it.

**Styling hooks and copyfitting.** The cover poster's optional `notice` prints a diagonal band in place of the stamp; delete the line to remove it. `spreadClass` in `src/render.ts` maps `kind` + `form` to the CSS classes in `src/magazine.css`, and `[data-ground]` sets ground and contrast tokens universally. One-sheet pieces render an optional per-page `word` field as `.foot-word` below `.sheet`, sized from its letter count to overrun the sheet and cropped at `--foot-h`. `src/fit.ts` copyfits every non-poster, non-crate sheet via `--fit` (rerunning on resize, font load, and image load, and in the press desk preview iframe) while ranked lists set as five full-height columns on wide viewports and five rows on narrow ones (shrinking or dropping sleeves before text). `form: year-crate` renders the interactive countdown in `src/countdown.ts`: the full list (2024 and 2026) sits inside the normal sheet, while opening a record mounts a full-bleed overlay measured against the window and hides the edges and fore-edge tabs via `body.is-record`. Notes of 260 characters or fewer are set large on one page; longer ones flow in columns and slide. A record without an image gets a drawn sleeve. It re-layouts on resize, `document.fonts.ready`, and `countdown:remeasure`, and closes on its "close" button, browser Back (one history entry per visit), `countdown:close`, Escape, hash changes, or entering Contents. Self-hosted `@fontsource` faces (Bodoni Moda, Barlow Condensed, Source Serif 4) follow the Apple faces in each font stack.

**Press desk.** `press-desk.ts` is a Vite plugin that serves `/api/press/*` in dev only, to loopback clients only, and writes directly to `content/`. `src/admin/` is its React UI; it is not part of the production build. Every sheet write validates the whole issue first (`validateDocs`), and creating, moving or deleting a sheet renumbers all the files. The live preview calls the same `renderPage` as the site, inside an iframe with `magazine.css`. `pages.ts`, `blocks.ts` and `content-io.ts` are imported by Node, the browser and the tests, so keep DOM and `import.meta` out of them.

**Media** lives in `content/<issue>/media/` and is referenced by bare filename. `mediaUrl` falls back to other issues and throws if nothing matches, but `render.ts` catches that, so a missing file renders blank or as a drawn sleeve instead of failing the build.

TypeScript imports use explicit `.ts`/`.tsx` extensions, and `erasableSyntaxOnly` rules out enums and parameter properties.

## Design rules

Read `docs/BIBLE.md` first: the idea, the decisions already made and by whom, what content is real, and what is next. Update it when any of those change.

`docs/superpowers/specs/2026-12-03-magazine-philosophy.md` governs anything visible; read it before changing UI. `docs/superpowers/plans/2026-12-03-magazine-navigation-build-plan.md` has the navigation behaviour and the decisions not to reopen. It treats the sketch `.superpowers/sketches/a7b.html` (gitignored, local only) as the source of truth. The essentials:

- It must look like one printed object, never a web app: no navbar, cards, pills, drawers, search box, foreign embeds or vertical scrolling within a sheet. The fore-edge tabs are the only persistent element.
- Six flat inks only (red, yellow, blue, green, ink, paper), plus cream for type on dark grounds. No tints, gradients, shadows or transparency.
- Photosensitive safety is non-negotiable: no flashes, strobing or flicker. Motion is one slow eased move (about a second), jumps of more than one sheet are instant cuts, and `prefers-reduced-motion` turns every glide into a cut.
- The sample copy carried over from the sketch is stand-in text. Don't invent copy or treat it as the author's voice.
- Commit only when the owner asks.
