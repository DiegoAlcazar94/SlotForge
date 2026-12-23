// src/ResponsibleGamingScreen.js
// Ventanas de juego responsable: ajustes con el resumen de la sesión, aviso de
// tiempo jugado, límite de pérdidas alcanzado y resumen al terminar la sesión.
// Las reglas están en ResponsibleGaming.js; esta clase solo dibuja y avisa a main.js.
import { RG_OPTIONS, canSetLossLimit } from './ResponsibleGaming.js';
import { formatDuration } from './Session.js';
import { formatCredits } from './Credits.js';
import { Dialog, LILAC, GREEN, RED, BOLD } from './Dialog.js';

const SETTINGS = [
  ['realityCheckMinutes', 'TIME REMINDER', n => (n ? `EVERY ${n} MIN` : 'OFF')],
  ['lossLimit',           'SESSION LOSS LIMIT', n => (n ? formatCredits(n) : 'NO LIMIT')],
  ['autoStopWin',         'STOP AUTO ON A WIN OF', n => (n ? `${n}× BET` : 'OFF')],
];

export class ResponsibleGamingScreen extends Dialog {
  /**
   * @param {object} game
   *   session, getSettings(), setSettings(settings), onEndSession(), onNewSession()
   */
  constructor(app, game) {
    super(app);
    this.game = game;
  }

  // ── VENTANAS ──────────────────────────────────────────────

  /** Ajustes y resumen de la sesión. */
  openPanel() {
    this._show(() => {
      const { body, w } = this._window('RESPONSIBLE GAMING', true);
      let y = this._summary(body, w, 0);
      y += 26;
      const settings = this.game.getSettings();
      const started  = this.game.session.spins > 0;
      for (const [key, label, format] of SETTINGS) {
        y = this._selector(body, w, y, label, key, settings, format, started) + 14;
      }
      const note = this._text('The loss limit can only be lowered during a session. Raise it or remove it after ending the session.',
        w / 2, y + 4, { size: 15, color: 0x8888bb, wrap: w, anchor: [0.5, 0], align: 'center' });
      body.addChild(note);
      y = note.y + note.height + 22;
      body.addChild(this._button('END SESSION', w / 2, y + 26, 260, () => this.game.onEndSession(), RED));
      return y + 52;
    });
  }

  /** Aviso de tiempo jugado: el juego espera a que el jugador elija. */
  showRealityCheck(onContinue) {
    this._show(() => {
      const { body, w } = this._window('TIME CHECK', false);
      const intro = this._text(`You have been playing for ${formatDuration(this.game.session.elapsedMs)}.`,
        w / 2, 0, { size: 22, color: 0xffffff, wrap: w, anchor: [0.5, 0], align: 'center' });
      body.addChild(intro);
      let y = this._summary(body, w, intro.height + 22) + 30;
      body.addChild(
        this._button('KEEP PLAYING', w / 2 - 145, y + 26, 260, () => { this.close(); onContinue(); }, GREEN),
        this._button('END SESSION', w / 2 + 145, y + 26, 260, () => this.game.onEndSession(), RED),
      );
      return y + 52;
    });
  }

  /** Se ha llegado al límite de pérdidas: no se puede apostar más en esta sesión. */
  showLossLimit() {
    this._show(() => {
      const { body, w } = this._window('LOSS LIMIT REACHED', true);
      const limit = this.game.getSettings().lossLimit;
      const text = this._text(`Your next spin would take this session's losses past your limit of ${formatCredits(limit)}. ` +
        'You can lower the bet, or end the session and start a new one.',
        w / 2, 0, { size: 20, color: 0xffffff, wrap: w, anchor: [0.5, 0], align: 'center' });
      body.addChild(text);
      let y = this._summary(body, w, text.height + 22) + 30;
      body.addChild(
        this._button('OK', w / 2 - 145, y + 26, 260, () => this.close(), LILAC),
        this._button('END SESSION', w / 2 + 145, y + 26, 260, () => this.game.onEndSession(), RED),
      );
      return y + 52;
    });
  }

  /** Resumen final; al cerrarlo empieza una sesión nueva. */
  showSessionEnd() {
    this._show(() => {
      const { body, w } = this._window('SESSION SUMMARY', false);
      let y = this._summary(body, w, 0) + 30;
      body.addChild(this._button('START NEW SESSION', w / 2, y + 26, 320, () => { this.close(); this.game.onNewSession(); }, GREEN));
      return y + 52;
    });
  }

  // ── PIEZAS ────────────────────────────────────────────────

  /** Tabla con las cifras de la sesión; devuelve la 'y' en la que acaba. */
  _summary(parent, w, y) {
    const s = this.game.session;
    const rows = [
      ['Time played', formatDuration(s.elapsedMs)],
      ['Paid spins',  `${s.spins}`],
      ['Staked',      formatCredits(s.staked)],
      ['Won',         formatCredits(s.won)],
      ['Net result',  `${s.net > 0 ? '+' : ''}${formatCredits(s.net)}`, s.net > 0 ? GREEN : s.net < 0 ? RED : 0xffffff],
    ];
    const bg = new PIXI.Graphics();
    bg.beginFill(0x1e1e3f, 0.8);
    bg.drawRoundedRect(0, y, w, rows.length * 36 + 20, 12);
    bg.endFill();
    parent.addChild(bg);
    rows.forEach(([label, value, color = 0xffffff], i) => {
      const ry = y + 14 + i * 36;
      parent.addChild(
        this._text(label, 24, ry, { size: 20, color: LILAC }),
        this._text(value, w - 24, ry, { font: BOLD, size: 20, color, anchor: [1, 0] }),
      );
    });
    return y + rows.length * 36 + 20;
  }

  /** Fila de ajuste con ◀ valor ▶; devuelve la 'y' en la que acaba. */
  _selector(parent, w, y, label, key, settings, format, started) {
    const options = RG_OPTIONS[key];
    const index   = options.indexOf(settings[key]);
    const allowed = i => i >= 0 && i < options.length &&
      (key !== 'lossLimit' || canSetLossLimit(settings.lossLimit, options[i], started));
    const go = i => () => { if (allowed(i)) this.game.setSettings({ ...settings, [key]: options[i] }); this.view(); };

    parent.addChild(this._text(label, 0, y + 20, { font: BOLD, size: 18, color: LILAC, anchor: [0, 0.5] }));
    const cx = w - 130;
    const prev = this._button('◀', cx - 104, y + 20, 44, go(index - 1), LILAC);
    const next = this._button('▶', cx + 104, y + 20, 44, go(index + 1), LILAC);
    for (const [btn, i] of [[prev, index - 1], [next, index + 1]]) {
      if (!allowed(i)) { btn.alpha = 0.3; btn.eventMode = 'none'; }
    }
    prev.name = `${key}-prev`;
    next.name = `${key}-next`;
    parent.addChild(prev, next, this._text(format(settings[key]), cx, y + 20, { font: BOLD, size: 18, color: 0xffffff, anchor: [0.5, 0.5] }));
    return y + 40;
  }
}
