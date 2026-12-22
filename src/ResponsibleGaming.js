// src/ResponsibleGaming.js
// Reglas de juego responsable que el jugador configura: aviso periódico del tiempo
// jugado, límite de pérdidas por sesión y parada del AUTO con un premio grande.
// Sin PixiJS: la ventana está en ResponsibleGamingScreen.js.

// Valores que se pueden elegir; 0 = desactivado
export const RG_OPTIONS = {
  realityCheckMinutes: [0, 15, 30, 60],      // aviso de tiempo jugado cada X minutos
  lossLimit:           [0, 100, 250, 500, 1000],   // pérdida máxima de la sesión, en créditos
  autoStopWin:         [0, 10, 25, 50],      // el AUTO se para con un premio ≥ X veces la apuesta
};

export const DEFAULT_RG = { realityCheckMinutes: 30, lossLimit: 0, autoStopWin: 0 };

/** Ajustes guardados mezclados con los de por defecto; un valor no válido se ignora. */
export function normalizeSettings(saved) {
  const settings = { ...DEFAULT_RG };
  for (const key of Object.keys(RG_OPTIONS)) {
    if (RG_OPTIONS[key].includes(saved?.[key])) settings[key] = saved[key];
  }
  return settings;
}

/**
 * Con la sesión en marcha (alguna tirada hecha), el límite de pérdidas solo puede
 * bajar: subirlo o quitarlo tiene que esperar a una sesión nueva.
 */
export function canSetLossLimit(current, next, sessionStarted) {
  if (!sessionStarted || current === 0) return true;
  return next !== 0 && next <= current;
}

/** ¿Pasaría la pérdida de la sesión del límite si se apuesta 'bet'? */
export function wouldExceedLossLimit(settings, net, bet) {
  return settings.lossLimit > 0 && -net + bet > settings.lossLimit;
}

/** ¿Toca el aviso de tiempo? 'lastShownMs': tiempo de sesión del último aviso (0 si no hubo). */
export function realityCheckDue(settings, elapsedMs, lastShownMs) {
  const every = settings.realityCheckMinutes * 60_000;
  return every > 0 && elapsedMs - lastShownMs >= every;
}

/** ¿Debe pararse el AUTO por este premio? */
export function shouldStopAutoOnWin(settings, win, bet) {
  return settings.autoStopWin > 0 && win >= settings.autoStopWin * bet;
}
