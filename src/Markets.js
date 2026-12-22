// src/Markets.js
// Reglas que cambian según el mercado. 'strict' imita algunas normas de diseño de
// tragaperras online de la UK Gambling Commission (2021): sin autoplay y al menos
// 2,5 s entre tiradas. Es una demostración, no una certificación de cumplimiento.
// Se elige con ?market=strict en la URL.

export const MARKETS = {
  standard: { id: 'standard', autoplay: true,  minSpinMs: 0 },
  strict:   { id: 'strict',   autoplay: false, minSpinMs: 2500 },
};

/** Mercado indicado en la URL; si no hay o no se conoce, el estándar. */
export function marketFromQuery(search) {
  const id = new URLSearchParams(search).get('market');
  return Object.hasOwn(MARKETS, id ?? '') ? MARKETS[id] : MARKETS.standard;
}

/** ¿Ha pasado el tiempo mínimo desde que empezó la tirada anterior? */
export function canStartSpin(market, nowMs, lastSpinStartMs) {
  return lastSpinStartMs === null || nowMs - lastSpinStartMs >= market.minSpinMs;
}
