// src/ScaleManager.js

// Tamaño de diseño en vertical: 720 de ancho y el alto que pida la pantalla. Si
// saldría más bajo que el mínimo (tablets), se fija el alto y crece el ancho. Solo
// quedan bandas en pantallas más alargadas que el máximo.
const PORTRAIT_WIDTH      = 720;
const PORTRAIT_MIN_HEIGHT = 1150;
const PORTRAIT_MAX_HEIGHT = 1700;

/**
 * Ajusta el canvas a la ventana y elige la disposición: horizontal con el tamaño
 * de diseño, o vertical cuando la ventana es más alta que ancha.
 */
export class ScaleManager {
  /**
   * @param {PIXI.Application} app
   * @param {number}   designWidth   ancho del diseño horizontal
   * @param {number}   designHeight  alto del diseño horizontal
   * @param {function} onLayout      ({ portrait, width, height }) => void, se llama
   *                                 cuando cambian la orientación o el tamaño de diseño
   */
  constructor(app, designWidth, designHeight, onLayout) {
    this.app          = app;
    this.designWidth  = designWidth;
    this.designHeight = designHeight;
    this.onLayout     = onLayout;
    this.layout       = null;

    app.renderer.view.style.position = 'absolute';
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    const screenW  = window.innerWidth;
    const screenH  = window.innerHeight;
    if (!screenW || !screenH) return;
    const portrait = screenH > screenW;

    let width = this.designWidth, height = this.designHeight;
    if (portrait) {
      const ratio = screenH / screenW;
      height = Math.round(Math.min(PORTRAIT_MAX_HEIGHT, Math.max(PORTRAIT_MIN_HEIGHT, PORTRAIT_WIDTH * ratio)));
      width  = Math.max(PORTRAIT_WIDTH, Math.round(height / ratio));
      if (height === PORTRAIT_MAX_HEIGHT) width = PORTRAIT_WIDTH;
    }

    const prev = this.layout;
    if (!prev || prev.width !== width || prev.height !== height) {
      this.layout = { portrait, width, height };
      this.app.renderer.resize(width, height);
      this.onLayout(this.layout);
    }

    // Escala que mantiene proporciones y cabe en pantalla, centrada
    const scale = Math.min(screenW / width, screenH / height);
    const newW  = Math.floor(width  * scale);
    const newH  = Math.floor(height * scale);
    const view  = this.app.renderer.view;
    view.style.width  = `${newW}px`;
    view.style.height = `${newH}px`;
    view.style.left   = `${Math.floor((screenW - newW) / 2)}px`;
    view.style.top    = `${Math.floor((screenH - newH) / 2)}px`;
  }
}
