import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { GameHistory, verifyRound, roundSpins } from '../src/GameHistory.js';
import { spinBaseGame, spinBonusGame, evaluateBaseGame, FREE_SPINS_MULTIPLIER } from '../src/SpinEngine.js';
import { setRandomSource, seededRandom } from '../src/Rng.js';
import { roundCredits } from '../src/Credits.js';
import { grid } from './helpers.mjs';

afterEach(() => setRandomSource(null));
const BET = 10;

/** Juega una ronda completa con el motor, como el juego, y la guarda. */
function playRound(history, balance, bet = BET) {
  const base = spinBaseGame(bet);
  history.startRound({ bet, balanceBefore: balance, result: base });
  balance = roundCredits(balance - bet + base.total);
  if (base.bonus) {
    let multiplier = 1;
    for (let i = 0; i < 8; i++) {
      const spin = spinBonusGame(multiplier, bet);
      history.addBonusSpin(spin);
      multiplier = spin.multiplier;
      balance = roundCredits(balance + spin.total);
    }
  }
  if (base.freeSpins) {
    for (let i = 0; i < 10; i++) {
      const spin = spinBaseGame(bet, { multiplier: FREE_SPINS_MULTIPLIER, inFreeSpins: true });
      history.addFreeSpin(spin);
      balance = roundCredits(balance + spin.total);
    }
  }
  return history.finishRound(balance);
}

/** Rondas jugadas con semilla, hasta tener al menos una con minijuego y otra con free spins. */
function sampleRounds() {
  setRandomSource(seededRandom(7));
  const history = new GameHistory([], 10_000);
  let balance = 1_000_000;
  while (!history.rounds.some(r => r.base.bonus) || !history.rounds.some(r => r.base.freeSpins)) {
    balance = playRound(history, balance).balanceAfter;
  }
  return history.rounds;
}
const ROUNDS = sampleRounds();
const copy = round => structuredClone(round);
const withBonus = () => copy(ROUNDS.find(r => r.base.bonus));
const withFree  = () => copy(ROUNDS.find(r => r.base.freeSpins));
const anyWin    = () => copy(ROUNDS.find(r => r.base.win > 0));

test('todas las rondas jugadas se verifican desde sus paradas', () => {
  for (const round of ROUNDS) assert.deepEqual(verifyRound(round), { ok: true, forced: false, problems: [] }, `ronda ${round.id}`);
});

test('una ronda con minijuego guarda sus 8 tiradas y el multiplicador de cada una', () => {
  const round = withBonus();
  assert.equal(round.bonusGame.length, 8);
  assert.ok(round.bonusGame.every((spin, i) => i === 0 || spin.multiplier >= round.bonusGame[i - 1].multiplier));
});

test('la ronda más reciente va primero y los números de ronda siguen en orden', () => {
  const history = new GameHistory([], 5);
  setRandomSource(seededRandom(1));
  let balance = 1000;
  for (let i = 0; i < 8; i++) balance = playRound(history, balance).balanceAfter;
  assert.deepEqual(history.rounds.map(r => r.id), [8, 7, 6, 5, 4]);
  assert.equal(history.rounds[0].balanceAfter, balance);
});

test('un premio cambiado no pasa la verificación', () => {
  const round = anyWin();
  round.base.win += 1;
  assert.equal(verifyRound(round).ok, false);
});

test('una parada cambiada no pasa la verificación: los símbolos ya no son los de la tira', () => {
  const round = anyWin();
  round.base.stops[0] += 1;
  assert.match(verifyRound(round).problems.join(), /symbols do not match/);
});

test('un saldo final cambiado no pasa la verificación', () => {
  const round = anyWin();
  round.balanceAfter += 5;
  assert.match(verifyRound(round).problems.join(), /Balance after/);
});

test('falta una free spin o cambia un multiplicador del minijuego: no pasa la verificación', () => {
  const free = withFree();
  free.freeSpins.pop();
  assert.equal(verifyRound(free).ok, false);
  const bonus = withBonus();
  bonus.bonusGame[3].multiplier += 1;
  assert.equal(verifyRound(bonus).ok, false);
});

test('una tirada forzada en modo debug se verifica con sus símbolos y queda marcada', () => {
  const history = new GameHistory();
  const result  = evaluateBaseGame(grid([['A','4','J'], ['Q','4','10'], ['K','4','J'], ['K','4','Q'], ['J','4','10']]), BET);
  history.startRound({ bet: BET, balanceBefore: 1000, result: { stops: null, ...result } });
  const round = history.finishRound(1000 - BET + result.total);
  assert.deepEqual(verifyRound(round), { ok: true, forced: true, problems: [] });
});

test('el historial se guarda en JSON y se recupera; una ronda sin terminar no se guarda', () => {
  const saved = JSON.parse(JSON.stringify([{ ...ROUNDS[0], balanceAfter: null }, ...ROUNDS.slice(1, 4)]));
  const history = new GameHistory(saved);
  assert.deepEqual(history.rounds.map(r => r.id), ROUNDS.slice(1, 4).map(r => r.id));
  for (const round of history.rounds) assert.equal(verifyRound(round).ok, true);
});

test('la repetición de una ronda da cada tirada en orden y con los mismos premios', () => {
  for (const round of [withBonus(), withFree()]) {
    const spins = roundSpins(round);
    assert.equal(spins.length, 1 + round.bonusGame.length + round.freeSpins.length);
    assert.deepEqual(spins.map(s => s.result.total), [round.base, ...round.bonusGame, ...round.freeSpins].map(s => s.win));
  }
  const bonus = roundSpins(withBonus()).filter(s => s.kind === 'bonus');
  assert.deepEqual(bonus.map(s => s.number), [1, 2, 3, 4, 5, 6, 7, 8]);
});
