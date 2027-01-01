# Wingtype

**One flock. Two words.**

[Open Wingtype](https://viniciusrodriguesai.github.io/wingtype/)

![The opening view of Wingtype, with folded paper butterflies spelling CODE](docs/wingtype.png)

Freeze the wings and turn the camera a quarter turn. Watch the ivory butterfly on the lower stroke of the E. Where does it land?

Wingtype is an interactive sculpture built with TypeScript, Three.js, WebGL 2 and Vite. The default flock has 2,749 butterflies. Every one keeps its place as you rotate the view.

## Try it

| Control | What it does |
| --- | --- |
| Turn the flock or Space | Rotate 90° or reverse a turn in progress |
| Drag, swipe or use the angle slider | Stop anywhere along the arc |
| Freeze wings | Hold the exact pose. Turn the camera to test both projections |
| Tap the flock | Send a ripple through nearby wings while they are moving |
| Menu → Scatter | Release the flock. Freeze midway to try Return to formation |
| Follow one | After the reveal, approach the ivory butterfly. Return or Escape restores the view and pause setting |
| Menu → How it works | After the turn, select a butterfly in the diagram or use the point slider |

Tab moves through controls and Enter activates a focused button. The camera slider supports arrow keys, Home and End. In compact windows, press Tab from Menu to bring the slider into view. The player announces the word at each endpoint and exposes the freeze state. With reduced motion enabled, wings start still and angle changes are immediate.

### Make a pair

Choose **Menu → Make yours**. Each word takes up to ten characters, including internal spaces. Try digits or Portuguese accents. Select **Apply** to update both words together. **Reset** returns to the pair you opened.

**Share** builds a link locally. Surprise links defer editing until the first turn. The URL fragment contains both words, even before the reveal. It is neither private nor encrypted. No account or server-side storage is involved.

Save the current view as a clean PNG. After the turn, you can also save a comparison PNG, play a silent loop or record a WebM in browsers with a compatible encoder. Exports stay on your device.

## How can one flock spell two words?

An orthographic camera looking straight ahead sees each butterfly at $(x, y)$. After a 90° turn, it sees the same butterfly at $(-z, y)$. Both views share the same height, so we can build the sculpture one horizontal row at a time.

Suppose one row of the first word needs ink at three horizontal positions and the second needs ink at two. Here is one way to make both rows using three butterflies.

| Butterfly | 3D position | Front view | Side view |
| --- | --- | --- | --- |
| A | $(-2, 1, 1)$ | $(-2, 1)$ | $(-1, 1)$ |
| B | $(0, 1, -1)$ | $(0, 1)$ | $(1, 1)$ |
| C | $(2, 1, 1)$ | $(2, 1)$ | $(-1, 1)$ |

From the side, A and C line up. From the front, all three are distinct.

For any row with $m$ and $n$ occupied cells, both positive, the minimum number of point anchors is $\max(m,n)$. Each anchor covers one cell per view. Pair each cell in the longer row with a cell in the shorter row, cycling through the shorter row until every cell has a partner.

## What makes this hard?

- **Accents.** If a tilde occupies a row that is blank in the other word, exact alignment is impossible at that height. Wingtype first tries a slightly different coverage threshold. If one row is still empty, every butterfly needed by the other view projects onto a single fleck five cells beyond the ink. Two blank rows need no butterflies.
- **Moving wings.** Point anchors have no width. Paper wings do. A wing can fill the gap inside an O even when its center projects to the right cell.
- **The halfway view.** Different pairings can produce identical words at both ends of the turn and very different shapes in between.

## Run locally

Use Node.js 24 and npm. A browser with WebGL 2 is required for the sculpture.

```sh
npm ci
npm run dev
```

Open the local URL ending in `/wingtype/`. For production, run `npm run build` followed by `npm run preview`. GitHub Pages deploys only `dist/` from the main branch after the geometry tests and build pass.

### Reproduce the checks

```sh
npx playwright install chromium
npm test
npm run build
npm run test:player
npm run test:freeze
npm run test:visual
npm run test:video
npm run benchmark
```

For a visible Chrome benchmark, set the environment variables `HEADED=1` and `BROWSER=chrome` before running the last command. Keep the test tab visible. The five profiles run three times each, taking a little over three minutes. See [measurements and test conditions](docs/results.md).

The two PNG glyph atlases in `src/` fix the raster outlines across browsers. They feed the mask sampler only. To regenerate them after a font change, use `node tests/atlas.mjs` and version the new outlines before sharing links. Space Grotesk 700 is the primary face. If it fails, both words use DM Sans 800 and the player warns that the appearance can change.

## Try a thought experiment

Which two words would you choose? [Suggest a pair or a placement algorithm](https://github.com/viniciusrodriguesai/wingtype/issues/new) and tell me what you expect to see halfway through the turn. I’m especially interested in short words paired with long ones and words with accents.

Created by [Vinicius Rodrigues](https://github.com/viniciusrodriguesai). Released under the [MIT License](LICENSE).

I built Wingtype with Codex and Three.js. Two independent Codex reviewers checked the visuals and the implementation, then rechecked the fixes before release.

[Three.js](public/Three-MIT.txt) uses the MIT License. [Space Grotesk](public/Space-Grotesk-OFL.txt) and [DM Sans](public/DM-Sans-OFL.txt) use the SIL Open Font License 1.1.
