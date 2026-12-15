// src/WinAnimator.js
import { destroyChildren, destroyDisplayObject, drawFullScreenRect } from './PixiUtils.js';

const HIGHLIGHT_COLOR = 0xFFD700;
const SCATTER_COLOR   = 0x00ffcc;

export class WinAnimator {
  constructor(app, reelAreaX, reelAreaY, symbolSize = 83, reelSpacing = 5, girl1 = null, girl2 = null) {
    this.app         = app;
    this.reelAreaX   = reelAreaX;
    this.reelAreaY   = reelAreaY;
    this.symbolSize  = symbolSize;
    this.reelSpacing = reelSpacing;
    this.girl1       = girl1;
    this.girl2       = girl2;

    this.overlayContainer = new PIXI.Container();
    app.stage.addChild(this.overlayContainer);

    this._pulseTargets = [];
    this._particles    = [];
    this._pulseTimer   = 0;
    this._pulsing      = false;

    app.ticker.add((delta) => this._update(delta));
  }

  playWins(wins, reels) {
    this.clear();
    if (wins.length === 0) return;
    this._flashScreen();
    for (const win of wins) {
      this._drawPayline(win.payline);
      this._highlightSymbols(win.payline, reels, win.matchCount);
      this._spawnParticles(win.payline, win.matchCount);
    }
    this._pulsing = true;
  }

  highlightBonuses(positions) {
    const sz = this.symbolSize;
    const BONUS_COLOR = 0xFF6600;
    for (const { reel, row } of positions) {
      const frame = new PIXI.Graphics();
      frame.lineStyle(4, BONUS_COLOR, 1);
      frame.drawRoundedRect(
        this.reelAreaX + reel * (sz + this.reelSpacing) + 2,
        this.reelAreaY + row  * sz + 2,
        sz - 4, sz - 4, 8
      );
      this.overlayContainer.addChild(frame);

      const pulse = new PIXI.Graphics();
      pulse.beginFill(BONUS_COLOR, 0.18);
      pulse.drawRoundedRect(
        this.reelAreaX + reel * (sz + this.reelSpacing) + 2,
        this.reelAreaY + row  * sz + 2,
        sz - 4, sz - 4, 8
      );
      pulse.endFill();
      this.overlayContainer.addChild(pulse);

      // Small burst particles on each bonus symbol
      const cx = this.reelAreaX + reel * (sz + this.reelSpacing) + sz / 2;
      const cy = this.reelAreaY + row * sz + sz / 2;
      for (let p = 0; p < 12; p++) {
        const particle = new PIXI.Graphics();
        particle.beginFill(BONUS_COLOR, 0.9);
        particle.drawCircle(0, 0, Math.random() * 4 + 2);
        particle.endFill();
        particle.x   = cx;
        particle.y   = cy;
        const angle  = Math.random() * Math.PI * 2;
        const speed  = Math.random() * 5 + 2;
        particle._vx = Math.cos(angle) * speed;
        particle._vy = Math.sin(angle) * speed - 2;
        particle._life = 1;
        this.overlayContainer.addChild(particle);
        this._particles.push(particle);
      }
    }
    this._pulsing = true;
  }

  highlightScatters(positions) {
    const sz = this.symbolSize;
    for (const { reel, row } of positions) {
      const frame = new PIXI.Graphics();
      frame.lineStyle(4, SCATTER_COLOR, 1);
      frame.drawRoundedRect(
        this.reelAreaX + reel * (sz + this.reelSpacing) + 2,
        this.reelAreaY + row  * sz + 2,
        sz - 4, sz - 4, 8
      );
      this.overlayContainer.addChild(frame);

      const pulse = new PIXI.Graphics();
      pulse.beginFill(SCATTER_COLOR, 0.15);
      pulse.drawRoundedRect(
        this.reelAreaX + reel * (sz + this.reelSpacing) + 2,
        this.reelAreaY + row  * sz + 2,
        sz - 4, sz - 4, 8
      );
      pulse.endFill();
      this.overlayContainer.addChild(pulse);
    }
  }

  celebrateGirls() {
    if (!this.girl1 || !this.girl2) return;
    let t        = 0;
    const base1Y  = this.girl1.y;
    const base2Y  = this.girl2.y;
    const scaleX1 = this.girl1.scale.x;
    const scaleY1 = this.girl1.scale.y;
    const scaleX2 = this.girl2.scale.x;
    const scaleY2 = this.girl2.scale.y;

    const anim = (delta) => {
      t += 0.12 * delta;
      const bounce = Math.abs(Math.sin(t)) * 8;
      const grow   = 1 + Math.abs(Math.sin(t * 1.5)) * 0.02;

      this.girl1.y = base1Y - bounce;
      this.girl2.y = base2Y - bounce;
      this.girl1.scale.set(scaleX1 * grow, scaleY1 * grow);
      this.girl2.scale.set(scaleX2 * grow, scaleY2 * grow);

      if (t >= Math.PI * 3) {
        this.app.ticker.remove(anim);
        this.girl1.y = base1Y; this.girl1.scale.set(scaleX1, scaleY1);
        this.girl2.y = base2Y; this.girl2.scale.set(scaleX2, scaleY2);
      }
    };
    this.app.ticker.add(anim);
  }

  clear() {
    for (const t of this._pulseTargets) {
      if (t && !t.destroyed) { t.alpha = 1; (t.content ?? t).scale.set(1); }
    }
    destroyChildren(this.overlayContainer);
    this._pulseTargets = [];
    this._particles    = [];
    this._pulseTimer   = 0;
    this._pulsing      = false;
  }

  _flashScreen() {
    const flash = new PIXI.Graphics();
    flash.beginFill(0xFFD700, 0.25);
    drawFullScreenRect(flash, this.app.screen.width, this.app.screen.height);
    flash.endFill();
    this.overlayContainer.addChild(flash);
    let alpha = 0.25;
    const fade = (delta) => {
      // clear() puede haber destruido el destello antes de que acabe el fundido
      if (flash.destroyed) { this.app.ticker.remove(fade); return; }
      alpha -= 0.015 * delta;
      flash.alpha = Math.max(0, alpha);
      if (alpha <= 0) {
        this.app.ticker.remove(fade);
        destroyDisplayObject(flash);
      }
    };
    this.app.ticker.add(fade);
  }

  _cx(reelIndex) {
    return this.reelAreaX + reelIndex * (this.symbolSize + this.reelSpacing) + this.symbolSize / 2;
  }

  _cy(rowIndex) {
    return this.reelAreaY + rowIndex * this.symbolSize + this.symbolSize / 2;
  }

  _drawPayline(payline) {
    const glow = new PIXI.Graphics();
    glow.lineStyle(8, HIGHLIGHT_COLOR, 0.2);
    payline.forEach((row, reel) => {
      reel === 0 ? glow.moveTo(this._cx(reel), this._cy(row)) : glow.lineTo(this._cx(reel), this._cy(row));
    });
    this.overlayContainer.addChild(glow);

    const line = new PIXI.Graphics();
    line.lineStyle(3, HIGHLIGHT_COLOR, 0.95);
    payline.forEach((row, reel) => {
      reel === 0 ? line.moveTo(this._cx(reel), this._cy(row)) : line.lineTo(this._cx(reel), this._cy(row));
    });
    payline.forEach((row, reel) => {
      line.beginFill(HIGHLIGHT_COLOR, 0.4);
      line.drawCircle(this._cx(reel), this._cy(row), 10);
      line.endFill();
    });
    this.overlayContainer.addChild(line);
  }

  _highlightSymbols(payline, reels, matchCount) {
    const sz = this.symbolSize;
    for (let i = 0; i < matchCount; i++) {
      const symbol = reels[i].getSymbolAt(payline[i]);
      if (symbol) {
        const frame = new PIXI.Graphics();
        frame.lineStyle(4, HIGHLIGHT_COLOR, 1);
        frame.drawRoundedRect(
          this.reelAreaX + i * (sz + this.reelSpacing) + 2,
          this.reelAreaY + payline[i] * sz + 2,
          sz - 4, sz - 4, 8
        );
        this.overlayContainer.addChild(frame);
        this._pulseTargets.push(symbol);
      }
    }
  }

  _spawnParticles(payline, matchCount) {
    for (let i = 0; i < matchCount; i++) {
      const cx = this._cx(i);
      const cy = this._cy(payline[i]);
      for (let p = 0; p < 10; p++) {
        const particle = new PIXI.Graphics();
        const color    = Math.random() > 0.5 ? 0xFFD700 : 0xFF6600;
        particle.beginFill(color, 0.9);
        particle.drawCircle(0, 0, Math.random() * 5 + 2);
        particle.endFill();
        particle.x     = cx;
        particle.y     = cy;
        const angle    = Math.random() * Math.PI * 2;
        const speed    = Math.random() * 4 + 2;
        particle._vx   = Math.cos(angle) * speed;
        particle._vy   = Math.sin(angle) * speed - 3;
        particle._life = 1;
        this.overlayContainer.addChild(particle);
        this._particles.push(particle);
      }
    }
  }

  // delta = 1 a 60 fps: todas las velocidades están en "por frame a 60 fps"
  _update(delta) {
    if (!this._pulsing) return;
    this._pulseTimer += 0.08 * delta;
    const alpha = 0.5 + Math.abs(Math.sin(this._pulseTimer)) * 0.5;
    const scale = 1 + Math.sin(this._pulseTimer * 1.2) * 0.05;
    for (const sym of this._pulseTargets) {
      // Se escala el contenido (origen en el centro), no el contenedor posicionado
      if (sym && !sym.destroyed) { sym.alpha = alpha; (sym.content ?? sym).scale.set(scale); }
    }
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p._vy += 0.2 * delta; p.x += p._vx * delta; p.y += p._vy * delta;
      p._life -= 0.025 * delta; p.alpha = Math.max(0, p._life);
      if (p._life <= 0) {
        destroyDisplayObject(p);
        this._particles.splice(i, 1);
      }
    }
  }
}