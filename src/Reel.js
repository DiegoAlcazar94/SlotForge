// src/Reel.js
import { randomInt } from './Rng.js';

// Tiempos expresados en "frames a 60 fps": se multiplican por el delta del
// ticker (1 a 60 fps, 0.5 a 120 fps), así el giro dura igual en cualquier pantalla.
const SPIN_DURATION = 130;  // fase a velocidad constante (~2,2 s); después frena ~0,8 s
const SPIN_SPEED    = 14;   // px por frame a 60 fps
const EPS           = 0.01; // tolerancia de coma flotante para "el primer símbolo ha bajado"

export class Reel {
  /** @param {object[]} strip  tira del carrete (ReelStrips.js): la recorre en bucle */
  constructor(app, strip, x, y, symbolSize, height, rows, parent = app.stage) {
    this.app        = app;
    this.strip      = strip;
    this.cursor     = randomInt(strip.length);   // posición de la tira en la fila de arriba
    this.rows       = rows;
    this.symbolSize = symbolSize;   // ← ahora usa el valor pasado desde main.js
    this.spinning   = false;
    this.phase      = 'idle'; // 'spin' (velocidad constante) → 'stop' (frenada) → 'idle'
    this.elapsed    = 0;      // tiempo de giro, en frames a 60 fps
    this.onComplete = null;
    this.target     = null;   // dónde parar: { stop } posición de la tira, o { symbols } (modo debug)

    this.container   = new PIXI.Container();
    this.container.x = x;
    this.container.y = y;
    parent.addChild(this.container);

    const mask = new PIXI.Graphics();
    mask.beginFill(0xFFFFFF);
    mask.drawRect(x, y, symbolSize, height);
    mask.endFill();
    this.container.mask = mask;
    parent.addChild(mask);

    this.symbols = [];
    for (let i = 0; i < rows + 1; i++) {
      const sym = this._createSymbol(this._stripAt(this.cursor + i), i);
      this.symbols.push(sym);
    }

    app.ticker.add((delta) => this._update(delta));
  }

  _createSymbol(data, rowIndex) {
    const sz        = this.symbolSize;
    const container = new PIXI.Container();
    container.y     = rowIndex * sz;
    container.symbolData = data;

    // Contenido con el origen en el centro de la celda: así el pulso de premio
    // (WinAnimator) escala el símbolo en su sitio en vez de desde la esquina.
    const content = new PIXI.Container();
    content.pivot.set(sz / 2, sz / 2);
    content.position.set(sz / 2, sz / 2);
    container.addChild(content);
    container.content = content;

    const glow = new PIXI.Graphics();
    glow.beginFill(0xFFD700, 0.08);
    glow.drawRoundedRect(5, 5, sz - 10, sz - 10, 8);
    glow.endFill();
    content.addChild(glow);

    const sprite  = PIXI.Sprite.from(data.path);
    sprite.width  = sz - 6;
    sprite.height = sz - 6;
    sprite.x      = 3;
    sprite.y      = 3;
    content.addChild(sprite);

    this.container.addChild(container);
    return container;
  }

  _stripAt(position) {
    const n = this.strip.length;
    return this.strip[((position % n) + n) % n];
  }

  /**
   * @param {object|null} target  { stop }: posición de la tira que quedará arriba;
   *                              { symbols }: símbolos de arriba abajo (modo debug);
   *                              null: una posición al azar
   */
  spin(onComplete = null, target = null) {
    if (this.spinning) return;
    this.spinning   = true;
    this.phase      = 'spin';
    this.elapsed    = 0;
    this.onComplete = onComplete;
    this.target     = target ?? { stop: randomInt(this.strip.length) };
  }

  _update(delta) {
    if (!this.spinning) return;

    if (this.phase === 'spin') {
      this.elapsed += delta;
      this._move(SPIN_SPEED * delta);
      if (this.elapsed >= SPIN_DURATION) this._beginStop();
      return;
    }

    // Frenada ease-out cuadrática: arranca a SPIN_SPEED y llega a 0 justo en la cuadrícula
    this.stopT = Math.min(1, this.stopT + delta / this.stopFrames);
    const progress = 1 - (1 - this.stopT) ** 2;
    const target   = this.stopDistance * progress;
    this._move(target - this.stopMoved);
    this.stopMoved = target;

    if (this.stopT >= 1) {
      this.spinning = false;
      this.phase    = 'idle';
      this.target   = null;
      this._snapToGrid();   // corrige solo errores de coma flotante (< EPS)
      if (this.onComplete) this.onComplete();
    }
  }

  // Al acabar la fase constante se calcula cuánto falta para que la tira quede
  // alineada después de que entren `rows` símbolos nuevos. Esos símbolos son
  // exactamente los que quedarán visibles: la tira se coloca para que lleguen los
  // de la parada (se ven llegar, en vez de cambiar de golpe al parar).
  _beginStop() {
    this.phase        = 'stop';
    this.stopDistance = -this.symbols[0].y + this.rows * this.symbolSize;
    // Con ease-out cuadrático la velocidad inicial es 2·D/T: se elige T para que sea SPIN_SPEED
    this.stopFrames   = 2 * this.stopDistance / SPIN_SPEED;
    this.stopT        = 0;
    this.stopMoved    = 0;
    this.stopEntered  = 0;
    // al entrar 'rows' símbolos más, el de arriba será el de la parada
    if (this.target.stop !== undefined) this.cursor = this.target.stop + this.rows;
  }

  _move(dy) {
    for (const sym of this.symbols) sym.y += dy;
    // En cuanto el primer símbolo baja, entra uno nuevo por arriba (nunca queda hueco).
    // while: con un delta grande puede avanzar más de un símbolo en un frame.
    while (this.symbols[0].y > EPS) this._recycle();
  }

  _recycle() {
    // Entra por arriba el símbolo anterior de la tira
    this.cursor = (this.cursor - 1 + this.strip.length) % this.strip.length;
    let data = this.strip[this.cursor];
    if (this.phase === 'stop' && this.target.symbols) {
      // 1º en entrar → fila de abajo, 2º → fila central, 3º → fila de arriba
      this.stopEntered++;
      const row = this.rows - this.stopEntered;
      if (row >= 0) data = this.target.symbols[row];
    }
    const recycled = this.symbols.pop();   // el de abajo ya está fuera de la ventana
    recycled.destroy({ children: true });

    const newSym = this._createSymbol(data, 0);
    newSym.y     = this.symbols[0].y - this.symbolSize;
    this.symbols.unshift(newSym);
  }

  _snapToGrid() {
    const sz = this.symbolSize;
    for (let i = 0; i < this.symbols.length; i++) {
      this.symbols[i].y = i * sz;
    }
  }

  getVisibleSymbols() {
    return this.symbols.slice(0, this.rows).map(s => s.symbolData);
  }

  getSymbolAt(rowIndex) {
    return this.symbols[rowIndex] ?? null;
  }
}