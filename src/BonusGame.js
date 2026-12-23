// src/BonusGame.js
// Minijuego de bonus: una pantalla propia con 3 carretes que se juega sola. Las
// reglas están en BonusGameRules.js; aquí solo se dibuja y se encadenan las tiradas.
import { Reel } from './Reel.js';
import { WinAnimator } from './WinAnimator.js';
import { BigWinScreen } from './BigWinScreen.js';
import { BONUS_SYMBOLS, BONUS_REELS, BONUS_ROWS, BONUS_SPINS, resolveBonusSpin } from './BonusGameRules.js';
import { spinBonusGame } from './SpinEngine.js';
import { BONUS_STRIPS } from './ReelStrips.js';
import { formatCredits, roundCredits } from './Credits.js';
import { destroyChildren, drawFullScreenRect } from './PixiUtils.js';

// Coordenadas sobre Marco.png a tamaño original (1392 × 768)
const FRAME_W   = 1392;
const FRAME_H   = 768;
const CELL      = 136;
const GAP       = 8;
const REELS_W   = BONUS_REELS * CELL + (BONUS_REELS - 1) * GAP;
const REELS_X   = (FRAME_W - REELS_W) / 2;
const REELS_Y   = 219;
const OPENING   = { x: 300, y: 185, w: 795, h: 460 };   // hueco del marco (algo mayor: queda debajo)
const LEFT_X    = 398;                                  // centro de los huecos a los lados de los carretes
const RIGHT_X   = FRAME_W - LEFT_X;

const GOLD   = 0xFFD700;
const ORANGE = 0xFF8833;
const EMBERS = 26;

export class BonusGame {
  constructor(app, soundManager) {
    this.app          = app;
    this.sound        = soundManager;
    this.active       = false;
    this.spinsLeft    = 0;
    this.multiplier   = 1;
    this.totalWon     = 0;
    this.spinning     = false;
    this.forcedSpins  = [];   // matrices para las próximas tiradas (modo debug)

    this.container = new PIXI.Container();
    this.container.visible = false;
    app.stage.addChild(this.container);

    this._buildBackground();
    this._buildMachine();
    this._buildTexts();

    this.overlay = new PIXI.Container();   // pantallas de entrada y de resultado
    this.container.addChild(this.overlay);

    this.setLayout({ portrait: false, width: FRAME_W, height: FRAME_H });
    app.ticker.add(delta => this._update(delta));
  }

  isActive() { return this.active; }

  /**
   * Juega el bonus completo.
   * @param {number}   bet     apuesta total de la tirada que lo activó
   * @param {function} onDone  recibe los créditos ganados, con la pantalla ya cerrada
   */
  play(bet, onDone) {
    this.active     = true;
    this.bet        = bet;
    this.onDone     = onDone;
    this.spinsLeft  = BONUS_SPINS;
    this.multiplier = 1;
    this.totalWon   = 0;
    this.results    = [];   // cada tirada tal como la decidió el motor (para el historial)
    this._renderTexts();

    this.container.visible = true;
    this.container.alpha   = 0;
    this._announce('BONUS GAME!', `${BONUS_SPINS} SPINS ON ${BONUS_REELS} REELS`, 'Every Bonus symbol adds 1 to the multiplier',
      () => this._spin());
    this._tween(20, p => { this.container.alpha = p; });
  }

  /** Modo debug: ids de símbolo (3 carretes × 3 filas) de las próximas tiradas. */
  forceSpins(matrices) {
    const byId = id => BONUS_SYMBOLS.find(s => s.id === id);   // con los premios del minijuego
    this.forcedSpins = matrices.map(m => m.map(col => col.map(byId)));
  }

  // ── TIRADAS ───────────────────────────────────────────────

  _spin() {
    this.spinning = true;   // de aquí a que paran todos (los carretes arrancan escalonados)
    this.winAnimator.clear();
    this.spinsLeft--;
    this._renderTexts();

    // El resultado se decide antes de girar: los carretes solo lo muestran
    const forced = this.forcedSpins.shift() ?? null;
    const result = forced
      ? { stops: null, matrix: forced, ...resolveBonusSpin(forced, this.multiplier, this.bet) }
      : spinBonusGame(this.multiplier, this.bet);
    this.lastResult = result;
    this.results.push(result);

    let stopped = 0;
    this.reels.forEach((reel, i) => {
      setTimeout(() => {
        this.sound.playReelTick();
        reel.spin(() => {
          this.sound.playReelStop();
          if (++stopped === this.reels.length) this._resolve(result);
        }, result.stops ? { stop: result.stops[i] } : { symbols: result.matrix[i] });
      }, i * 150);
    });
  }

  _resolve({ wins, bonuses, multiplier, total }) {
    this.spinning = false;

    this.winAnimator.playWins(wins, this.reels);   // también limpia lo anterior
    if (bonuses.length > 0) {
      this.winAnimator.highlightBonuses(bonuses);
      this.multiplier = multiplier;
      this._bump(this.multText);
    }
    if (total > 0) {
      this.totalWon = roundCredits(this.totalWon + total);
      this._bump(this.wonText);
      this.sound.playWin(Math.min(total / this.bet, 30));
    } else {
      this.sound.playNoWin();
    }
    this._renderTexts();

    const pause = total > 0 || bonuses.length > 0 ? 1500 : 700;
    setTimeout(() => (this.spinsLeft > 0 ? this._spin() : this._finish()), pause);
  }

  _finish() {
    const tier = BigWinScreen.getTier(this.totalWon, this.bet);
    if      (tier?.id === 'super') this.sound.playSuperWin();
    else if (tier?.id === 'mega')  this.sound.playMegaWin();
    else                           this.sound.playFreeSpinComplete();

    this._announce('BONUS COMPLETE!', `YOU WON   ${formatCredits(this.totalWon)}`,
      `${formatCredits(this.totalWon / this.bet)}× your bet`, () => {
        this._tween(22, p => { this.container.alpha = 1 - p; }, () => {
          this.winAnimator.clear();
          this.container.visible = false;
          this.active = false;
          this.onDone(this.totalWon);
        });
      });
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
      this.app, BONUS_STRIPS[i], REELS_X + i * (CELL + GAP), REELS_Y, CELL, CELL * BONUS_ROWS, BONUS_ROWS, this.machine,
    ));

    this.machine.addChild(PIXI.Sprite.from('src/Assets/Symbols/Marco.png'));

    this.winAnimator = new WinAnimator(this.app, REELS_X, REELS_Y, CELL, GAP);
    this.machine.addChild(this.winAnimator.overlayContainer);
  }

  _buildTexts() {
    const y = REELS_Y + CELL * BONUS_ROWS / 2;
    this.machine.addChild(
      this._text('SPINS\nLEFT', LEFT_X, y - 66, 22, 0xffc9a0),
      this._text('MULTI-\nPLIER', RIGHT_X, y - 66, 22, 0xffc9a0),
    );
    this.spinsText = this._text('', LEFT_X, y + 14, 64, 0xffffff);
    this.multText  = this._text('', RIGHT_X, y + 14, 64, GOLD);
    this.machine.addChild(this.spinsText, this.multText);

    this.title   = this._text('BONUS GAME', 0, 0, 64, ORANGE);
    this.wonText = this._text('', 0, 0, 38, GOLD);
    this.container.addChild(this.title, this.wonText);
  }

  _text(str, x, y, size, color) {
    const txt = new PIXI.Text(str, {
      fontFamily: 'Arial Black', fontSize: size, fontWeight: 'bold', fill: color, align: 'center',
      stroke: 0x200800, strokeThickness: Math.max(3, size / 10),
    });
    txt.anchor.set(0.5);
    txt.position.set(x, y);
    return txt;
  }

  _renderTexts() {
    this.spinsText.text = `${this.spinsLeft}`;
    this.multText.text  = `${this.multiplier}×`;
    this.wonText.text   = `BONUS WIN   ${formatCredits(this.totalWon)}`;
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
    this.title.visible = portrait;                     // en horizontal no cabe: lo dice la entrada
    this.title.position.set(W / 2, y - FRAME_H / 2 * scale - 80);
    this.wonText.position.set(W / 2, portrait ? y + FRAME_H / 2 * scale + 70 : H - 37);

    this.overlay.pivot.set(FRAME_W / 2, FRAME_H / 2);
    this.overlay.position.set(W / 2, H / 2);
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

  /** Llama a onStep con el progreso (0..1) durante 'frames' (a 60 fps) y luego a onDone. */
  _tween(frames, onStep, onDone = () => {}) {
    let elapsed = 0;
    const tick = delta => {
      elapsed += delta;
      const progress = Math.min(1, elapsed / frames);
      onStep(progress);
      if (progress < 1) return;
      this.app.ticker.remove(tick);
      onDone();
    };
    this.app.ticker.add(tick);
  }

  _bump(text) {
    this._tween(24, p => text.scale.set(1 + Math.sin(p * Math.PI) * 0.35));
  }

  /** Rótulo a pantalla completa: aparece, se mantiene ~2 s y se desvanece. */
  _announce(heading, line1, line2, onDone) {
    destroyChildren(this.overlay);
    const bg = new PIXI.Graphics();
    bg.beginFill(0x0a0200, 0.86);
    drawFullScreenRect(bg, FRAME_W, FRAME_H);
    bg.endFill();

    const cx = FRAME_W / 2, cy = FRAME_H / 2;
    const title = this._text(heading, cx, cy - 70, 56, ORANGE);
    this.overlay.addChild(bg, title,
      this._text(line1, cx, cy + 24, 34, GOLD),
      this._text(line2, cx, cy + 84, 24, 0xffe0c8));

    this.overlay.alpha = 0;
    this._tween(20, p => {
      this.overlay.alpha = p;
      title.scale.set(0.4 + 0.6 * (1 - (1 - p) ** 3));
    }, () => {
      this._tween(125, () => {}, () => {
        this._tween(22, p => { this.overlay.alpha = 1 - p; }, () => {
          destroyChildren(this.overlay);
          onDone();
        });
      });
    });
  }
}
