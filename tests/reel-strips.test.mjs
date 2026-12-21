import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_STRIPS, BONUS_STRIPS, BASE_STRIP_IDS, BONUS_STRIP_IDS } from '../src/ReelStrips.js';
import { SYMBOLS, weightOnReel } from '../src/SymbolMap.js';
import { BONUS_SYMBOLS, BONUS_REELS } from '../src/BonusGameRules.js';

const ROWS = 3;
const count = (strip, id) => strip.filter(s => s === id).length;

for (const [name, strips, symbols, reels] of [
  ['juego base', BASE_STRIP_IDS, SYMBOLS, 5],
  ['minijuego', BONUS_STRIP_IDS, BONUS_SYMBOLS, BONUS_REELS],
]) {
  test(`${name}: una tira por carrete`, () => {
    assert.equal(strips.length, reels);
  });

  test(`${name}: cada símbolo sale en cada tira tantas veces como su peso en ese carrete`, () => {
    strips.forEach((strip, reel) => {
      assert.equal(strip.length, symbols.reduce((sum, s) => sum + weightOnReel(s, reel), 0));
      for (const sym of symbols) assert.equal(count(strip, sym.id), weightOnReel(sym, reel), `${sym.id} en el carrete ${reel + 1}`);
    });
  });

  test(`${name}: ningún símbolo se repite en ${ROWS} posiciones seguidas, tampoco al dar la vuelta`, () => {
    for (const strip of strips) {
      for (let i = 0; i < strip.length; i++) {
        const window = Array.from({ length: ROWS }, (_, k) => strip[(i + k) % strip.length]);
        assert.equal(new Set(window).size, ROWS, `posición ${i}: ${window}`);
      }
    }
  });

  test(`${name}: los carretes no son todos iguales`, () => {
    assert.equal(new Set(strips.map(String)).size, strips.length);
  });
}

test('las tiras llevan los datos completos de cada símbolo', () => {
  assert.equal(BASE_STRIPS[0][0], SYMBOLS.find(s => s.id === BASE_STRIP_IDS[0][0]));
  assert.equal(BONUS_STRIPS[0][0], BONUS_SYMBOLS.find(s => s.id === BONUS_STRIP_IDS[0][0]));
  assert.ok(BONUS_STRIPS.flat().every(s => s.path));
});
