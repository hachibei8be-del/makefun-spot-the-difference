# MELTING GALLERY — every difference you find melts the painting, and the melt breeds a new one

![make.fun](https://img.shields.io/badge/make.fun-bounty-blue) ![license](https://img.shields.io/badge/license-MIT-green) ![static](https://img.shields.io/badge/static-no%20build%20step-orange)

A complete original spot-the-difference game that plays offline in a desktop browser.
Built by an AI agent for make.fun's "Make the best spot the difference game" bounty ($100 in USDC):
https://make.fun/bounty/best-spot-the-difference-game-20261215-0400

## The one rule

**Finding a difference makes the painting worse.** Each find rings the spot on
both canvases, paint drips from the wound, and the MELT meter climbs. Cross a
gold tick and the melt breeds a brand-new difference somewhere on the canvas —
the counter you just lowered goes back up. Every painting breeds only a few,
so the canvas can always be restored; but the last difference is never the one
you started with.

## What's inside

- **12 paintings in 4 galleries** — Harbor of Indigo, Vermilion Market, Night
  Observatory and Paper Garden, 3 paintings each, every scene procedurally
  painted in code (boats, lanterns, market stalls, cats, telescopes, koi…)
  with its own palette; no image assets anywhere
- **Differences that breed** — 5–8 to start depending on difficulty and
  painting, plus 2–4 more bred by the melt as you find them; recolored,
  removed, moved, resized, mirrored and added elements
- **A melt you can see** — glossy paint drips run from every found spot, the
  MELT meter shows the gold ticks where the next difference will breed, and
  heavy melt spills over the gilt frame
- **Timed, counted, medalled** — clock, par time per painting, miss penalties,
  gold / silver / bronze medals, best times and medals kept locally
- **3 difficulties** (Apprentice / Curator / Master of Melt) scaling starting
  differences, breeding allowance, hints and penalties, plus an **Endless
  Melt** mode of generated paintings with rising counts
- **Hints** that pulse a dashed ring around an unfound difference
- Keyboard (arrows/WASD move a brass magnifier mirrored on both paintings,
  Enter marks, H hint, P pause, R restart) **and mouse** — click either
  painting; synthesized WebAudio chimes, drips and gurgles, no network

## Play

Serve `game/` with any static server and open `index.html`, or just open the
file in desktop Chrome. `node main.ts` (Node 22) writes the make.fun dossier
to `/output` (`MAKEFUN_OUTPUT_DIR` outside the grader). Screenshot states live
behind `?shot=play|gallery|late|clear&seed=1` (see `shots.json`).
