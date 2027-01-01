# Wingtype

**One flock. Two words.**

Imagine a flock of paper butterflies spelling **CODE**. Freeze every wing and walk a quarter turn around the flock. The same butterflies now spell **ART**.

Wingtype is an experiment in 3D typography. The challenge is to make the illusion work even when the only thing moving is the camera.

**Status** · Design and geometry notes. The interactive scene is still to come.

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

- **Accents.** If a tilde occupies a row that is blank in the other word, exact alignment is impossible at that height. A small fleck outside the second word is one possible compromise.
- **Moving wings.** Point anchors have no width. Paper wings do. A wing can fill the gap inside an O even when its center projects to the right cell.
- **The halfway view.** Different pairings can produce identical words at both ends of the turn and very different shapes in between.

## Try a thought experiment

Which two words would you choose? [Suggest a pair or a placement algorithm](https://github.com/viniciusrodriguesai/wingtype/issues/new) and tell me what you expect to see halfway through the turn. I’m especially interested in short words paired with long ones and words with accents.

Created by [Vinicius Rodrigues](https://github.com/viniciusrodriguesai).
