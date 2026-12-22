// src/SessionBar.js
// Barra con el tiempo de sesión y el resultado neto, siempre a la vista: queda por
// encima de todas las pantallas (también del minijuego y del Big Win).
import { formatDuration } from './Session.js';
import { formatCredits } from './Credits.js';

const H     = 30;
const GREEN = 0x66ff99;
const RED   = 0xff7777;

export class SessionBar {
  constructor(app, session) {
    this.session   = session;
    this.container = new PIXI.Container();

    this.bg = new PIXI.Graphics();
    const style = { fontFamily: 'Arial Black', fontSize: 12, letterSpacing: 1 };
    this.timeText = new PIXI.Text('', { ...style, fill: 0xFFFFFF });
    this.netLabel = new PIXI.Text('NET', { ...style, fill: 0x9999cc });
    this.netText  = new PIXI.Text('', { ...style, fill: 0xFFFFFF });
    for (const t of [this.timeText, this.netLabel, this.netText]) t.y = 8;
    this.container.addChild(this.bg, this.timeText, this.netLabel, this.netText);

    this._shown = null;
    this.align  = 'left';   // 'right': la posición es el borde derecho (vertical)
    app.ticker.add(() => this.refresh());
    this.refresh();
  }

  get width() { return this._width; }

  /** 'left' o 'right': qué borde de la barra queda en su posición. */
  setAlign(align) {
    this.align = align;
    this.container.pivot.x = align === 'right' ? this._width : 0;
  }

  /** Redibuja solo si ha cambiado algo (el texto se pasa a textura cada vez). */
  refresh() {
    const time = `⏱ ${formatDuration(this.session.elapsedMs)}`;
    const net  = this.session.net;
    const key  = `${time}|${net}`;
    if (key === this._shown) return;
    this._shown = key;

    this.timeText.text = time;
    this.netText.text  = `${net > 0 ? '+' : ''}${formatCredits(net)}`;
    this.netText.style.fill = net > 0 ? GREEN : net < 0 ? RED : 0xFFFFFF;

    // Ancho fijo para el reloj: así la barra no baila cada segundo
    this.timeText.x = 12;
    this.netLabel.x = 12 + Math.max(this.timeText.width, 66) + 16;
    this.netText.x  = this.netLabel.x + this.netLabel.width + 8;
    const w = this.netText.x + Math.max(this.netText.width, 40) + 12;
    if (w !== this._width) {
      this._width = w;
      this.bg.clear();
      this.bg.beginFill(0x000000, 0.55);
      this.bg.lineStyle(1, 0x5555cc, 0.9);
      this.bg.drawRoundedRect(0, 0, w, H, H / 2);
      this.bg.endFill();
      this.setAlign(this.align);   // alineada a la derecha, crece hacia la izquierda
    }
  }
}
