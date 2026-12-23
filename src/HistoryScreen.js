// src/HistoryScreen.js
// Ventana del historial de jugadas: la lista de las últimas rondas, de la más
// reciente a la más antigua, y el detalle de cada una tirada a tirada.
// Los datos vienen de GameHistory.js.
import { HISTORY_LIMIT, roundSpins, verifyRound } from './GameHistory.js';
import { SYMBOLS } from './SymbolMap.js';
import { FREE_SPINS } from './SpinEngine.js';
import { formatCredits } from './Credits.js';
import { Dialog, GOLD, LILAC, GREEN, RED, BOLD } from './Dialog.js';

const PER_PAGE = 6;
const ROW_H    = 62;
const ORANGE   = 0xffaa55;
const DIM      = 0x8888bb;

const NAMES = {
  wild: 'Wild', scatter: 'Scatter', bonus: 'Bonus', 4: 'T-Rex', 1: 'Triceratops',
  2: 'Dilophosaurus', 3: 'Plesiosaur', A: 'A', K: 'K', Q: 'Q', J: 'J', 10: '10',
};
const PATHS = Object.fromEntries(SYMBOLS.map(s => [s.id, s.path]));

const clock = time => new Date(time).toLocaleTimeString('en-GB');
const day   = time => new Date(time).toLocaleDateString('en-GB');

export class HistoryScreen extends Dialog {
  /** @param {object} game  getRounds(): rondas, de la más reciente a la más antigua */
  constructor(app, game) {
    super(app);
    this.game = game;
    this.page = 0;
  }

  open() {
    this.page = 0;
    this._list();
  }

  // ── LISTA ─────────────────────────────────────────────────

  _list() {
    this._show(() => {
      const { body, w } = this._window('GAME HISTORY', true);
      const rounds = this.game.getRounds();
      if (rounds.length === 0) {
        body.addChild(this._text('No rounds played yet.', w / 2, 10, { size: 22, color: 0xffffff, anchor: [0.5, 0] }));
        return 60;
      }

      const pages = Math.ceil(rounds.length / PER_PAGE);
      this.page   = Math.min(this.page, pages - 1);
      const cols  = [0, 0.3 * w, 0.52 * w, w - 40];   // ronda · apuesta · premio · saldo (alineado a la derecha)

      let y = 0;
      [['ROUND', 0], ['BET', 1], ['WIN', 2], ['BALANCE', 3]].forEach(([label, c]) =>
        body.addChild(this._text(label, cols[c] + (c === 0 ? 16 : 0), y, { font: BOLD, size: 14, color: DIM, anchor: [c === 3 ? 1 : 0, 0] })));
      y += 28;

      for (const round of rounds.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE)) {
        body.addChild(this._row(round, y, w, cols));
        y += ROW_H + 8;
      }

      y += 10;
      if (pages > 1) {
        const go = page => () => { this.page = page; this.view(); };
        const prev = this._button('◀', w / 2 - 110, y + 22, 44, go(this.page - 1), LILAC);
        const next = this._button('▶', w / 2 + 110, y + 22, 44, go(this.page + 1), LILAC);
        prev.name = 'historyPrev';
        next.name = 'historyNext';
        if (this.page === 0)         { prev.alpha = 0.3; prev.eventMode = 'none'; }
        if (this.page === pages - 1) { next.alpha = 0.3; next.eventMode = 'none'; }
        body.addChild(prev, next,
          this._text(`${this.page + 1} / ${pages}`, w / 2, y + 22, { font: BOLD, size: 18, color: 0xffffff, anchor: [0.5, 0.5] }));
        y += 58;
      }

      const note = this._text(`The last ${HISTORY_LIMIT} rounds played on this device.`,
        w / 2, y, { size: 15, color: DIM, wrap: w, anchor: [0.5, 0], align: 'center' });
      body.addChild(note);
      return note.y + note.height;
    });
  }

  /** Una ronda: número y hora, apuesta, premio (con lo que activó) y saldo final. */
  _row(round, y, w, cols) {
    const row = new PIXI.Container();
    row.position.set(0, y);
    row.name = `round-${round.id}`;
    row.eventMode = 'static';
    row.cursor    = 'pointer';
    row.on('pointerdown', () => this._detail(round));
    row.on('pointerover', () => { bg.tint = 0xccccff; });
    row.on('pointerout',  () => { bg.tint = 0xffffff; });

    const bg = new PIXI.Graphics();
    bg.beginFill(0x1e1e3f, 0.8);
    bg.drawRoundedRect(0, 0, w, ROW_H, 10);
    bg.endFill();
    row.addChild(bg);

    const top = 10, bottom = 36;
    const features = [round.base.bonus && 'BONUS GAME', round.base.freeSpins && 'FREE SPINS'].filter(Boolean).join(' · ');
    row.addChild(
      this._text(`#${round.id}`, cols[0] + 16, top, { font: BOLD, size: 18, color: GOLD }),
      this._text(`${day(round.time)}  ${clock(round.time)}`, cols[0] + 16, bottom, { size: 14, color: DIM }),
      this._text(formatCredits(round.bet), cols[1], top, { font: BOLD, size: 18, color: 0xffffff }),
      this._text(formatCredits(round.totalWin), cols[2], top, { font: BOLD, size: 18, color: round.totalWin > 0 ? GREEN : 0xffffff }),
      this._text(formatCredits(round.balanceAfter), cols[3], top, { font: BOLD, size: 18, color: 0xffffff, anchor: [1, 0] }),
    );
    if (features) row.addChild(this._text(features, cols[2], bottom, { font: BOLD, size: 12, color: ORANGE }));
    row.addChild(this._text('▶', w - 14, ROW_H / 2, { size: 14, color: LILAC, anchor: [1, 0.5] }));
    return row;
  }

  // ── DETALLE ───────────────────────────────────────────────

  /** Una ronda, tirada a tirada: símbolos, paradas y premios. */
  _detail(round, index = 0) {
    this._show(() => {
      const { body, w } = this._window(`ROUND #${round.id}`, true);
      const back = this._button('◀', 46, 46, 56, () => this._list(), LILAC);
      back.name = 'historyBack';
      this._panel.panel.addChild(back);

      const summary = `${day(round.time)}  ${clock(round.time)}   ·   BET ${formatCredits(round.bet)}   ·   ` +
        `WIN ${formatCredits(round.totalWin)}   ·   BALANCE ${formatCredits(round.balanceBefore)} → ${formatCredits(round.balanceAfter)}`;
      const head = this._text(summary, w / 2, 0, { size: 16, color: 0xdcdcf0, wrap: w, anchor: [0.5, 0], align: 'center' });
      body.addChild(head);
      let y = head.height + 10;

      // Comprobación: la ronda se vuelve a calcular desde las paradas con el motor del juego
      const check = verifyRound(round);
      const [mark, color] = !check.ok     ? [`✗  DOES NOT MATCH: ${check.problems[0]}`, RED]
                          : check.forced  ? ['✓  CHECKED against the recorded symbols (forced in debug mode)', LILAC]
                          :                 ['✓  VERIFIED: every spin recalculated from its reel stops', GREEN];
      const badge = this._text(mark, w / 2, y, { font: BOLD, size: 14, color, wrap: w, anchor: [0.5, 0], align: 'center' });
      badge.name = check.ok ? 'verified' : 'mismatch';
      body.addChild(badge);
      y += badge.height + 16;

      // Tirada que se ve, con ◀ ▶ para recorrer la ronda
      const spins = roundSpins(round);
      const { kind, number, of, spin, result } = spins[index];
      const label = kind === 'base'  ? 'PAID SPIN'
                  : kind === 'bonus' ? `BONUS GAME  ${number}/${of}  ·  ×${result.multiplier}`
                  :                    `FREE SPIN  ${number}/${of}  ·  ×${result.multiplier}`;
      const go = i => () => this._detail(round, i);
      const prev = this._button('◀', 22, y + 22, 44, go(index - 1), LILAC);
      const next = this._button('▶', w - 22, y + 22, 44, go(index + 1), LILAC);
      prev.name = 'spinPrev';
      next.name = 'spinNext';
      if (index === 0)                { prev.alpha = 0.3; prev.eventMode = 'none'; }
      if (index === spins.length - 1) { next.alpha = 0.3; next.eventMode = 'none'; }
      body.addChild(prev, next,
        this._text(label, w / 2, y + 12, { font: BOLD, size: 18, color: kind === 'base' ? GOLD : ORANGE, anchor: [0.5, 0.5] }),
        this._text(`spin ${index + 1} of ${spins.length}`, w / 2, y + 36, { size: 13, color: DIM, anchor: [0.5, 0.5] }));
      y += 60;

      y = this._grid(body, w, y, spin.matrix, this._highlights(kind, result)) + 12;
      body.addChild(this._text(spin.stops ? `Reel stops: ${spin.stops.join('  ·  ')}` : 'Forced in debug mode: no reel stops',
        w / 2, y, { size: 14, color: DIM, anchor: [0.5, 0] }));
      y += 30;

      const lines = this._describe(kind, result);
      if (lines.length === 0) lines.push(['No win', null]);
      for (const [text, amount] of lines) {
        body.addChild(this._text(text, 8, y, { size: 17, color: 0xdcdcf0 }));
        if (amount !== null) body.addChild(this._text(amount, w - 8, y, { font: BOLD, size: 17, color: GREEN, anchor: [1, 0] }));
        y += 26;
      }
      y += 6;
      body.addChild(
        this._text('SPIN WIN', 8, y, { font: BOLD, size: 17, color: LILAC }),
        this._text(formatCredits(spin.win), w - 8, y, { font: BOLD, size: 17, color: spin.win > 0 ? GREEN : 0xffffff, anchor: [1, 0] }));
      return y + 26;
    });
  }

  /** Posiciones que se marcan: premios de línea y Scatter (dorado), Bonus (naranja). */
  _highlights(kind, result) {
    const marks = new Map();
    for (const win of result.wins) {
      win.payline.slice(0, win.matchCount).forEach((row, reel) => marks.set(`${reel},${row}`, GOLD));
    }
    for (const { reel, row } of result.scatter?.positions ?? []) marks.set(`${reel},${row}`, GOLD);
    const bonuses = kind === 'bonus' ? result.bonuses : result.bonus?.positions ?? [];
    for (const { reel, row } of bonuses) marks.set(`${reel},${row}`, ORANGE);
    return marks;
  }

  /** Cuadrícula de símbolos; lo que no se marca queda atenuado. Devuelve la 'y' final. */
  _grid(parent, w, y, matrix, marks) {
    const gap  = 6;
    const cell = Math.min(this.layout.portrait ? 112 : 84, (w - 4 * gap) / 5);   // en vertical sobra ancho
    const left = (w - (matrix.length * cell + (matrix.length - 1) * gap)) / 2;
    matrix.forEach((col, reel) => col.forEach((id, row) => {
      const x = left + reel * (cell + gap), cy = y + row * (cell + gap);
      const color = marks.get(`${reel},${row}`);
      const bg = new PIXI.Graphics();
      bg.beginFill(0x0d0d1a, 0.9);
      if (color) bg.lineStyle(3, color);
      bg.drawRoundedRect(x, cy, cell, cell, 8);
      bg.endFill();
      const sprite = PIXI.Sprite.from(PATHS[id]);
      sprite.anchor.set(0.5);
      sprite.position.set(x + cell / 2, cy + cell / 2);
      sprite.scale.set((cell * 0.88) / Math.max(sprite.texture.width, sprite.texture.height, 1));
      sprite.alpha = marks.size === 0 || color ? 1 : 0.4;
      parent.addChild(bg, sprite);
    }));
    return y + matrix[0].length * (cell + gap) - gap;
  }

  /** Qué pagó y qué activó la tirada, en líneas de texto con su importe. */
  _describe(kind, result) {
    const m = result.multiplier;
    const amount = payout => (m > 1 ? `${formatCredits(payout)} × ${m} = ${formatCredits(payout * m)}` : formatCredits(payout));
    const lines = result.wins.map(win =>
      [`Line ${win.paylineIndex + 1}  ·  ${NAMES[win.symbolId]} ×${win.matchCount}`, amount(win.payout)]);
    if (result.scatter) lines.push([`${result.scatter.count} Scatter`, amount(result.scatter.payout)]);
    if (kind === 'bonus' && result.bonuses.length > 0) lines.push([`${result.bonuses.length} Bonus  →  multiplier +${result.bonuses.length}`, null]);
    if (result.bonus)     lines.push([`${result.bonus.count} Bonus  →  Bonus Game`, null]);
    if (result.freeSpins) lines.push([`${result.scatter.count} Scatter  →  ${FREE_SPINS} free spins`, null]);
    return lines;
  }
}
