// src/Credits.js
// Los premios de línea se pagan sobre la apuesta por línea (apuesta / 9),
// así que pueden tener decimales: se trabaja siempre redondeando a céntimos.

export function roundCredits(n) {
  return Math.round(n * 100) / 100;
}

export function formatCredits(n) {
  const r = roundCredits(n);
  return Number.isInteger(r) ? `${r}` : r.toFixed(2);
}
