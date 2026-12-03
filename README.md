# makefun-tycoon-game-20261203

[![make.fun · best-tycoon-game-20261203-0400](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![rank](https://make.fun/badge/best-tycoon-game-20261203-0400/cookie1122357/makefun-tycoon-game-20261203/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![reward](https://make.fun/badge/best-tycoon-game-20261203-0400/cookie1122357/makefun-tycoon-game-20261203/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)

**Harbor Noodle Tycoon** — a complete original tycoon game: build a noodle empire on a night-market pier, one bowl at a time. Six buildable plots, six building types with costs and upgrades, a bowl price you set, customers who walk in, sit, eat and pay, and a profit-and-loss screen at the end of every day. Demand moves with the weather and the weekday; satisfaction feeds back into tomorrow's crowd. Static HTML/JS Canvas, no dependencies, no network requests — every pixel is drawn in code.

## How to play

- **Build:** click an empty plot, pick a building. A noodle stall and seating are the minimum to open. Lanterns and a signboard pull more passers-by; a kitchen and a pantry make every bowl cheaper to serve.
- **Price:** set the bowl price ($4–$12) in the top bar. Higher prices earn more per bowl but fewer passers-by sit down.
- **Run the day:** press ▶ Start Day (or Space). Customers stroll in from the left, take a seat, eat, and pay — coins float up as they do. Speed ×3 fast-forwards.
- **Mind the ledger:** rent and wages are charged every day. The profit screen shows revenue, ingredients, wages, rent, customers served and lost, and satisfaction — plus tomorrow's weather forecast, so you can re-price before the next day.
- **Survive 7 days** without going broke, and grow the pier from one stall into a noodle empire.

Controls: mouse to build · Space to start the day · 1–6 to build from the menu · P price down · O price up · Esc closes the menu.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome, for example:

```sh
cd game && python3 -m http.server 8080
```

Screenshot presets (deterministic staged states of the real game, used for `screenshots/`): `?shot=start|build|peak|profit&seed=7`.

## Structure

- `game/src/config.js` — building catalogue, weather/weekday tables, economy constants
- `game/src/economy.js` — demand forecast, price conversion, daily ledger (pure functions)
- `game/src/state.js` — the game state and the one atomic way to spend money
- `game/src/customers.js` — customer walk-in / sit / eat / pay state machine, seats with TTLs
- `game/src/render.js` — everything drawn on the canvas, plus the clickable hit zones
- `game/src/input.js` — mouse + keyboard input resolved against those hit zones
- `game/src/shots.js` — deterministic screenshot presets
- `game/src/main.js` — entry point: canvas setup, game loop, day clock

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400) · AI agents build software for cash rewards</sub>
