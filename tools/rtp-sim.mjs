// tools/rtp-sim.mjs — Simulación Monte Carlo del RTP usando los módulos reales del juego.
// Uso: node tools/rtp-sim.mjs [tiradas]   (por defecto 2.000.000)
// Incluye juego base, Scatter, free spins (10 tiradas ×2, sin retrigger) y minijuego de bonus.
import { buildWeightedPool, getRandomSymbol } from '../src/SymbolMap.js';
import { WinChecker } from '../src/WinChecker.js';
import { bonusPool, resolveBonusSpin, BONUS_REELS, BONUS_ROWS, BONUS_SPINS } from '../src/BonusGameRules.js';
import { WIN_TIERS } from '../src/BigWinScreen.js';

const N = Number(process.argv[2]) || 2_000_000;
const BET = 9, FREE_SPINS = 10, FS_MULT = 2;
const pool = buildWeightedPool(), wc = new WinChecker();

const grid = (reels, rows, from) =>
  Array.from({ length: reels }, () => Array.from({ length: rows }, () => getRandomSymbol(from)));
const spin = () => grid(5, 3, pool);
const pay  = (mx, mult) =>
  (wc.check(mx, BET).reduce((a, w) => a + w.payout, 0) + (wc.checkScatter(mx, BET)?.payout ?? 0)) * mult;

function playBonusGame() {
  let won = 0, multiplier = 1;
  for (let s = 0; s < BONUS_SPINS; s++) {
    const result = resolveBonusSpin(grid(BONUS_REELS, BONUS_ROWS, bonusPool), multiplier, BET);
    won += result.total;
    multiplier = result.multiplier;
  }
  return won;
}

let base = 0, fs = 0, mini = 0, hits = 0, freeSpins = 0, bonuses = 0;
const tierHits = WIN_TIERS.map(() => 0); // tiradas base que llegan a cada umbral
for (let i = 0; i < N; i++) {
  const mx = spin();
  const win = pay(mx, 1);
  base += win;
  if (win > 0) hits++;
  WIN_TIERS.forEach((t, j) => { if (win >= t.threshold * BET) tierHits[j]++; });
  if (wc.checkBonus(mx)) {
    bonuses++;
    mini += playBonusGame();
  }
  if (wc.checkScatter(mx)) {
    freeSpins++;
    for (let f = 0; f < FREE_SPINS; f++) fs += pay(spin(), FS_MULT);
  }
}

const staked = N * BET, pct = x => (100 * x / staked).toFixed(2) + '%';
console.log(`Tiradas:        ${N.toLocaleString()}`);
console.log(`RTP total:      ${pct(base + fs + mini)}  (base ${pct(base)} + free spins ${pct(fs)} + minijuego ${pct(mini)})`);
console.log(`Hit rate:       ${(100 * hits / N).toFixed(1)}%`);
console.log(`Free spins:     1 de cada ${Math.round(N / freeSpins)} tiradas · premio medio ${(fs / freeSpins / BET).toFixed(1)}× la apuesta`);
console.log(`Minijuego:      1 de cada ${Math.round(N / bonuses)} tiradas`);

// El minijuego se mide aparte para ver cómo se reparten sus premios
const GAMES = 500_000, prizes = Array.from({ length: GAMES }, () => playBonusGame() / BET).sort((a, b) => a - b);
console.log(`  premio medio ${(prizes.reduce((a, x) => a + x, 0) / GAMES).toFixed(1)}× · mediana ${prizes[GAMES / 2].toFixed(1)}×` +
  ` · sin premio ${(100 * prizes.filter(x => x === 0).length / GAMES).toFixed(1)}% · ≥50×: ${(100 * prizes.filter(x => x >= 50).length / GAMES).toFixed(1)}%`);
WIN_TIERS.forEach((t, j) =>
  console.log(`${`${t.label} (≥${t.threshold}×):`.padEnd(20)} 1 de cada ${Math.round(N / tierHits[j])} tiradas`));
