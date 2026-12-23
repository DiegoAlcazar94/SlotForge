// src/InfoScreen.js
import { SYMBOLS, RTP_PERCENT } from './SymbolMap.js';
import { PAYLINES } from './WinChecker.js';
import { WIN_TIERS } from './BigWinScreen.js';
import { BONUS_SYMBOLS, BONUS_PAYLINES, BONUS_REELS, BONUS_SPINS } from './BonusGameRules.js';
import { formatCredits } from './Credits.js';
import { destroyChildren, drawFullScreenRect } from './PixiUtils.js';

const GOLD  = 0xFFD700;
const LILAC = 0xaaaaff;
const FONT  = 'Arial';
const BOLD  = 'Arial Black';

const symbol = id => SYMBOLS.find(s => s.id === id);

/**
 * Ventana de información con varias páginas. Los premios, las líneas y los
 * umbrales se leen de los módulos del juego, así que no pueden quedar desfasados.
 */
export class InfoScreen {
  /**
   * @param {object} game  datos que no están en otros módulos:
   *   reels, rows, autoOptions, freeSpins, multiplier y getBet() (apuesta actual)
   */
  constructor(app, game) {
    this.game   = game;
    this.page   = 0;
    this.layout = { portrait: false, width: app.screen.width, height: app.screen.height };
    this.pages  = [
      ['HOW TO PLAY',          this._pageHowTo],
      ['SPECIAL SYMBOLS',      this._pageSpecials],
      ['PAYTABLE',             this._pagePaytable],
      ['PAYLINES',             this._pagePaylines],
      ['BONUS GAME',           this._pageBonusGame],
      ['FREE SPINS & BIG WINS', this._pageFeatures],
      ['RESPONSIBLE GAMING',   this._pageResponsible],
    ];

    this.container = new PIXI.Container();
    this.container.visible = false;
    app.stage.addChild(this.container);

    window.addEventListener('keydown', e => {
      if (!this.isOpen()) return;
      if (e.key === 'Escape')     this.close();
      if (e.key === 'ArrowLeft')  this.go(this.page - 1);
      if (e.key === 'ArrowRight') this.go(this.page + 1);
    });
  }

  isOpen() { return this.container.visible; }

  open() {
    this.page = 0;
    this.container.visible = true;
    this._build();
  }

  close() {
    this.container.visible = false;
    destroyChildren(this.container);
  }

  go(page) {
    const n = this.pages.length;
    this.page = (page + n) % n;
    this._build();
  }

  /** Se llama al girar la pantalla: si está abierta, se vuelve a montar. */
  setLayout(layout) {
    this.layout = layout;
    if (this.isOpen()) this._build();
  }

  // ── VENTANA ───────────────────────────────────────────────

  _build() {
    destroyChildren(this.container);
    const { portrait, width: W, height: H } = this.layout;
    this.fs = portrait ? 29 : 22;                       // tamaño de letra base

    const backdrop = new PIXI.Graphics();
    backdrop.beginFill(0x000000, 0.75);
    drawFullScreenRect(backdrop, W, H);
    backdrop.endFill();
    backdrop.eventMode = 'static';                      // bloquea el juego de debajo
    backdrop.on('pointerdown', () => this.close());     // tocar fuera cierra
    this.container.addChild(backdrop);

    const w = portrait ? Math.min(W - 32, 780) : 1080;
    const h = portrait ? Math.min(H - 60, 1180) : 700;
    const panel = new PIXI.Container();
    panel.position.set((W - w) / 2, (H - h) / 2);
    this.container.addChild(panel);

    const bg = new PIXI.Graphics();
    bg.beginFill(0x12121f, 0.98);
    bg.lineStyle(3, GOLD, 0.8);
    bg.drawRoundedRect(0, 0, w, h, 22);
    bg.endFill();
    bg.eventMode = 'static';                            // los toques dentro no cierran
    panel.addChild(bg);

    const [title, buildPage] = this.pages[this.page];
    panel.addChild(this._text(title, w / 2, 48, { font: BOLD, size: portrait ? 32 : 30, color: GOLD, anchor: [0.5, 0.5] }));
    this.closeBtn = this._button('✕', w - 46, 46, 56, () => this.close());
    panel.addChild(this.closeBtn);

    // Contenido: centrado en el hueco y reducido si no cabe
    const pad = portrait ? 34 : 50, top = 96, bottom = 96;
    const content = new PIXI.Container();
    const height  = buildPage.call(this, content, w - 2 * pad, portrait);
    const space   = h - top - bottom;
    const scale   = Math.min(1, space / height);
    content.scale.set(scale);
    content.x = pad + (w - 2 * pad) * (1 - scale) / 2;
    content.y = top + (space - height * scale) / 2;
    panel.addChild(content);

    // Pie: flechas y puntos de página
    const footY = h - 50;
    this.prevBtn = this._button('◀', w / 2 - 170, footY, 64, () => this.go(this.page - 1));
    this.nextBtn = this._button('▶', w / 2 + 170, footY, 64, () => this.go(this.page + 1));
    panel.addChild(this.prevBtn, this.nextBtn);
    const dots = new PIXI.Graphics();
    this.pages.forEach((_, i) => {
      dots.beginFill(i === this.page ? GOLD : 0x55557a);
      dots.drawCircle(w / 2 + (i - (this.pages.length - 1) / 2) * 34, footY, i === this.page ? 8 : 6);
      dots.endFill();
    });
    panel.addChild(dots);
  }

  _button(label, x, y, size, onPress) {
    const btn = new PIXI.Container();
    btn.position.set(x, y);
    btn.interactive = true;
    btn.cursor      = 'pointer';
    const bg = new PIXI.Graphics();
    bg.beginFill(0x1e1e3f);
    bg.lineStyle(2, 0x5555cc);
    bg.drawRoundedRect(-size / 2, -size / 2, size, size, 12);
    bg.endFill();
    btn.addChild(bg, this._text(label, 0, 0, { font: BOLD, size: size * 0.42, color: LILAC, anchor: [0.5, 0.5] }));
    btn.on('pointerdown', onPress);
    return btn;
  }

  _text(str, x, y, { font = FONT, size = this.fs, color = 0xdcdcf0, wrap = 0, anchor = [0, 0], align = 'left' } = {}) {
    const txt = new PIXI.Text(str, {
      fontFamily: font, fontSize: size, fill: color, align,
      wordWrap: wrap > 0, wordWrapWidth: wrap || 100, lineHeight: Math.round(size * 1.35),
    });
    txt.anchor.set(...anchor);
    txt.position.set(x, y);
    return txt;
  }

  _image(path, cx, cy, maxW, maxH = maxW) {
    const img = PIXI.Sprite.from(path);
    img.anchor.set(0.5);
    img.scale.set(Math.min(maxW / img.texture.width, maxH / img.texture.height));
    img.position.set(cx, cy);
    return img;
  }

  // Título dorado y párrafo; devuelve la 'y' en la que acaba
  _block(parent, heading, body, x, y, wrap) {
    const h = this._text(heading, x, y, { font: BOLD, size: this.fs, color: LILAC });
    const b = this._text(body, x, y + h.height + 2, { wrap });
    parent.addChild(h, b);
    return b.y + b.height;
  }

  // ── PÁGINAS ───────────────────────────────────────────────
  // Cada una dibuja en 'c' con ancho 'w' y devuelve el alto que ocupa.

  _pageHowTo(c, w) {
    const { reels, rows, autoOptions } = this.game;
    const last = autoOptions[autoOptions.length - 1];
    const blocks = [
      ['REELS',    `${reels} reels with ${rows} rows each: every spin shows ${reels * rows} symbols.`],
      ['WINNING',  `Land 3 or more matching symbols in a row on a payline, starting from the left reel. There are ${PAYLINES.length} paylines, always active, and wins on different lines add up.`],
      ['BET',      `Use − and + to choose it. It is the total cost of the spin, shared equally between the ${PAYLINES.length} lines.`],
      ['AUTO',     `Plays ${autoOptions.slice(0, -1).join(', ')} or ${last} spins in a row. Choose how many with the arrows. Press AUTO again to stop.`],
      ['FREE DEMO · 18+', 'Play money only: credits have no cash value and cannot be bought, won or cashed out. For adults aged 18 or over, for entertainment only.'],
    ];
    let y = 0;
    for (const [heading, body] of blocks) y = this._block(c, heading, body, 0, y, w) + this.fs;
    return y - this.fs;
  }

  _pageSpecials(c, w) {
    const { freeSpins, multiplier } = this.game;
    const s = symbol('scatter').payout;
    const items = [
      ['wild',    'WILD',    'Replaces any symbol on a line, except Scatter and Bonus. 3 or more Wilds in a row also pay a prize of their own.'],
      ['scatter', 'SCATTER', `Pays in any position, no line needed: 3, 4 or 5 of them pay ${s[3]}×, ${s[4]}× or ${s[5]}× your total bet. They also start ${freeSpins} free spins, with every win multiplied by ${multiplier}.`],
      ['bonus',   'BONUS',   `3 or more in any position open the Bonus Game: ${BONUS_SPINS} spins on ${BONUS_REELS} reels, with a multiplier that keeps growing.`],
    ];
    const size = 130, gap = 30;
    let y = 0;
    for (const [id, name, body] of items) {
      c.addChild(this._image(symbol(id).path, size / 2, y + size / 2, size));
      const end = this._block(c, name, body, size + gap, y, w - size - gap);
      y = Math.max(y + size, end) + 34;
    }
    return y - 34;
  }

  _pagePaytable(c, w, portrait) {
    const bet   = this.game.getBet();
    const intro = this._text(`Credits for each winning line with your current bet of ${bet}`, w / 2, 0,
      { wrap: w, anchor: [0.5, 0], align: 'center' });
    c.addChild(intro);

    const list  = SYMBOLS.filter(s => s.payout && s.id !== 'scatter');
    const cols  = portrait ? 2 : 5, gap = 14;
    const cardW = (w - gap * (cols - 1)) / cols;
    const cardH = portrait ? 138 : 200;
    const top   = intro.height + 20;
    list.forEach((sym, i) => {
      const x = (i % cols) * (cardW + gap), y = top + Math.floor(i / cols) * (cardH + gap);
      const card = new PIXI.Graphics();
      card.beginFill(0x1e1e3f, 0.8);
      card.drawRoundedRect(x, y, cardW, cardH, 12);
      card.endFill();
      c.addChild(card);

      // Vertical: imagen a la izquierda; horizontal: imagen arriba
      const img = portrait ? 92 : 78;
      c.addChild(portrait ? this._image(sym.path, x + 62, y + cardH / 2, img)
                          : this._image(sym.path, x + cardW / 2, y + 52, img));
      [5, 4, 3].forEach((count, row) => {
        const ty = portrait ? y + 18 + row * 36 : y + 101 + row * 30;
        const x1 = portrait ? x + 128 : x + 24;
        c.addChild(
          this._text(`${count}×`, x1, ty, { size: 21, color: LILAC }),
          this._text(formatCredits(sym.payout[count] * bet / PAYLINES.length), x + cardW - 18, ty,
            { font: BOLD, size: 20, color: 0xffffff, anchor: [1, 0] }),
        );
      });
    });
    const rows = Math.ceil(list.length / cols);
    return top + rows * cardH + (rows - 1) * gap;
  }

  _pagePaylines(c, w, portrait) {
    const { reels, rows } = this.game;
    const intro = this._text(`All ${PAYLINES.length} lines play on every spin and pay from left to right`, w / 2, 0,
      { wrap: w, anchor: [0.5, 0], align: 'center' });
    c.addChild(intro);

    const cols = 3, cell = portrait ? 33 : 34, rowGap = portrait ? 60 : 22;
    const gridW = cell * reels, gridH = cell * rows;
    const colW  = w / cols, top = intro.height + 26;
    PAYLINES.forEach((line, i) => {
      const x = (i % cols) * colW + (colW - gridW) / 2 + 12;
      const y = top + Math.floor(i / cols) * (gridH + rowGap);
      const g = new PIXI.Graphics();
      line.forEach((winRow, reel) => {
        for (let row = 0; row < rows; row++) {
          g.beginFill(row === winRow ? GOLD : 0x2a2a4a);
          g.drawRoundedRect(x + reel * cell, y + row * cell, cell - 4, cell - 4, 5);
          g.endFill();
        }
      });
      c.addChild(g, this._text(`${i + 1}`, x - 12, y + gridH / 2 - 2, { font: BOLD, size: 22, color: LILAC, anchor: [1, 0.5] }));
    });
    const n = Math.ceil(PAYLINES.length / cols);
    return top + n * gridH + (n - 1) * rowGap;
  }

  _pageBonusGame(c, w, portrait) {
    const bet = this.game.getBet();
    let y = this._block(c, 'HOW IT WORKS',
      `${BONUS_SPINS} spins at no cost on ${BONUS_REELS} reels, with the bet of the spin that opened it. Match ${BONUS_REELS} symbols on any of its ${BONUS_PAYLINES.length} lines: 3 horizontal and 2 diagonal. Wild replaces any dinosaur.`, 0, 0, w) + this.fs;
    y = this._block(c, 'MULTIPLIER',
      'It starts at 1×. Every Bonus symbol that lands adds 1, and it stays up until the end of the game.', 0, y, w) + this.fs;
    const intro = this._text(`Credits for each line at 1× with your current bet of ${bet}`, w / 2, y,
      { wrap: w, anchor: [0.5, 0], align: 'center' });
    c.addChild(intro);
    y += intro.height + 16;

    const list = BONUS_SYMBOLS.filter(s => s.payout), colW = w / list.length, img = portrait ? 100 : 110;
    list.forEach((sym, i) => {
      const cx = colW * (i + 0.5);
      c.addChild(
        this._image(sym.path, cx, y + img / 2, img),
        this._text(formatCredits(sym.payout[BONUS_REELS] * bet / BONUS_PAYLINES.length), cx, y + img + 8,
          { font: BOLD, size: 22, color: 0xffffff, anchor: [0.5, 0] }),
      );
    });
    return y + img + 40;
  }

  _pageResponsible(c, w) {
    const blocks = [
      ['SESSION',       'The bar at the top shows how long you have been playing and your net result (won minus staked). Tap it to open the responsible gaming settings or end the session.'],
      ['TIME REMINDER', 'Every 15, 30 or 60 minutes the game stops before the next paid spin and shows your session so far.'],
      ['LOSS LIMIT',    'No paid spin can take your session losses past the limit you set. During a session it can only be lowered.'],
      ['AUTO',          'Autoplay stops by itself after a win of the size you choose, when the balance runs out or when the next spin would pass the loss limit.'],
      ['GAME HISTORY',  'The clock button next to the i button lists your last 50 rounds. Open one to see every spin, its reel stops and its wins, recalculated to check they match.'],
      ['STRICT MODE',   'Add ?market=strict to the address to play with stricter rules, based on UK slot design rules: no autoplay and at least 2.5 seconds between spins.'],
    ];
    let y = 0;
    for (const [heading, body] of blocks) y = this._block(c, heading, body, 0, y, w) + this.fs * 0.8;
    return y - this.fs * 0.8;
  }

  _pageFeatures(c, w) {
    const { freeSpins, multiplier } = this.game;
    let y = this._block(c, 'FREE SPINS',
      `${freeSpins} spins at no cost, with every win multiplied by ${multiplier}. They start with 3 or more Scatters and use the bet of that spin. They cannot start another bonus.`, 0, 0, w) + this.fs;
    y = this._block(c, 'BIG WINS', 'A spin that pays many times your bet gets its own celebration:', 0, y, w) + 14;

    const tiers = [...WIN_TIERS].reverse(), colW = w / tiers.length, imgH = 130;
    tiers.forEach((tier, i) => {
      const cx = colW * (i + 0.5);
      c.addChild(
        this._image(tier.imagePath, cx, y + imgH / 2, colW - 24, imgH),
        this._text(`from ${tier.threshold}× bet`, cx, y + imgH + 8, { font: BOLD, size: 20, color: GOLD, anchor: [0.5, 0] }),
      );
    });
    y += imgH + 36 + this.fs;
    return this._block(c, 'RETURN TO PLAYER',
      `About ${RTP_PERCENT}% in the long run. Every spin is random and independent of the previous ones.`, 0, y, w);
  }
}
