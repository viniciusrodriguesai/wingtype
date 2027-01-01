# Wingtype test notes

## Geometry

The browser tests project the actual anchor centers with Three.js camera matrices. The 17 pairs below covered every sampled ink cell on both axes, with no duplicate 3D positions or unexpected cells. Rebuilding from a link gave the same ordered anchors. Margin counts are distinct extra cells, in front / side order. The requested height was 40.

| Pair | Height | Anchors | Margin cells |
| --- | ---: | ---: | ---: |
| CODE / ART | 40 | 2,749 | 0 / 0 |
| SÃO / LEO | 40 | 1,940 | 1 / 0 |
| JOÃO / MUNDO | 40 | 3,953 | 1 / 0 |
| MÚSICA / AI | 40 | 2,753 | 2 / 0 |
| CÉU / SOL | 40 | 1,856 | 2 / 0 |
| TÓQUIO / TOKYO | 40 | 2,970 | 1 / 0 |
| PÃO / AÇÚCAR | 40 | 2,033 | 1 / 1 |
| I / NETWORKING | 36 | 5,365 | 0 / 0 |
| WWWWWWWWWW / I | 24 | 4,147 | 0 / 0 |
| B8O / OI | 40 | 2,269 | 0 / 0 |
| READ / LEFT | 40 | 2,951 | 0 / 0 |
| JOÃO / PESSOA | 40 | 3,899 | 1 / 0 |
| VINÍCIUS / AI | 40 | 2,931 | 2 / 0 |
| IGUAL / IGUAL | 40 | 2,666 | 0 / 0 |
| A B / 12 34 | 40 | 2,344 | 0 / 0 |
| HELLO / WORLD | 40 | 3,576 | 0 / 0 |
| HUMAN / AI | 40 | 3,956 | 0 / 0 |

## Rendered coverage

The diagnostic pass uses the same vertex shader, camera, depth test and 1366 × 768 viewport. It thresholds the resolved foreground at 50% and compares it with the high-resolution ink alpha at projected pixel centers. IoU divides the intersection by the union. Recall divides the intersection by the ink area. Spill is the fraction of rendered foreground outside the reference. Seed 718, Space Grotesk, Balanced.

| View | Time (s) | IoU | Recall | Spill |
| --- | ---: | ---: | ---: | ---: |
| 0° | 0.32 | 0.9020 | 96.40% | 6.65% |
| 0° | 1.71 | 0.8988 | 96.02% | 6.64% |
| 0° | 3.60 | 0.8996 | 96.08% | 6.62% |
| 90° | 0.32 | 0.9084 | 96.86% | 6.40% |
| 90° | 1.71 | 0.9050 | 96.43% | 6.36% |
| 90° | 3.60 | 0.9062 | 96.56% | 6.35% |

Mean IoU was **0.9033**. The lowest was **0.8988** at 0° and 1.71 seconds. No foreground hit the frame boundary. The ivory butterfly, ID 2555 on row 37, remained visible at every whole degree from 0° to 90° at 3.60 seconds. The smallest visible footprint was 77 pixels on the laptop. On a narrow screen the same individual can be hard to distinguish. Use Follow one for a closer view.

The three shapes vary the upper and lower tips by opposing factors of ±8%. At medium zoom the differences are easiest to see along exposed rows of wings. The two wing scales are 1.18 at a boundary in either projection and 1.80 in the interior. The single-scale control uses 1.55.

| Pair | Neutral tips | Three shapes | Three shapes, single scale |
| --- | ---: | ---: | ---: |
| CODE / ART | 0.9030 | 0.9033 | 0.8784 |
| JOÃO / MUNDO | 0.8816 | 0.8815 | 0.8539 |
| I / NETWORKING | 0.8852 | 0.8844 | 0.8422 |

## Interaction

The frozen turn test drove the production player at simulated cadences of 15, 60 and 120 Hz. Every frame of the round trip retained the same IDs, positions, local transforms, attributes and time-dependent shader inputs. The camera returned to its initial matrices.

The production player ran under `/wingtype/` at 1366 × 768 and with a 390 × 844 emulated touch viewport. Checks included keyboard and pointer input, touch cancellation, reduced motion, interrupted turns, a frozen scatter, resizing, WebGL context recovery, editing, surprise links, invalid links and two PNG exports. The portrait checks used desktop Chrome emulation. No physical phone was measured.

## Frame timing

Chrome 159.0.8154.113 on Windows, Intel Iris Xe via ANGLE Direct3D 11, WebGL 2 with antialiasing enabled. Each run used a visible tab, DPR 1, a fixed 1366 × 768 drawing buffer and three draws per frame, including the background. The butterfly draws contain the ordinary instances and one ivory instance.

Each profile warmed up for two seconds before a ten-second sample. The sequence held each endpoint, turned both ways and scattered once with a full return. The order rotated by two profiles between passes. Frame intervals use animation timestamps. No readback, capture or automatic resolution change ran during measurement. The last two columns isolate the turns and scatter. All times are milliseconds.

| Pass | Pair | H | Count | FPS | Median | P95 | Max | >50 ms | Turn P95 | Scatter P95 |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | CODE / ART | 32 | 1756 | 118.03 | 8.3 | 8.5 | 24.9 | 0.00% | 8.5 | 8.6 |
| 1 | CODE / ART | 40 | 2749 | 117.54 | 8.3 | 8.5 | 16.8 | 0.00% | 8.7 | 8.5 |
| 1 | CODE / ART | 44 | 3281 | 113.84 | 8.3 | 16.5 | 16.9 | 0.00% | 8.5 | 16.6 |
| 1 | CODE / ART | 48 | 3892 | 116.04 | 8.3 | 8.6 | 16.9 | 0.00% | 8.6 | 8.6 |
| 1 | I / NETWORKING | 32 | 4316 | 118.14 | 8.3 | 8.5 | 17.1 | 0.00% | 9 | 8.5 |
| 2 | CODE / ART | 44 | 3281 | 116.14 | 8.3 | 8.6 | 17 | 0.00% | 8.6 | 8.6 |
| 2 | CODE / ART | 48 | 3892 | 112.34 | 8.3 | 16.6 | 25.1 | 0.00% | 8.6 | 16.4 |
| 2 | I / NETWORKING | 32 | 4316 | 117.54 | 8.3 | 8.5 | 16.9 | 0.00% | 16.6 | 8.5 |
| 2 | CODE / ART | 32 | 1756 | 116.94 | 8.3 | 8.5 | 25.2 | 0.00% | 8.5 | 8.6 |
| 2 | CODE / ART | 40 | 2749 | 115.34 | 8.3 | 8.6 | 17.3 | 0.00% | 16.7 | 8.5 |
| 3 | I / NETWORKING | 32 | 4316 | 117.34 | 8.3 | 8.5 | 16.9 | 0.00% | 16.6 | 8.5 |
| 3 | CODE / ART | 32 | 1756 | 116.84 | 8.3 | 8.5 | 24.9 | 0.00% | 8.6 | 8.5 |
| 3 | CODE / ART | 40 | 2749 | 114.84 | 8.3 | 8.6 | 25.4 | 0.00% | 8.5 | 8.6 |
| 3 | CODE / ART | 44 | 3281 | 115.34 | 8.3 | 8.6 | 16.9 | 0.00% | 8.6 | 16.4 |
| 3 | CODE / ART | 48 | 3892 | 113.44 | 8.3 | 16.5 | 25.1 | 0.00% | 8.7 | 8.7 |

All 15 runs exceeded 30 FPS with P95 below 33.5 ms. The longest measured interval was 25.4 ms. An earlier build tested on this machine had a 182.3 ms outlier in Light. It did not recur in this series. The cause was not isolated, so these results do not rule out occasional stalls. Balanced remains the default.

Recording and playback were tested separately. The recording test cancels one attempt, decodes the next WebM to the end and compares player state before and after.
