# The Uncut bible

Start here. This explains what this portfolio is, why it looks the way it does, what was decided, what must be respected, and what is left to do.

Last updated 27 December 2026. Live at [charafeddine.me](https://charafeddine.me).

**In one minute**

- It is a software engineer's portfolio built as a printed magazine called *Uncut*. You turn pages sideways. It is not supposed to look like a portfolio.
- The look comes first and the content comes second. The look is done. Most of the content is still placeholder.
- The one test for any change: **cover the subject, and every page must still look like the same magazine.**
- Pushing to `main` publishes the site.

![The magazine today](sketches/now.jpg)

## 1. The idea

Charafeddine did not want a normal portfolio. The giant type, the sideways page turning and the unusual navigation are deliberate, and so is giving up some accessibility conventions to get them. Do not "fix" the site back into a normal one.

The reference is a **Japanese and Swiss editorial magazine**: flat ink, hard edges, huge cropped Bodoni, tiny condensed capitals, a few Japanese section marks.

Rebellious does not mean random. The rebellion is in the scale, the colour and the refusal to behave like a web page. Everything else is strict, and that strictness is what makes it look intentional.

## 2. The critique that shaped it

In December 2026 the owner asked for an objective critique. They liked the art direction but felt it lacked homogeneity. Claude reviewed it, and this was the verdict.

![Before the redesign](sketches/before.jpg)

**What was already excellent, and must stay:** the cover, LONG, SLOW and the Contents page. The colours, the edge tabs and the page turning.

**What was wrong:**

1. **It read as two magazines.** Four pages shouted. Almost every other page was small type in the top-left corner with half the page empty. That looks unfinished, not rebellious.
2. **The engineering work was the weakest part.** The four projects were the emptiest pages, at the very end. Looking unlike an engineer's portfolio is a choice. Making the engineering look like leftovers is a mistake.
3. **The 2026 albums page was a web app.** It had pills, bordered buttons and instructions, and strips of full-colour photos fighting each other beside flat ink.
4. **Phones lost content.** Lists ran off the bottom of pages that do not scroll.
5. **The typefaces only existed on Apple devices.** Everyone else saw a different design.

**The conclusion:** the loud pages were right and the quiet ones were wrong. Coherence came from raising the quiet pages to the level of the loud ones, not from calming the loud ones down.

## 3. What makes it one magazine

These are the judgments behind the redesign. Use them when a new page does not fit an existing pattern.

1. **Every page needs one giant thing.** A cropped word, a huge number or a full-size sleeve. If everything on a page is medium-sized, it belongs to another magazine.
2. **Big and small, with little in between.** Scale contrast does the work that boxes, icons and decoration do elsewhere.
3. **One flat colour owns the page.** One opposing block at most. Photographs are the only other colour, one at a time.
4. **No accidental emptiness.** Space around a giant word is composition. A paragraph alone in a corner is an unfinished page. Type grows to fill its page.
5. **The same job gets the same layout.** All records share one layout and only the colour changes. All projects share one layout. Variety comes from colour and words.
6. **Minimal means nothing extra.** Before adding a control, a hint or a strip, remove it and see whether anyone would miss it.
7. **Navigation is printed on the page.** It is set in the magazine's own type and it never covers the content. It must still be big enough to notice: a control that looks like a caption does not exist.
8. **Reading must be effortless.** The reader never clicks repeatedly to finish one text, and never reads a wall of narrow columns.
9. **The work deserves the loudest pages.** Projects are not an appendix.
10. **Phones get their own composition.** Not the desktop page, shrunk.

## 4. Rules that must be respected

The full law is the [magazine philosophy](superpowers/specs/2026-12-03-magazine-philosophy.md). The [navigation plan](superpowers/plans/2026-12-03-magazine-navigation-build-plan.md) covers turning and Contents in detail. The short version:

**Safety, not negotiable.** No flashes, strobing or flicker. Motion is one slow move of about a second. Jumps of more than one page are instant cuts. Visitors who ask for reduced motion get cuts everywhere.

**Colour.** Six flat inks and nothing else. No tints, gradients, shadows or transparency.

| Ink | Value | Typical use |
| --- | --- | --- |
| Red | `#e10600` | Cover, projects, titles on paper |
| Yellow | `#ffe14a` | Reviews, lists, titles on dark colours |
| Blue | `#1a3bff` | Openers, reviews, projects |
| Green | `#0c9a4a` | Openers, projects |
| Ink | `#16120c` | Rare, for a page that holds a picture |
| Paper | `#f3e2c4` | Pages you read for a while |

Cream (`#fff6e4`) is only for type on dark colours. Two neighbouring pages never share a colour, except paper pages continuing the same piece. The site refuses to start if they do.

**Type.** Apple faces first, with a bundled equivalent for everyone else.

| Role | Apple | Everywhere else |
| --- | --- | --- |
| Giant words, titles, numbers | Bodoni 72 | Bodoni Moda |
| Labels and small capitals | Avenir Next Condensed | Barlow Condensed |
| Reading text | Iowan Old Style | Source Serif 4 |
| Japanese | Hiragino Mincho | The device's own font |

**Never add:** a navbar, cards, pills, drawers, a search box, rounded boxes, embedded players, or vertical scrolling inside a page. The coloured tabs on the right edge are the only thing that stays on screen.

**Words.** Never invent copy, and never treat placeholder text as the owner's voice.

## 5. How the pages work

**Moving around.** Drag, swipe, use the arrow keys, or click the coloured page edge. The tabs jump to a section. The Contents tab opens the whole issue at once.

**The giant word.** One-page pieces carry a word at the foot: SATURN, RAN, ICE, MEME. It is sized to overrun the page and be cropped. A piece that cannot find its one word is not ready.

**The countdown** (2024 and 2026 albums). The list is a normal page. Choosing a record opens it over the whole window.

![A record that fits, a long one, its end, and the list](sketches/records.jpg)

- The layout is always the same: one flat colour, sleeve top right, giant number tucked behind it, huge title, the words.
- A review that fits shows `← 9`, `7 →` and `close`.
- A review that does not fit shows `← 2`, `slide →` and `close`. The next record only appears at the end of the slide.
- The buttons are printed on the sliding page, so the number can never cover them.
- The `close` button, the browser's Back button and Escape all return to the list.
- Notes of 260 characters or fewer are set large. A record with no sleeve gets a drawn one.

**The cover band.** "Work in progress" tells visitors the site is unfinished. Remove it when the placeholder content is gone (section 9).

**Phones.** Cover and opener words turn sideways, facts stack under the text, and the sleeve fills the top of a record.

![Phone pages](sketches/phone.jpg)

## 6. Decisions, and why

"Owner" means Charafeddine chose it. Do not reopen those without asking.

| Decision | Why | By |
| --- | --- | --- |
| A printed magazine, not a scenic "night field" | One world, held completely | Owner |
| Tabs on the edge, and a Contents tab that shows every page | The other ways in were unlabelled, hidden or felt like a web menu | Owner |
| Albums as a countdown, one full page per record | Minimal: one colour, the sleeve, the number, the words | Owner |
| No coloured strips beside a record | "Two big walls to the left and the right" broke the minimalism | Owner |
| No text split over several pages | The No. 1 review took six clicks to read | Owner |
| Slide sideways to read long reviews | One page per record, however long the text | Owner |
| Humongous titles on every record | They had shrunk to make room for text, and the page lost its force | Owner |
| A full-size `close` button | The first version was a tiny "All 40" that nobody could see | Owner |
| 2024 list rebuilt to match 2026 | It looked like it came from another site | Owner |
| Headline band for "Work in progress" | Impossible to miss, and set like the rest of the magazine | Owner |
| A cropped word at the foot of one-page pieces | Gives every page the scale of the cover | Claude, accepted |
| Type sized to fill each page | Ends both the empty pages and the cut-off ones | Claude, accepted |
| Each project on its own loud colour | The work should not be the quietest section | Claude, accepted |

## 7. The sketches

A new kind of page is sketched before it is built. These pictures record what was tried, so nobody tries it again by accident.

**The first direction.** Two worlds were tried and the printed one won.

![Two directions](sketches/sketches-direction.jpg)

**Navigation.** Six ideas for finding your place. The chosen one can be opened and used: download the repository and open [navigation-a7b.html](sketches/navigation-a7b.html).

![Navigation sketches](sketches/sketches-navigation.jpg)

**Albums.** From three directions to the fold-out.

![Album sketches](sketches/sketches-albums.jpg)

**The cover band.** Four options. D was built.

![Cover band sketches](sketches/sketches-cover-band.jpg)

The other interactive originals are in `.superpowers/sketches/` on the owner's Mac. That folder is not in Git, so back it up before changing computers.

## 8. What is real and what is not

The magazine has 19 page files. Contents is page 02 and has no file.

| Section | Pages | Status |
| --- | --- | --- |
| Cover | CHARAF | Real, with the "Work in progress" band |
| Journal | LONG, SLOW and their text | **Placeholder text** |
| Reviews | Saturn, Ran, top ten films, The Sea of Ice | **Placeholder text** |
| Year | Top 30 of 2024 | One-line notes, not finished reviews |
| Year | Top 40 of 2026 | **Real.** The only finished content |
| Year | Wind, a field recording | **Placeholder text** |
| Work | Meme Arena, Club Archive, atspoll, RAISE LLM Client | **Template pages** |
| Colophon | Imprint | Contains placeholder text, and says so publicly |

There is no page about the owner yet, and no way to contact them.

## 9. What should be done next

In this order:

1. **Say who this is.** A short piece about the owner, in their own words: one cropped word, then one page to read. Put contact details in the colophon, where magazines print theirs.
2. **Make the projects real.** Write what each one does and what was hard. The strongest one or two could earn a second page with a real screenshot, printed as a plate with a caption.
3. **Replace or remove the placeholder journal and reviews.** Fewer real pages beat more fake ones.
4. **Fix the colophon line** "Stand-in, written for the sketch. The projects are specimens." It tells visitors the work is fake.
5. **Remove the cover band** once 1 to 4 are done.

Smaller things:

- Try the whole site on real phones. It has only been tested in simulated phone sizes.
- *Diamond Jubilee* (2024, No. 27) has a drawn sleeve. The owner is fine with that.
- On desktop, SATURN and ATSPOLL fit the page whole instead of being cropped, and RAN and ICE leave space on the right.
- On phones, the band covers the middle of the name on the cover.
- The browser checks used for the redesign are not in the repository (section 10).
- The philosophy asks for 8 to 16 pages an issue, and this one has 19. Start a new issue instead of growing this one much further. The shelf of back issues it describes is not built.

## 10. Working on it

[CLAUDE.md](../CLAUDE.md) has the technical map. The essentials:

```bash
npm install
npm run dev
npm test
npm run build
```

- `npm run dev` serves the site at `/` and the editor, called the press desk, at `/admin`. The editor only works on your own computer.
- Pages live in `content/vol-iv/`, one file each, and the file order is the page order. Images go in `content/vol-iv/media/`.
- To edit words, use the press desk. To remove the cover band, clear the "Diagonal band" field on the cover.

**Publishing.** Every push to `main` runs the tests, builds the site and publishes it to Cloudflare. If a step fails, the current site stays up. Keep unfinished work on a branch. Commit and push only when the owner asks. If publishing stops working, first check that the Cloudflare token stored in GitHub has not expired.

**Before calling a visual change done,** look at it at these sizes: 1440×900, 1920×1080, 1280×680, 820×1180, 390×844 and 360×640. On every page:

- [ ] No text is cut off or overlapping, and none is smaller than 9px. Long titles in the album lists may end in "…".
- [ ] The page is filled, with no accidental emptiness.
- [ ] There is one giant thing.
- [ ] Only the six inks and cream are used, and neighbouring pages differ.
- [ ] Nothing covers the buttons, and every button is obvious.
- [ ] Reduced motion turns every movement into a cut.
- [ ] With the subject covered, it is still the same magazine.

`npm test` checks the content files, not the look. During the redesign, separate browser scripts checked the sizes above. They were never added to the repository, so for now this list is done by eye.

## 11. When documents disagree

1. What the owner says now.
2. This document, for intent, decisions and current status.
3. The [philosophy](superpowers/specs/2026-12-03-magazine-philosophy.md), for detailed design law.
4. The [navigation plan](superpowers/plans/2026-12-03-magazine-navigation-build-plan.md), for how turning and Contents behave.

The last two were written on 3 December, before the redesign, and only partly updated. Where they mention sample pages that no longer exist, or a foot word on the year page, trust this document.

Update this file whenever a decision is made or a placeholder becomes real. A bible that is out of date is worse than none.
