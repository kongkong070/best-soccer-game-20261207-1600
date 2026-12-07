# Lantern League — Ember FC vs Tidewater

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kongkong070/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kongkong070/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete six-a-side soccer game that plays offline in a desktop browser,
drawn entirely in code on one canvas: a floodlit pitch with full markings,
two goals with nets and posts, two named teams in readable kits, a ball that
rises and casts a shadow, a scoreboard, a match clock, and a crowd under
paper lanterns that reacts when the ball crosses the line.

You are Ember FC (orange), attacking right. Tidewater (teal) press, pass and
shoot back. Shape the move rather than chasing the ball: teammates offer
angles, the nearest two opponents close you down, stamina fades if you sprint
everywhere, and a charged shot rises over the keeper — or off the post.

## Controls

- **WASD / arrow keys** — move the highlighted player
- **Mouse** — aim passes and shots (dashed line shows the target)
- **Click / J** — pass to the teammate best aligned with your aim
- **Hold Space / K, release** — charge and strike a rising shot
- **Shift** — sprint (drains stamina, shown top-right)
- **E / right-click** — press and tackle when defending
- **Q** — switch player · **P** — pause · **R** — restart · **M** — menu
- Menu: **1/2/3** difficulty (Friendly / League / Cup Final), **L** match
  length (60–180 seconds, shown as a 90-minute clock), **Enter** kick off

Throw-ins, corners and goal kicks restart play at the spot; goalkeepers rush
loose balls, parry rockets and distribute quickly. Full time brings a stats
panel: possession, shots, passes and tackles won. All sound — whistle, boot,
post, crowd swell and goal jingle — is synthesised live with WebAudio.

## Play it

Serve the `game/` folder with any static server and open it in Chrome:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

No build step, no network requests, no external assets.

## Layout

- `game/index.html` + `game/style.css` — the page shell
- `game/src/main.js` — input, fixed-step loop, menu choices
- `game/src/engine.js` — ball physics, possession, passing, shooting,
  pressing, stamina, goalkeepers, clock, restarts
- `game/src/teams.js` — squads, kits, formations, shape sliding
- `game/src/pitch.js` — stadium, crowd, lanterns, markings, goals
- `game/src/render.js` — players, ball, scoreboard, commentary, overlays
- `game/src/audio.js` — synthesised whistle, kicks, post and crowd
- `main.ts` — hands `game/` and `screenshots/` to `/output` with a dossier
- `vendor/makefun-game.ts` — the kit library, unchanged
- `screenshots/` — four real renders of the game (attack, menu, goal, full time)

Screenshot scenes are real match states: open `game/?scene=attack`,
`?scene=goal`, `?scene=fulltime` or `?scene=menu` to hold one still.

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.
