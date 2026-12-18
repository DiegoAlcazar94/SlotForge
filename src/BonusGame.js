// src/BonusGame.js
// Minijuego de bonus: una pantalla propia con 3 carretes que se juega sola. Las
// reglas están en BonusGameRules.js; aquí solo se dibuja y se encadenan las tiradas.
import { Reel } from './Reel.js';
import { BONUS_REELS, BONUS_ROWS, bonusPool } from './BonusGameRules.js';

// Coordenadas sobre Marco.png a tamaño original (1392 × 768)
const FRAME_W   = 1392;
const FRAME_H   = 768;
const CELL      = 136;
const GAP       = 8;
const REELS_W   = BONUS_REELS * CELL + (BONUS_REELS - 1) * GAP;
const REELS_X   = (FRAME_W - REELS_W) / 2;
const REELS_Y   = 219;
const OPENING   = { x: 300, y: 185, w: 795, h: 460 };   // hueco del marco (algo mayor: queda debajo)

const EMBERS  = 26;

export class BonusGame {
  constructor(app) {
    this.app          = app;

    this.container = new PIXI.Container();
    this.container.visible = false;
    app.stage.addChild(this.container);

    this._buildBackground();
    this._buildMachine();

    this.setLayout({ portrait: false, width: FRAME_W, height: FRAME_H });
    app.ticker.add(delta => this._update(delta));
  }

  // ── ESCENA ────────────────────────────────────────────────

  _buildBackground() {
    this.background = PIXI.Sprite.from('src/Assets/Symbols/FondoFinal.png');
    this.background.tint      = 0xB0503C;    // mismo paisaje, a la luz de la lava
    this.background.eventMode = 'static';    // bloquea los clics al juego que hay debajo
    this.container.addChild(this.background);

    this.embers = Array.from({ length: EMBERS }, () => {
      const ember = new PIXI.Graphics();
      ember.beginFill(Math.random() > 0.5 ? 0xFFB347 : 0xFF6622);
      ember.drawCircle(0, 0, Math.random() * 3 + 1.5);
      ember.endFill();
      ember.speed = Math.random() * 1.2 + 0.5;
      ember.phase = Math.random() * Math.PI * 2;
      this.container.addChild(ember);
      return ember;
    });
  }

  _buildMachine() {
    this.machine = new PIXI.Container();
    this.machine.pivot.set(FRAME_W / 2, FRAME_H / 2);
    this.container.addChild(this.machine);

    const back = new PIXI.Graphics();
    back.beginFill(0x1a0805, 0.72);
    back.drawRect(OPENING.x, OPENING.y, OPENING.w, OPENING.h);
    back.endFill();
    for (let i = 0; i < BONUS_REELS; i++) {
      back.beginFill(0x3a160c, 0.9);
      back.drawRoundedRect(REELS_X + i * (CELL + GAP), REELS_Y, CELL, CELL * BONUS_ROWS, 10);
      back.endFill();
    }
    this.machine.addChild(back);

    this.reels = Array.from({ length: BONUS_REELS }, (_, i) => new Reel(
      this.app, bonusPool, REELS_X + i * (CELL + GAP), REELS_Y, CELL, CELL * BONUS_ROWS, BONUS_ROWS, this.machine,
    ));

    this.machine.addChild(PIXI.Sprite.from('src/Assets/Symbols/Marco.png'));
  }

  /** Coloca la escena; se llama al empezar y al girar la pantalla. */
  setLayout(layout) {
    this.layout = layout;
    const { portrait, width: W, height: H } = layout;

    const cover = Math.max(W / FRAME_W, H / FRAME_H);
    this.background.width  = FRAME_W * cover;
    this.background.height = FRAME_H * cover;
    this.background.x = portrait ? Math.max(W - this.background.width, W / 2 - 1130 * cover) : 0;
    for (const ember of this.embers) ember.position.set(Math.random() * W, Math.random() * H);

    const scale = portrait ? W * 0.97 / 1110 : 0.92;   // 1110 = ancho del marco sin las alas
    const y     = portrait ? H / 2 : 340;
    this.machine.scale.set(scale);
    this.machine.position.set(W / 2, y);
  }

  // ── ANIMACIONES ───────────────────────────────────────────

  _update(delta) {
    if (!this.container.visible) return;
    const { width: W, height: H } = this.layout;
    for (const ember of this.embers) {
      ember.phase += 0.04 * delta;
      ember.x     += Math.sin(ember.phase) * 0.6 * delta;
      ember.y     -= ember.speed * delta;
      ember.alpha  = 0.35 + Math.abs(Math.sin(ember.phase)) * 0.5;
      if (ember.y < -10) ember.position.set(Math.random() * W, H + 10);
    }
  }
}
