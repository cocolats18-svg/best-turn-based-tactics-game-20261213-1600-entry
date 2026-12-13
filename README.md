# Emberfall Tactics — The Ashen Vale

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/cocolats18-svg/best-turn-based-tactics-game-20261213-1600-entry/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/cocolats18-svg/best-turn-based-tactics-game-20261213-1600-entry/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game in the browser. Five heroes hold
the west bank of the River Sarn; Warlord Vex and six Ashen raiders hold the
east. Cross at the timber bridges, use the terrain, and break the host before
your party falls.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no dependencies, no network requests — `game/` is plain static
files (canvas + ES modules) that run offline in desktop Chrome.

## The battle

- **Grid & terrain** — a 12×9 hand-painted vale: meadow, pinewood (+2 DEF),
  high hills (+1 DEF, +1 ranged reach), old ruins (+3 DEF), an impassable
  river crossed only at two timber bridges, and a snow-capped crag. Terrain
  costs movement, so routes matter.
- **Five hero classes**, each with distinct move/range and an ability:
  Knight (Bulwark damage reduction), Archer (hill Longshot), Pyromancer
  (splash Emberburst), Cleric (heals allies), Scout (double-strike Flurry).
- **Seven enemies** with their own AI phase: Ash Brutes, Stingers, a Hexer, a
  Wraith, and Warlord Vex himself. They advance on your nearest heroes,
  prefer tiles that can strike, and use cover.
- **Turn order bar** lists every combatant fastest-first and dims them as
  they act; counterattacks, critical hits, damage numbers, health bars,
  battle log, score and a graded victory screen round it out.
- **Controls** — mouse (click to select / move / attack, dotted path preview)
  and full keyboard: arrows/WASD cursor, Enter confirm, Tab next hero,
  E end turn, Q wait, Esc/P pause, M mute, R restart.
- **Sound** is generated WebAudio (swords, bows, ember magic, healing chimes,
  phase horns, fanfares) — no audio files. Art is all hand-drawn canvas vector
  work; the RNG is seeded (`?seed=N`) so battles reproduce.
- Title, help, pause, victory and defeat screens included, plus a combat
  forecast readout while aiming and a dotted path preview while moving.

## Layout

- `game/index.html`, `game/src/{main,render,data,audio}.js` — the game.
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — tiny local static server for `game/`.
- `screenshots/` — 1-start (title), 2-play (mid-battle), 3-end (victory),
  staged deterministically with `?shot=start|play|end&seed=1` (see `shots.json`).

## License

MIT — see `LICENSE`.
