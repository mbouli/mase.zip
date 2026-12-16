# mase.zip v0.2 — "Unzip" redesign

## Intent

mase.zip is a **playground first**: a personal photo archive for friends and people who find it, not a client portfolio. It should feel fun, whimsical, smooth and tactile, and be memorable even if it takes a second to figure out. Most visitors come from a **phone** (a social bio link), so touch is the main experience and desktop is a bonus. Photos stay **unlabeled**: no places, dates or captions.

The current site is one horizontal strip of 16 photos on white. Scrolling is choppy, there's no way to view a photo large, 7 photos never show, and some images are huge originals.

**Success:** opening the site feels like unzipping a file full of prints. Flicking through photos with a thumb feels physical and smooth on a phone, every photo can be seen large, and adding a photo means dropping a file in a folder.

## Experience

1. **Unzip intro.** A full-screen layer in logo purple (`#A05AF9`) with a zipper down the middle. The pull carries a "MASE.ZIP" tag and a "pull to unzip" hint.
   - The visitor can drag the pull down. The teeth separate as it passes, and the two halves peel left and right to show the pile.
   - If the visitor doesn't touch it for about 1.2 s, it unzips by itself.
   - Releasing the pull past about 35% of the screen height finishes the unzip. Releasing it earlier springs it back.
   - The intro shows on every full page load.
2. **The pile.** All photos sit in a centered stack of prints.
   - Each print has a thin, even white border, a layered soft shadow and a random tilt between −6° and +6° with a small offset.
   - Up to 4 prints are visible under the top one, each slightly lower and darker to give the stack depth.
   - The page starts in a random order.
3. **Flick.** The top print follows the drag and tilts based on how far it moves sideways.
   - On release it flies off if it has moved more than 120 px sideways or is moving faster than 600 px/s. It continues in the throw direction with spin, leaves the screen and counts as flicked.
   - Any other release springs it back to the pile.
4. **Background tint.** The page background is warm paper off-white (`#F3EFE8`) mixed with about 22% of the top photo's main color. It changes smoothly as the top print changes.
5. **Counter.** `07 / 23` shows the position of the top print out of the total: flicked count + 1, capped at the total. In the empty state it reads `23 / 23`.
6. **Empty zip.** Once every print is flicked, a playful message appears with a **zip it back up** button. The button brings the prints back from offscreen in a burst and reshuffles them.
7. **Controls** sit in a bottom row within thumb reach: undo, the counter, shuffle and contact sheet.
   - **Undo** brings the last flicked print back onto the top. It's disabled when there's nothing to undo.
   - **Shuffle** randomizes the order of the remaining prints and re-tosses the pile with new tilts.
   - **Contact sheet** toggles grid mode (item 8).
8. **Contact sheet (grid mode).**
   - Every print flies out of the pile and lands in a grid that scrolls vertically: 2 columns on phones, 3 on tablets and 5 on desktop. Prints straighten to 0° as they land.
   - Grid order is the current pile order with flicked prints at the end, so everything is always reachable.
   - Toggling back flies the visible prints back into the pile.
   - Photos already flicked from the pile still show in the grid.
9. **Viewer.** Tapping the top print (with no drag) or any grid tile opens that photo full-screen with a zoom from where it was.
   - The photo is shown uncropped on a dark backdrop tinted with its color.
   - Tapping, pressing `Esc` or dragging down more than about 120 px closes it and returns the photo to where it came from.
10. **Top bar.** The logo on the left. The "dev work" and "contact" links on the right keep their staggered-letter hover effect.
11. **Desktop.** Same layout with bigger prints and mouse throwing.
    - `←`/`→` flick the top print left or right.
    - `Z` (or `Cmd`/`Ctrl`+`Z`) undoes, `S` shuffles, `G` toggles the grid, and `Enter` opens the top print.
    - Keys are ignored while the viewer is open, except `Esc`.
12. **Footer line.** "© mason boulier // mase.zip v0.2" sits small inside the bottom area.

### Reduced motion

When `prefers-reduced-motion: reduce` is set:
- The zipper intro is skipped.
- Flicks slide out without spin.
- The grid toggle and viewer crossfade instead of morphing.
- Tilts stay, since they are static.

## Look and feel

- **Brand purple.** `#A05AF9` is used for the zipper layer, button press states and focus rings.
- **Text.** Ink is `#141414`, and secondary text is ink at 55%.
- **Fonts.** PP Neue Montreal Book for body text and Medium for UI and links, both already in `public/font`. UI labels are lowercase, and the counter uses tabular numbers.
- **Prints.**
  - White border of about 2.5% of the print width (at least 6 px).
  - Shadow: `0 1px 2px rgba(0,0,0,.12), 0 8px 24px rgba(0,0,0,.14)`.
  - Size: up to 82vw × 62vh on phones and up to 420 px wide on desktop, keeping each photo's aspect ratio.
- **Grain.** A fixed full-page SVG noise layer at about 6% opacity that ignores pointer events.
- **Controls.** Rounded pill buttons with a frosted, translucent white background, a blurred backdrop and the brand purple on press and focus.
- **Motion.** Framer Motion springs, never linear tweens. Flick spin is ±(15–35)°, depending on where on the print it was grabbed.
- **Dark mode.** The old `prefers-color-scheme: dark` styles are removed, because the photo-tinted background replaces them.

## Architecture

The site stays on Next.js 15 (App Router), React 19, Tailwind 4 and Vercel. **GSAP is removed**, so Framer Motion is the only animation library. Vercel Analytics and Speed Insights stay.

### Photo manifest

- Photos move to `public/photos/`. All 23 are included.
- `scripts/photos.mjs` (uses `sharp`, added to devDependencies) reads every `.jpg`, `.jpeg`, `.png`, `.webp` or `.avif` file in `public/photos/` and writes `src/data/photos.json`.
- The output is an array of `{ id, src, width, height, color, blur }`:
  - `id` is the filename without its extension.
  - `src` is `/photos/<file>`.
  - `width` and `height` come from the file after EXIF rotation is applied.
  - `color` is the dominant color as a hex string, from `sharp().stats().dominant`.
  - `blur` is a 16 px-wide WebP data URL used as a placeholder.
- Files are sorted by filename so the output is stable.
- The `package.json` scripts `photos`, `predev` and `prebuild` run the script. The JSON is committed so diffs show photo changes.
- If the folder is empty or missing, the script writes `[]` and warns instead of failing.

### Components (`src/components/`)

| Unit | Responsibility | Depends on |
|---|---|---|
| `app/page.tsx` (server) | Imports `photos.json` and renders `Navbar` and `Archive`, plus analytics | data |
| `Archive` (client) | Owns the state (below). Applies the background tint, keyboard shortcuts and the `LayoutGroup`. Renders `Unzip`, `Pile` or `ContactSheet`, `Controls`, `Viewer` and the empty state | everything below |
| `Unzip` | Intro overlay: drag pull, auto-unzip, teeth, halves peeling. Calls `onDone` when finished | — |
| `Pile` | Renders the top ≤5 unflicked prints, the top one draggable. Reports `onFlick(dir)` and `onOpen(id)` | `Print` |
| `Print` | One bordered photo (`next/image` with blur placeholder) with tilt and `layoutId` | — |
| `ContactSheet` | Scrollable grid of `Print`s. Reports `onOpen(id)` | `Print` |
| `Viewer` | Full-screen photo with drag-down or `Esc` to close and a shared `layoutId` zoom | — |
| `Controls` | Undo, counter, shuffle and grid buttons with `aria-label`s and disabled states | — |
| `Navbar` | Existing navbar, restyled for the tinted background | — |

`HeroSection`, `ProgressBar`, `Loader` and `util/images.tsx` are deleted.

### State (`Archive`, via `useReducer`)

```
{ order: string[]        // photo ids, current pile order
  flicked: string[]      // ids flicked, in order (stack, for undo)
  tilts: Record<id, {r, x, y}>
  mode: 'pile' | 'grid'
  open: string | null    // id shown in Viewer
  unzipped: boolean }
```

Actions:
- `FLICK`: moves the top id onto `flicked`.
- `UNDO`: pops `flicked`.
- `SHUFFLE`: reorders the remaining ids and makes new tilts.
- `REFILL`: clears `flicked`, shuffles everything and makes new tilts.
- `TOGGLE_GRID`, `OPEN`, `CLOSE` and `UNZIPPED` do what their names say.

The top print is the first id in `order` that isn't in `flicked`. The order and tilts are random, so they are generated after mount. The server renders the pile in manifest order with zero tilt, and the layout settles once the intro unzips. This avoids a hydration mismatch.

### Images

- `next/image` uses one `sizes` value for the pile and grid prints (`(max-width: 768px) 82vw, 420px`), so the same optimized file is reused through the morph.
- The viewer asks for `100vw`.
- The top 3 prints get `priority`.
- The originals in `public/photos/` are not modified.

## Error handling

- A failed image load leaves its blurred placeholder and photo-color background in place, not a broken icon.
- An empty manifest shows a "this zip is empty" message instead of the pile.
- An unknown id in `open` closes the viewer.

## Verification

The repo has no test suite, and none will be added (YAGNI for a playground). Checks:
- `npm run lint` and `npm run build` succeed.
- `npm run photos` produces 23 entries.
- In the browser pane, using the mobile preset (375×812) and desktop:
  - Auto-unzip and drag-unzip.
  - A flick off-screen, and a weak flick that springs back.
  - Undo.
  - Shuffle.
  - Flicking everything to reach the empty state, then refill.
  - Grid toggle both ways.
  - The viewer from the pile and from the grid, closed by tap, `Esc` and drag-down.
  - Keyboard shortcuts.
  - The background tint changing.
  - No console errors.
- Real-device thumb feel and `prefers-reduced-motion` behavior are checked by reading the code and are reported as not tested by hand.
