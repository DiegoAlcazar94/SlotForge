// tools/rtp-sim.mjs — Simulación Monte Carlo del RTP usando los módulos reales del juego.
// Uso: node tools/rtp-sim.mjs [tiradas]   (por defecto 2.000.000)
// Incluye juego base, Scatter y free spins (10 tiradas ×2, sin retrigger).
import { buildWeightedPool, getRandomSymbol } from '../src/SymbolMap.js';
import { WinChecker } from '../src/WinChecker.js';
import { WIN_TIERS } from '../src/BigWinScreen.js';

const N = Number(process.argv[2]) || 2_000_000;
const BET = 9, FREE_SPINS = 10, FS_MULT = 2;
const pool = buildWeightedPool(), wc = new WinChecker();

const spin = () => Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => getRandomSymbol(pool)));
const pay  = (mx, mult) =>
  (wc.check(mx, BET).reduce((a, w) => a + w.payout, 0) + (wc.checkScatter(mx, BET)?.payout ?? 0)) * mult;

let base = 0, fs = 0, hits = 0, bonuses = 0;
const tierHits = WIN_TIERS.map(() => 0); // tiradas base que llegan a cada umbral
for (let i = 0; i < N; i++) {
  const mx = spin();
  const win = pay(mx, 1);
  base += win;
  if (win > 0) hits++;
  WIN_TIERS.forEach((t, j) => { if (win >= t.threshold * BET) tierHits[j]++; });
  if (wc.checkBonus(mx)) {
    bonuses++;
    for (let f = 0; f < FREE_SPINS; f++) fs += pay(spin(), FS_MULT);
  }
}

const staked = N * BET, pct = x => (100 * x / staked).toFixed(2) + '%';
console.log(`Tiradas:        ${N.toLocaleString()}`);
console.log(`RTP total:      ${pct(base + fs)}  (base ${pct(base)} + free spins ${pct(fs)})`);
console.log(`Hit rate:       ${(100 * hits / N).toFixed(1)}%`);
console.log(`Bonus:          1 de cada ${Math.round(N / bonuses)} tiradas`);
WIN_TIERS.forEach((t, j) =>
  console.log(`${`${t.label} (≥${t.threshold}×):`.padEnd(20)} 1 de cada ${Math.round(N / tierHits[j])} tiradas`));
