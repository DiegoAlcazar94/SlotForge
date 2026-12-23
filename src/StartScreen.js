// src/StartScreen.js
import { drawFullScreenRect } from './PixiUtils.js';

export class StartScreen {
  /** @param {PIXI.Container[]} audioToggles  botones de música y sonido (main.js) */
  constructor(app, width, height, onComplete, audioToggles = []) {
    this.app        = app;
    this.W          = width;
    this.H          = height;
    this.onComplete = onComplete;
    this._timer     = 0;

    this.container = new PIXI.Container();
    app.stage.addChild(this.container);

    this._buildBackground();
    this._buildLogo();
    this._buildPlayButton();
    this._placeAudioToggles(audioToggles);
    this._buildDemoNotice();

    this._updateFn = (delta) => this._update(delta);
    app.ticker.add(this._updateFn);
  }

  _buildBackground() {
    const w = this.W;
    const h = this.H;

    const bg = new PIXI.Graphics();
    bg.beginFill(0x0a0a0f);
    drawFullScreenRect(bg, w, h);
    bg.endFill();
    bg.eventMode = 'static'; // bloquea los clics a los botones del juego que hay debajo
    this.container.addChild(bg);

    const grid = new PIXI.Graphics();
    grid.lineStyle(1, 0x1a1a4a, 0.5);
    // Sobresale por arriba y por abajo para llegar al borde también en vertical
    const M = 800;
    for (let x = 0; x < w; x += 40) {
      grid.moveTo(x, -M); grid.lineTo(x, h + M);
    }
    for (let y = -M; y < h + M; y += 40) {
      grid.moveTo(0, y); grid.lineTo(w, y);
    }
    this.container.addChild(grid);
  }

  _buildLogo() {
    const cx = this.W / 2;

    this._glow = new PIXI.Graphics();
    this.container.addChild(this._glow);

    this._logoText = new PIXI.Text('SLOTFORGE', {
      fontFamily:       'Arial Black',
      fontSize:         64,
      fontWeight:       'bold',
      fill:             [0xFFD700, 0xFF6600],
      fillGradientType: PIXI.TEXT_GRADIENT.LINEAR_VERTICAL,
      stroke:           0xFF9900,
      strokeThickness:  3,
      letterSpacing:    8,
    });
    this._logoText.anchor.set(0.5);
    this._logoText.x = cx;
    this._logoText.y = 220;
    this.container.addChild(this._logoText);

    const sub = new PIXI.Text('IGAMING DEMO · HTML5 + PIXIJS', {
      fontFamily:    'Arial',
      fontSize:      11,
      fill:          0x8888bb,
      letterSpacing: 4,
    });
    sub.anchor.set(0.5);
    sub.x = cx;
    sub.y = 268;
    this.container.addChild(sub);
  }

  _buildPlayButton() {
    const cx = this.W / 2;

    // Mismo patrón exacto que makeTextButton en main.js
    const btn       = new PIXI.Container();
    btn.x           = cx - 100;
    btn.y           = 340;
    btn.interactive = true;
    btn.cursor      = 'pointer';
    this.container.addChild(btn);
    this.playBtn = btn;

    const bg = new PIXI.Graphics();
    bg.beginFill(0xFFD700);
    bg.drawRoundedRect(0, 0, 200, 60, 12);
    bg.endFill();
    btn.addChild(bg); // fondo primero

    const txt = new PIXI.Text('PLAY NOW', {
      fontFamily:    'Arial Black',
      fontSize:      24,
      fill:          0x0a0a0f,
      letterSpacing: 4,
    });
    txt.anchor.set(0.5);
    txt.x = 100;
    txt.y = 30;
    btn.addChild(txt); // texto dentro del mismo btn

    btn.on('pointerdown', () => {
      bg.tint = 0xccaa00;
      this._launch();
    });
    btn.on('pointerover', () => { bg.tint = 0xddaa00; });
    btn.on('pointerout',  () => { bg.tint = 0xFFFFFF; });
  }

  // Debajo de PLAY NOW, para elegir el audio antes de que empiece a sonar
  _placeAudioToggles(toggles) {
    const SCALE = 1.5, GAP = 24;
    const widths = toggles.map(t => t.width * SCALE);
    let x = (this.W - widths.reduce((a, b) => a + b, 0) - GAP * (toggles.length - 1)) / 2;
    toggles.forEach((toggle, i) => {
      toggle.scale.set(SCALE);
      toggle.position.set(x, 440);
      x += widths[i] + GAP;
      this.container.addChild(toggle);
    });
  }

  // Aviso legal: juego gratuito, sin dinero real y solo para mayores de edad
  _buildDemoNotice() {
    const cx = this.W / 2, y = 560;

    const badge = new PIXI.Container();
    const ring  = new PIXI.Graphics();
    ring.lineStyle(3, 0xFF4444);
    ring.beginFill(0x1a0a0a);
    ring.drawCircle(0, 0, 28);
    ring.endFill();
    const age = new PIXI.Text('18+', { fontFamily: 'Arial Black', fontSize: 20, fill: 0xFFFFFF });
    age.anchor.set(0.5);
    badge.addChild(ring, age);
    badge.position.set(cx, y);

    const title = new PIXI.Text('FREE DEMO · PLAY MONEY ONLY', {
      fontFamily: 'Arial Black', fontSize: 16, fill: 0xFFD700, letterSpacing: 3,
    });
    title.anchor.set(0.5);
    title.position.set(cx, y + 52);

    const body = new PIXI.Text(
      'Credits have no cash value: they cannot be bought, won or cashed out.\n' +
      'This game is for adults aged 18 or over, for entertainment only.', {
        fontFamily: 'Arial', fontSize: 14, fill: 0x9999cc, align: 'center', lineHeight: 21,
        wordWrap: true, wordWrapWidth: 540,
      });
    body.anchor.set(0.5, 0);
    body.position.set(cx, y + 72);

    this.container.addChild(badge, title, body);
  }

  _update(delta) {
    this._timer += delta;

    this._logoText.scale.set(1 + Math.sin(this._timer * 0.03) * 0.006);

    const pulse = 0.15 + Math.abs(Math.sin(this._timer * 0.04)) * 0.2;
    this._glow.clear();
    this._glow.beginFill(0xFF9900, pulse);
    this._glow.drawEllipse(this.W / 2, 220, 240, 50);
    this._glow.endFill();
  }

  _launch() {
    this.app.ticker.remove(this._updateFn);
    this.app.stage.removeChild(this.container);
    this.container.destroy({ children: true });
    this.onComplete();
  }
}