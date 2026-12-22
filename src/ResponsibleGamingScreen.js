// src/ResponsibleGamingScreen.js
// Ventanas de juego responsable: ajustes con el resumen de la sesión, aviso de
// tiempo jugado, límite de pérdidas alcanzado y resumen al terminar la sesión.
// Las reglas están en ResponsibleGaming.js; esta clase solo dibuja y avisa a main.js.
import { RG_OPTIONS, canSetLossLimit } from './ResponsibleGaming.js';
import { formatDuration } from './Session.js';
import { formatCredits } from './Credits.js';
import { destroyChildren, drawFullScreenRect } from './PixiUtils.js';

const GOLD  = 0xFFD700;
const LILAC = 0xaaaaff;
const GREEN = 0x66ff99;
const RED   = 0xff7777;
const FONT  = 'Arial';
const BOLD  = 'Arial Black';

const SETTINGS = [
  ['realityCheckMinutes', 'TIME REMINDER', n => (n ? `EVERY ${n} MIN` : 'OFF')],
  ['lossLimit',           'SESSION LOSS LIMIT', n => (n ? formatCredits(n) : 'NO LIMIT')],
  ['autoStopWin',         'STOP AUTO ON A WIN OF', n => (n ? `${n}× BET` : 'OFF')],
];

export class ResponsibleGamingScreen {
  /**
   * @param {object} game
   *   session, getSettings(), setSettings(settings), onEndSession(), onNewSession()
   */
  constructor(app, game) {
    this.game   = game;
    this.layout = { portrait: false, width: app.screen.width, height: app.screen.height };
    this.view   = null;   // función que dibuja la ventana abierta

    this.container = new PIXI.Container();
    this.container.visible = false;
    app.stage.addChild(this.container);
  }

  isOpen() { return this.container.visible; }

  /** Se llama al girar la pantalla: si hay una ventana abierta, se vuelve a dibujar. */
  setLayout(layout) {
    this.layout = layout;
    if (this.view) this.view();
  }

  close() {
    this.view = null;
    this.container.visible = false;
    destroyChildren(this.container);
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

  /** 'view' dibuja el contenido y devuelve su alto; después se ajusta el panel. */
  _show(view) {
    this.view = () => {
      destroyChildren(this.container);
      this._fitPanel(view());
    };
    this.container.visible = true;
    this.view();
  }

  /** Fondo, panel y título. El contenido se dibuja en 'body' y se centra al final. */
  _window(title, closable) {
    const { portrait, width: W, height: H } = this.layout;
    const backdrop = new PIXI.Graphics();
    backdrop.beginFill(0x000000, 0.75);
    drawFullScreenRect(backdrop, W, H);
    backdrop.endFill();
    backdrop.eventMode = 'static';   // bloquea el juego de debajo
    this.container.addChild(backdrop);

    const w = portrait ? Math.min(W - 32, 700) : 760;
    const panel = new PIXI.Container();
    this.container.addChild(panel);
    panel.addChild(this._text(title, w / 2, 48, { font: BOLD, size: 30, color: GOLD, anchor: [0.5, 0.5] }));
    if (closable) {
      this.closeBtn = this._button('✕', w - 46, 46, 56, () => this.close(), LILAC);
      panel.addChild(this.closeBtn);
    }
    const body = new PIXI.Container();
    const pad = 44;
    body.position.set(pad, 100);
    panel.addChild(body);

    this._panel = { panel, w, H, W };
    return { body, w: w - 2 * pad };
  }

  /** Fondo del panel a la medida del contenido, centrado y reducido si no cabe. */
  _fitPanel(height) {
    const { panel, w, H, W } = this._panel;
    const h = 100 + height + 40;
    const bg = new PIXI.Graphics();
    bg.beginFill(0x12121f, 0.98);
    bg.lineStyle(3, GOLD, 0.8);
    bg.drawRoundedRect(0, 0, w, h, 22);
    bg.endFill();
    bg.eventMode = 'static';   // los toques dentro no llegan al juego
    panel.addChildAt(bg, 0);
    const scale = Math.min(1, (H - 40) / h);
    panel.scale.set(scale);
    panel.position.set((W - w * scale) / 2, (H - h * scale) / 2);
  }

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

  _button(label, x, y, width, onPress, color) {
    const icon = label.length === 1;   // ✕ ◀ ▶: botón cuadrado
    const h = icon ? width : 52;
    const btn = new PIXI.Container();
    btn.name = label;   // para localizarlo en las pruebas (slotDebug.bounds)
    btn.position.set(x, y);
    btn.eventMode = 'static';
    btn.cursor    = 'pointer';
    const bg = new PIXI.Graphics();
    bg.beginFill(0x1e1e3f);
    bg.lineStyle(2, color);
    bg.drawRoundedRect(-width / 2, -h / 2, width, h, 12);
    bg.endFill();
    btn.addChild(bg, this._text(label, 0, 0, { font: BOLD, size: icon ? h * 0.42 : 18, color, anchor: [0.5, 0.5] }));
    btn.on('pointerdown', onPress);
    btn.on('pointerover', () => { bg.tint = 0xccccff; });
    btn.on('pointerout',  () => { bg.tint = 0xffffff; });
    return btn;
  }

  _text(str, x, y, { font = FONT, size = 20, color = 0xdcdcf0, wrap = 0, anchor = [0, 0], align = 'left' } = {}) {
    const txt = new PIXI.Text(str, {
      fontFamily: font, fontSize: size, fill: color, align,
      wordWrap: wrap > 0, wordWrapWidth: wrap || 100, lineHeight: Math.round(size * 1.35),
    });
    txt.anchor.set(...anchor);
    txt.position.set(x, y);
    return txt;
  }
}
