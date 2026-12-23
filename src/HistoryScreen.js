// src/HistoryScreen.js
// Ventana del historial de jugadas: la lista de las últimas rondas, de la más
// reciente a la más antigua. Los datos vienen de GameHistory.js.
import { HISTORY_LIMIT } from './GameHistory.js';
import { formatCredits } from './Credits.js';
import { Dialog, GOLD, LILAC, GREEN, BOLD } from './Dialog.js';

const PER_PAGE = 6;
const ROW_H    = 62;
const ORANGE   = 0xffaa55;
const DIM      = 0x8888bb;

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
    return row;
  }
}
