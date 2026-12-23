// src/Dialog.js
// Base de las ventanas modales (juego responsable, historial): fondo que bloquea el
// juego, panel a la medida del contenido, título, botones y textos con el mismo estilo.
import { destroyChildren, drawFullScreenRect } from './PixiUtils.js';

export const GOLD  = 0xFFD700;
export const LILAC = 0xaaaaff;
export const GREEN = 0x66ff99;
export const RED   = 0xff7777;
export const FONT  = 'Arial';
export const BOLD  = 'Arial Black';

export class Dialog {
  constructor(app) {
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
