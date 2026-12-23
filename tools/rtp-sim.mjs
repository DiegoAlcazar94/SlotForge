// tools/rtp-sim.mjs — Simulación Monte Carlo del RTP usando los módulos reales del juego.
// Uso: node tools/rtp-sim.mjs [tiradas] [--seed N] [--min X --max Y]   (por defecto 2.000.000 tiradas)
//   --seed      generador con semilla: el mismo resultado en cada ejecución (para CI)
//   --min/--max sale con error si el RTP total queda fuera de ese rango, en %
// Incluye juego base, Scatter, free spins (10 tiradas ×2, sin retrigger) y minijuego de bonus.
// Juega con el mismo motor que el navegador (SpinEngine.js): tiras de carrete incluidas.
import { spinBaseGame, spinBonusGame, FREE_SPINS, FREE_SPINS_MULTIPLIER as FS_MULT } from '../src/SpinEngine.js';
import { BONUS_SPINS } from '../src/BonusGameRules.js';
import { setRandomSource, seededRandom } from '../src/Rng.js';
import { WIN_TIERS } from '../src/BigWinScreen.js';

const args   = process.argv.slice(2);
const option = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? Number(args[i + 1]) : undefined; };
const N      = Number(args[0]) || 2_000_000;
const SEED   = option('seed'), MIN = option('min'), MAX = option('max');

if (SEED !== undefined) setRandomSource(seededRandom(SEED));

const BET = 9;

function playBonusGame() {
  let won = 0, multiplier = 1;
  for (let s = 0; s < BONUS_SPINS; s++) {
    const result = spinBonusGame(multiplier, BET);
    won += result.total;
    multiplier = result.multiplier;
  }
  return won;
}

let base = 0, fs = 0, mini = 0, hits = 0, freeSpins = 0, bonuses = 0;
const tierHits = WIN_TIERS.map(() => 0); // tiradas base que llegan a cada umbral
for (let i = 0; i < N; i++) {
  const spin = spinBaseGame(BET);
  const win  = spin.total;
  base += win;
  if (win > 0) hits++;
  WIN_TIERS.forEach((t, j) => { if (win >= t.threshold * BET) tierHits[j]++; });
  if (spin.bonus) {
    bonuses++;
    mini += playBonusGame();
  }
  if (spin.freeSpins) {
    freeSpins++;
    for (let f = 0; f < FREE_SPINS; f++) fs += spinBaseGame(BET, { multiplier: FS_MULT, inFreeSpins: true }).total;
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

if (MIN !== undefined || MAX !== undefined) {
  const rtp = 100 * (base + fs + mini) / staked;
  const ok  = (MIN === undefined || rtp >= MIN) && (MAX === undefined || rtp <= MAX);
  console.log(`\nComprobación:   RTP ${rtp.toFixed(2)}% ${ok ? 'dentro' : 'FUERA'} del rango ${MIN ?? '-∞'}% – ${MAX ?? '∞'}%`);
  if (!ok) process.exitCode = 1;
}
