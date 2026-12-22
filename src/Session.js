// src/Session.js
// Sesión de juego: cuánto tiempo se lleva jugando, cuánto se ha apostado y ganado
// y el resultado neto. Lo que muestra la barra de sesión y usan los límites de juego
// responsable (ResponsibleGaming.js). Sin PixiJS, para poder probarlo en Node.
import { roundCredits } from './Credits.js';

export class Session {
  /** @param {function} now  reloj en milisegundos (se cambia en los tests) */
  constructor(now = () => Date.now()) {
    this.now = now;
    this.reset();
  }

  /** Empieza una sesión nueva desde cero. */
  reset() {
    this.startedAt = this.now();
    this.staked    = 0;
    this.won       = 0;
    this.spins     = 0;   // tiradas pagadas: las free spins y el minijuego no cuentan
  }

  /** Una tirada pagada. */
  stake(amount) {
    this.staked = roundCredits(this.staked + amount);
    this.spins++;
  }

  /** Cualquier premio: juego base, free spins o minijuego. */
  win(amount) {
    this.won = roundCredits(this.won + amount);
  }

  /** Ganado menos apostado: negativo si se va perdiendo. */
  get net() {
    return roundCredits(this.won - this.staked);
  }

  get elapsedMs() {
    return this.now() - this.startedAt;
  }
}

/** Duración como 07:05 o, desde una hora, 1:07:05. */
export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60;
  const pad = n => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
