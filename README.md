# SlotForge

A browser-based 5-reel slot machine built with **PixiJS** and vanilla JavaScript —
designed to replicate the core mechanics and visual standards of real-world iGaming terminals.

![Base game: 5×3 reels with a winning payline highlighted](docs/screenshots/base-game.jpg)

| Super Win | Free Spins |
|---|---|
| ![Super Win celebration screen](docs/screenshots/big-win.jpg) | ![Free spins with the 2× multiplier banner](docs/screenshots/free-spins.jpg) |

---

## Overview

SlotForge was built as a technical portfolio piece to demonstrate knowledge of
iGaming development fundamentals: reel mechanics, weighted RNG, payline evaluation,
win animations, and synthetic audio feedback — all running inside a single HTML5 canvas.

---

## Features

- 5 reels × 3 rows with smooth scroll animation
- Weighted RNG symbol pool simulating real paytable distribution
- 9 active paylines with dynamic win detection
- Payline highlight overlay with pulsing win animations
- Synthetic sound effects via Web Audio API (no external audio files)
- Balance and bet system with +/- controls
- Responsive scaling for any screen size or touch terminal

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
├── index.html          # Entry point
├── src/
│   ├── main.js         # App init, UI, game loop
│   ├── Reel.js         # Reel rendering and spin animation
│   ├── SymbolMap.js    # Symbol definitions and weighted RNG
│   ├── WinChecker.js   # Payline evaluation and paytable
│   ├── WinAnimator.js  # Win highlight and pulse animations
│   └── ScaleManager.js # Responsive scaling for touch screens
└── assets/
    └── symbols/        # (reserved for sprite upgrades)
```

---

## How to Run

No build tools or dependencies required.

1. Clone the repository
2. Serve locally with any static server:
```bash
# Option A — Python
python -m http.server 8000

# Option B — VS Code
Install the "Live Server" extension and click "Go Live"
```

3. Open `http://localhost:8000` in your browser

---

## Game Mechanics

**Bet** — the bet is the total stake per spin, split evenly across the 9 paylines.
Line wins pay `payout × (bet / 9)`, left to right, 3+ in a row. Wild substitutes for
every symbol except Scatter and Bonus.

**Symbols and weights** — each symbol has a probability weight that controls
how often it appears. Lower weight = rarer = higher payout.

| Symbol        | Weight | x3  | x4   | x5   |
|---------------|--------|-----|------|------|
| Wild          | 1      | 500 | 1500 | 5000 |
| Dino 4        | 3      | 170 | 400  | 1500 |
| Dino 1        | 4      | 115 | 300  | 1000 |
| Dino 2 / 3    | 5      | 70  | 200  | 600  |
| A / K         | 7      | 35  | 100  | 300  |
| Q / J / 10    | 8      | 24  | 50   | 150  |

**Scatter** (weight 2) — 3/4/5 anywhere pay 2× / 10× / 50× the total bet.

**Bonus** (weight 1) — 3+ anywhere trigger 10 free spins with a 2× multiplier.

**Paylines** — 9 predefined paths across the 5×3 grid,
including horizontal, diagonal, and V-shaped patterns.

**RTP** — ~96% (base game ~92.5% + free spins ~3.5%), measured over 20M simulated spins.
Re-run it after changing the paytable with:
```bash
node tools/rtp-sim.mjs 5000000
```

---

## Roadmap

- [ ] Replace text symbols with custom sprite artwork
- [ ] Add bonus round trigger (scatter symbols)
- [ ] Implement autoplay mode
- [ ] Add coin counter animation on win
- [ ] Mobile portrait layout optimization

---

## Author

**Diego Alcázar** — Junior Developer · Valencia, Spain  
[GitHub](https://github.com/DiegoAlcazar94) · [LinkedIn](https://www.linkedin.com/in/diego-alc%C3%A1zar/)

