# SlotForge

[![CI](https://github.com/DiegoAlcazar94/SlotForge/actions/workflows/ci.yml/badge.svg)](https://github.com/DiegoAlcazar94/SlotForge/actions/workflows/ci.yml)

A browser-based 5-reel slot machine built with **PixiJS** and vanilla JavaScript —
designed to replicate the core mechanics and visual standards of real-world iGaming terminals.

**▶ [Play the demo in your browser](https://diegoalcazar94.github.io/SlotForge/)** — no install needed. Add `?debug` to force outcomes.

![Gameplay: a spin with three Bonus symbols opens the 3-reel Bonus Game, where the multiplier grows](docs/screenshots/gameplay.gif)

![Base game: 5×3 reels with a winning payline highlighted](docs/screenshots/base-game.jpg)

| Super Win | Free Spins |
|---|---|
| ![Super Win celebration screen](docs/screenshots/big-win.jpg) | ![Free spins with the 2× multiplier banner](docs/screenshots/free-spins.jpg) |

![Bonus Game: 3 reels with a growing multiplier](docs/screenshots/bonus-game.jpg)

<img src="docs/screenshots/portrait.jpg" alt="Portrait layout on a phone: characters on top, reels in the middle, large controls below" width="300">

> **Free demo, play money only.** Credits have no cash value: they cannot be bought,
> won or cashed out. Made as a portfolio piece, for adults aged 18 or over.

---

## Overview

SlotForge was built as a technical portfolio piece to demonstrate knowledge of
iGaming development fundamentals: reel strips, a server-style spin engine, payline evaluation,
a tuned paytable (~96% RTP), bonus features, win celebrations and synthetic audio —
all running inside a single HTML5 canvas, with no build step.

---

## Features

**Gameplay**
- 5 reels × 3 rows, 9 paylines, fixed reel strips and a crypto-based RNG
- Every outcome is decided by a spin engine before the reels move; the reels only show it
- Wild (substitutes on lines), Scatter (pays anywhere) and Bonus symbols
- Bonus Game: 3+ Bonus symbols open a separate 3-reel game with 8 spins and a growing multiplier
- Free Spins: 3+ Scatter symbols award 10 free spins with a 2× multiplier
- Big / Mega / Super Win celebration screens with coin counter (click to skip)
- Autoplay (10 / 25 / 50 / 100 spins), resumes after the bonus, stops when balance runs out
- Fixed bet ladder (1 – 500) with balance checks
- Paytable tuned to 96.13% RTP, worked out exactly from the reel strips ([PAR sheet](docs/PAR.md))
  and checked with a Monte Carlo simulator

**Responsible gaming**
- Session bar always on screen: time played and net result (won minus staked)
- Settings window opened from the bar, with the session summary and END SESSION
- Time reminder every 15 / 30 / 60 minutes that pauses play and autoplay
- Session loss limit: no paid spin can take losses past it, and it can only be lowered mid-session
- Autoplay stops on a win of 10× / 25× / 50× the bet, if chosen
- Strict mode (`?market=strict`), modelled on UK slot design rules: no autoplay
  and at least 2.5 s between spins
- Settings remembered between visits

**Game history**
- The last 50 rounds, kept between visits: time, bet, win, balance and features triggered
- Each round replayed spin by spin (paid spin, every Bonus Game spin, every free spin)
  with its symbols, reel stops and winning lines
- Every round is recalculated from its reel stops with the game's own engine and marked
  as verified, or in red with the reason if anything does not match

**Presentation**
- Custom dinosaur-themed sprite artwork, animated characters on wins
- Payline highlights, pulsing symbols and particle effects
- Synthetic music and sound effects via the Web Audio API (no audio files),
  with MUSIC / SOUND toggles remembered between visits
- Loading and start screens, with music / sound choice before playing
- Free-demo and 18+ notice on the start screen, in-game and in the info window
- In-game info window: rules, special symbols, paytable at the current bet, paylines
- Landscape and portrait layouts, switched live when the device rotates,
  with larger touch targets in portrait

**Developer tools**
- Debug mode to force spin outcomes (`?debug`, see below)
- RTP simulator that runs the real game modules in Node
- PAR sheet generator with the exact RTP, hit frequencies and feature odds
- Unit tests for wins, bonus rules and paytable, and a CI check that keeps the RTP at 95.5–96.5%
- Browser tests (Playwright) that play the real game in landscape and portrait on every push

---

## Tech Stack

![PixiJS](https://img.shields.io/badge/PixiJS-7.3-red?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-yellow?style=for-the-badge&logo=javascript)
![HTML5](https://img.shields.io/badge/HTML5-Canvas-orange?style=for-the-badge&logo=html5)
![Web Audio](https://img.shields.io/badge/Web_Audio-API-blueviolet?style=for-the-badge)

---

## Project Structure
```
SlotForge/
├── index.html               # Entry point (loads PixiJS from CDN)
├── src/
│   ├── main.js              # App init, UI panel, spin flow, debug mode
│   ├── SpinEngine.js        # Decides each spin: reel stops, symbols and wins (no graphics)
│   ├── ReelStrips.js        # Symbol sequence of every reel (generated)
│   ├── Rng.js               # Random numbers: crypto.getRandomValues, seedable for tests
│   ├── Reel.js              # Scrolls a reel strip and stops where the engine says
│   ├── SymbolMap.js         # Symbols, weights and paytable
│   ├── WinChecker.js        # Payline, Scatter and Bonus evaluation
│   ├── WinAnimator.js       # Payline highlights, pulses, particles
│   ├── BigWinScreen.js      # Big / Mega / Super Win screens
│   ├── FreeSpinsManager.js  # Free spins intro, HUD and summary
│   ├── BonusGameRules.js    # 3-reel bonus game: symbols, paylines, multiplier
│   ├── BonusGame.js         # 3-reel bonus game screen
│   ├── Session.js           # Session totals: time, staked, won, net
│   ├── SessionBar.js        # Time and net bar at the top of the screen
│   ├── ResponsibleGaming.js # Time reminder, loss limit and autoplay stop rules
│   ├── ResponsibleGamingScreen.js # Settings, reminder, limit and session-end windows
│   ├── Markets.js           # Standard / strict rules (autoplay, time between spins)
│   ├── GameHistory.js       # Last rounds, replay and verification from the reel stops
│   ├── HistoryScreen.js     # Game history window: round list and spin-by-spin detail
│   ├── Dialog.js            # Base of the modal windows
│   ├── SoundManager.js      # Synthetic SFX and background music (Web Audio)
│   ├── Credits.js           # Rounding and formatting of credit amounts
│   ├── LoadingScreen.js     # Loading screen
│   ├── StartScreen.js       # "Play now" screen
│   ├── InfoScreen.js        # Info window (rules, paytable, paylines, responsible gaming)
│   ├── ScaleManager.js      # Responsive scaling, landscape / portrait choice
│   └── Assets/Symbols/      # Sprites: symbols, buttons, frame, win banners
├── tools/
│   ├── rtp-sim.mjs          # Monte Carlo RTP simulator (Node), using the spin engine
│   ├── par.mjs              # Exact RTP from the reel strips, no randomness
│   ├── par-sheet.mjs        # Writes docs/PAR.md
│   ├── make-strips.mjs      # Generates ReelStrips.js from the symbol weights
│   └── serve.mjs            # Static server for local play and the browser tests
├── tests/                   # Unit tests (node --test)
├── e2e/                     # Browser tests (Playwright)
├── playwright.config.mjs    # Landscape and portrait, served by tools/serve.mjs
├── .github/workflows/       # CI: unit tests, RTP check, browser tests
├── package.json             # npm scripts; Playwright is the only dev dependency
├── docs/PAR.md              # PAR sheet (generated)
└── docs/screenshots/        # README images
```

---

## How to Run

No build step, and nothing to install to play.

1. Clone the repository
2. Serve it locally:
```bash
npm start                    # Node, no dependencies (tools/serve.mjs)
# or any static server, e.g. python3 -m http.server 8000
```

3. Open `http://localhost:8000` in your browser

Add `?market=strict` to the address (for example `http://localhost:8000/?market=strict`)
to play in strict mode.

Or play the hosted version on [GitHub Pages](https://diegoalcazar94.github.io/SlotForge/).

### Debug mode

Open `http://localhost:8000/?debug` and press a key to force the result of the next spin:

| Key | Forced outcome        |
|-----|-----------------------|
| `B` | Super Win + Bonus     |
| `N` | Bonus Game (3 reels)  |
| `F` | Free spins            |
| `M` | Bonus Game + free spins |
| `W` | Super Win             |
| `L` | No win                |

`window.slotDebug` also exposes `force(matrix)`, `forceBonusGame(matrices)`, `scenario(key)`, `skipMinutes(n)`, `lastResult()`, `history()`, `verifyHistory()` and `state()`
for automated testing. Without `?debug` none of this is active.

### Tests

Node 20 or newer. Unit tests and RTP checks need nothing installed:
```bash
npm test             # unit tests: wins, Bonus Game, paytable, reel strips, spin engine, responsible gaming, history
npm run rtp:check    # 10M spins with a fixed seed, fails outside 95.5% – 96.5%
npm run par          # rewrites docs/PAR.md; a test fails if it is out of date
```

Browser tests play the real game in Chromium, in landscape (1392×768) and portrait (416×900),
through the same canvas taps as a player and with `?debug` to force outcomes:
```bash
npm install                          # Playwright, the only (dev) dependency
npx playwright install chromium      # once
npm run test:e2e                     # starts the game server by itself
```
They cover a normal spin, the Bonus Game, free spins and Big Win, autoplay, the responsible
gaming tools, strict mode, the game history and the layout (every control and window inside
the screen, nothing overlapping, also after rotating). While the game plays they keep checking
that the stopped reels show exactly what the engine decided, and any console error fails the test.

GitHub Actions runs the unit tests, the RTP check and the browser tests on every push to `main`
and every pull request; the browser test report, with screenshots, is kept as an artifact.

---

## Game Mechanics

**Bet** — the bet is the total stake per spin (1, 2, 5, 10, 20, 50, 100, 200 or 500),
split evenly across the 9 paylines.
Line wins pay `payout × (bet / 9)`, left to right, 3+ in a row. Wild substitutes for
every symbol except Scatter and Bonus.

**How a spin is decided** — when SPIN is pressed, `SpinEngine.js` picks a random stop
on each reel strip, reads the 3 visible symbols of every reel and works out all the
wins. Only then do the reels start moving: each one scrolls through its own strip and
lands on the chosen stop. The outcome never depends on the animation, so the same
engine runs in the browser, in the RTP simulator and in the tests, and could move to
a server unchanged. Random numbers come from `crypto.getRandomValues`, without
modulo bias.

**Reel strips** — each reel has a fixed, looping sequence of symbols, like a physical
machine. A symbol appears on a strip as many times as its weight, and never twice
within 3 positions, so a reel never shows the same symbol twice. Strips are generated
from the weights with `node tools/make-strips.mjs`.

**Game history** — a round is a paid spin plus everything it triggers. For each one the
game keeps the reel stops, the visible symbols and the win of every spin, the bet and
the balance before and after (the last 50 rounds, in `localStorage`). Because the reels
only show what the engine decided, the stops are enough to rebuild a round:
`GameHistory.js` recalculates it with the same engine and checks the symbols, every
win, the Bonus Game multiplier, the number of feature spins and the final balance.
Real-money games must offer this kind of recall of the last rounds played.

**Symbols and weights** — the weight is how many times a symbol appears on each
strip. Lower weight = rarer = higher payout.

| Symbol        | Weight | x3  | x4   | x5   |
|---------------|--------|-----|------|------|
| Wild          | 3      | 100 | 500  | 5000 |
| T-Rex         | 3      | 75  | 200  | 1200 |
| Triceratops   | 4      | 44  | 120  | 700  |
| Dilophosaurus / Plesiosaur | 5 | 25 | 75 | 300 |
| A / K         | 6      | 13  | 30   | 150  |
| Q / J / 10    | 8      | 12  | 18   | 75   |

**Scatter** (1 per strip, 2 on reel 3) — 3/4/5 anywhere pay 2× / 10× / 50× the total bet
and trigger 10 free spins with a 2× multiplier (about once every 535 spins).

**Bonus** (2 per strip, 3 on reels 2 and 4) — 3+ anywhere open the Bonus Game (about once every 70 spins):
8 free spins on a separate 3×3 machine with its own strips and 5 paylines (3 horizontal, 2 diagonal).
Every Bonus symbol that lands adds 1 to the multiplier until the end of the game.
Lines pay `payout × (bet / 5) × multiplier`: Wild 50, T-Rex 12, Triceratops 6,
Dilophosaurus / Plesiosaur 3. The average prize is ~12× the bet.

If both trigger on the same spin, the Bonus Game is played first. The bet is locked
during both features. Autoplay, if it was on, keeps its remaining spins and resumes
afterwards.

**Win tiers** — a spin paying at least 11× / 25× / 50× the bet shows the
Big / Mega / Super Win screen (one of them about every 120 base-game spins).

**Paylines** — 9 predefined paths across the 5×3 grid,
including horizontal, diagonal, and V-shaped patterns.

**Hit rate** — ~23% of base-game spins win, and every win pays more than the bet
(the smallest is 1.33×).

**RTP** — 96.13% exactly: line wins 75.86% + Scatter 0.42% + free spins 2.85% +
Bonus Game 17.00%. It is worked out from the reel strips without simulation: every
stop is equally likely and the reels are independent, so it is enough to go through
the 12⁵ symbol combinations of one line, combine the Scatter and Bonus counts of each
reel, and play every stop of the Bonus Game reels. The [PAR sheet](docs/PAR.md) has the
full breakdown. A test checks the exact figures against a full run over every stop of
small strips, and the Monte Carlo simulator agrees (96.16% over 10M spins).
After changing the paytable or the strips:
```bash
npm run par                    # exact figures, rewrites docs/PAR.md
node tools/rtp-sim.mjs 5000000 # hit rate, Big Win frequency
```

---

## Roadmap

- [x] Replace text symbols with custom sprite artwork
- [x] Add bonus round trigger (free spins)
- [x] Implement autoplay mode
- [x] Coin counter animation on big wins
- [x] Background music with mute toggles
- [x] Frame-rate independent reel and win animations (120 Hz displays)
- [x] Real asset-loading progress on the loading screen
- [x] Smooth reel stop (ease-out instead of snapping)
- [x] Mobile portrait layout
- [x] 3-reel Bonus Game
- [x] Unit tests and CI with an RTP check
- [x] Responsible gaming tools and a strict mode
- [x] PAR sheet with the exact RTP
- [x] Game history with replay and verification of every round
- [x] Browser tests in CI, landscape and portrait

---

## License

The source code is released under the [MIT License](LICENSE).
The artwork in `src/Assets/` and the screenshots in `docs/screenshots/` are not covered
by it: all rights reserved.

---

## Author

**Diego Alcázar** — Junior Developer · Valencia, Spain  
[GitHub](https://github.com/DiegoAlcazar94) · [LinkedIn](https://www.linkedin.com/in/diego-alc%C3%A1zar/)

