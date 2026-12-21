// src/Rng.js
// Generador aleatorio de las tiradas. Usa crypto.getRandomValues (navegador y
// Node 20+), más impredecible que Math.random, y descarta los valores que darían
// ventaja a unos resultados sobre otros (sesgo de módulo).
// El simulador y los tests pueden cambiarlo por uno con semilla para repetir resultados.

const RANGE = 2 ** 32;
const buffer = new Uint32Array(1);
let source = null;   // función que devuelve [0, 1); null = crypto

/** Entero aleatorio uniforme entre 0 y max - 1. */
export function randomInt(max) {
  if (!Number.isInteger(max) || max <= 0 || max > RANGE) throw new RangeError(`randomInt: máximo no válido (${max})`);
  if (source) return Math.floor(source() * max);
  const limit = RANGE - (RANGE % max);   // los valores desde aquí repartirían mal el resto
  do crypto.getRandomValues(buffer); while (buffer[0] >= limit);
  return buffer[0] % max;
}

/** Cambia la fuente de azar: una función que devuelve [0, 1), o null para volver a crypto. */
export function setRandomSource(fn) {
  source = fn;
}

/** sfc32: generador con semilla, pequeño y de buena calidad (para simulador y tests). */
export function seededRandom(seed) {
  let a = 0x9E3779B9, b = 0x243F6A88, c = 0xB7E15162, d = seed >>> 0;
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    const r = (t + d) | 0;
    c = (c + r) | 0;
    return (r >>> 0) / 4294967296;
  };
  for (let i = 0; i < 15; i++) next();   // descarta el arranque, poco aleatorio
  return next;
}
