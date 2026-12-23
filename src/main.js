// src/main.js
import { SYMBOLS } from './SymbolMap.js';
import { BASE_STRIPS } from './ReelStrips.js';
import { Reel } from './Reel.js';
import { spinBaseGame, evaluateBaseGame } from './SpinEngine.js';
import { WinAnimator } from './WinAnimator.js';
import { SoundManager } from './SoundManager.js';
import { ScaleManager } from './ScaleManager.js';
import { LoadingScreen } from './LoadingScreen.js';
import { loadTextures } from './AssetLoader.js';
import { StartScreen } from './StartScreen.js';
import { FreeSpinsManager } from './FreeSpinsManager.js';
import { BigWinScreen, WIN_TIERS } from './BigWinScreen.js';
import { BonusGame } from './BonusGame.js';
import { InfoScreen } from './InfoScreen.js';
import { Session } from './Session.js';
import { SessionBar } from './SessionBar.js';
import { normalizeSettings, realityCheckDue, wouldExceedLossLimit, shouldStopAutoOnWin } from './ResponsibleGaming.js';
import { ResponsibleGamingScreen } from './ResponsibleGamingScreen.js';
import { marketFromQuery, canStartSpin } from './Markets.js';
import { roundCredits, formatCredits } from './Credits.js';
import { GameHistory, verifyRound } from './GameHistory.js';
import { HistoryScreen } from './HistoryScreen.js';

const APP_WIDTH   = 1392;
const APP_HEIGHT  = 768;
const REEL_COUNT  = 5;
const ROW_COUNT   = 3;
const SYMBOL_SIZE = 100;
const PANEL_H     = 185;

const MARCO_W = 1044;
const MARCO_H = 576;
const MARCO_X = (APP_WIDTH  - MARCO_W) / 2;
const MARCO_Y = 30;

const reelAreaX = 450;
const reelAreaY = 190;
const reelGap   = 5;

const SCALE_BANNER   = 0.5;
const SCALE_AUTO_BTN = 0.105;
const SCALE_BET_BTN  = 0.06;
const SCALE_HUECO    = 0.2;
const SCALE_GIRL1    = 1.0;
const SCALE_GIRL2    = 1.0;
const SPIN_BTN_SIZE  = 210;

const PANEL_Y      = APP_HEIGHT - PANEL_H;
const PANEL_MID_Y  = PANEL_Y + PANEL_H / 2;
const BAL_X        = 60;
const BET_CENTER_X = 280;
const BET_GAP      = 55;
const SPIN_X       = APP_WIDTH / 2 - SPIN_BTN_SIZE / 2;
const AUTO_X       = APP_WIDTH / 2 + 140;
const SPINS_X      = APP_WIDTH - 220;

const app = new PIXI.Application({
  width: APP_WIDTH,
  height: APP_HEIGHT,
  backgroundColor: 0x0a0a0f,
  antialias: true,
  // En móvil se dibuja a más resolución: si no, los textos salen borrosos
  resolution: matchMedia('(pointer: coarse)').matches ? Math.min(window.devicePixelRatio || 1, 2) : 1,
});
document.body.appendChild(app.view);

// ── IMÁGENES DEL JUEGO ────────────────────────────────────
// La pantalla de carga espera a que estén todas (ver AssetLoader.js). Incluye
// las que solo se usan más tarde (botón pulsado, símbolos, Big Win): si se
// pedían por primera vez en mitad del juego, el sprite usaba una textura vacía
// de 1×1 mientras cargaba, el botón desaparecía y se perdían clics.
const ASSET_PATHS = [
  ...[
    'FondoFinal', 'Marco', 'Girl1', 'Girl2', 'BannerInferior', 'Hueco',
    'Button1', 'Button2', 'ButtonAdd', 'ButtonAdd2', 'ButtonLess', 'ButtonLess2',
    'ButtonAuto', 'ButtonAuto2',
  ].map(name => `src/Assets/Symbols/${name}.png`),
  ...SYMBOLS.map(s => s.path),
  ...WIN_TIERS.map(t => t.imagePath),
];

const background  = PIXI.Sprite.from('src/Assets/Symbols/FondoFinal.png');
background.width  = APP_WIDTH;
background.height = APP_HEIGHT;
app.stage.addChild(background);

const soundManager = new SoundManager();
let reelsStopped   = 0;
let balance        = 1000;
// Apuestas permitidas (apuesta total por tirada, repartida entre las 9 líneas)
const BET_STEPS    = [1, 2, 5, 10, 20, 50, 100, 200, 500];
let betIndex       = BET_STEPS.indexOf(10);
let bet            = BET_STEPS[betIndex];
let isSpinning     = false;
let autoPlaying    = false;
let autoSpinsLeft  = 0;
const session      = new Session();   // empieza de nuevo al pulsar PLAY NOW
let lastRealityCheckMs = 0;           // tiempo de sesión del último aviso de tiempo
const market       = marketFromQuery(location.search);   // ?market=strict: reglas más estrictas
let lastSpinStartMs = null;           // para el tiempo mínimo entre tiradas

// Historial de jugadas: las últimas rondas, guardadas entre visitas
const HISTORY_KEY = 'slotforge.history';
const history = new GameHistory((() => {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) ?? []; } catch { return []; }
})());

// ── MODO DEBUG (?debug en la URL) ─────────────────────────
// Permite forzar el resultado de la próxima tirada para probar casos raros.
// Teclas: B = Big Win + Bonus · N = solo Bonus · F = free spins · M = free spins + Bonus · W = solo Big Win
const DEBUG = new URLSearchParams(location.search).has('debug');
let forcedResult = null;   // 5 columnas × 3 ids de símbolo (de arriba abajo)
let currentScreen = 'loading';   // 'loading' → 'start' → 'game'
let resolveCount = 0;      // cuántas veces se ha resuelto una tirada (detecta callbacks duplicados)
let lastResult   = null;   // resultado de la última tirada, calculado antes de animarla

// Carretes y marco van juntos: en vertical se mueven y escalan como una pieza
const machine = new PIXI.Container();
app.stage.addChild(machine);

// Agrupa elementos ya colocados en un contenedor con origen en (x, y), sin moverlos.
// La disposición vertical recoloca y escala el grupo entero.
function _group(items, x, y) {
  const group = new PIXI.Container();
  group.pivot.set(x, y);
  group.position.set(x, y);
  group.home = { x, y };   // posición en horizontal
  app.stage.addChild(group);
  group.addChild(...items);
  return group;
}

const reels = [];
for (let i = 0; i < REEL_COUNT; i++) {
  const reel = new Reel(
    app, BASE_STRIPS[i],
    reelAreaX + i * (SYMBOL_SIZE + reelGap),
    reelAreaY, SYMBOL_SIZE, SYMBOL_SIZE * ROW_COUNT, ROW_COUNT, machine
  );
  reels.push(reel);
}

// ── MARCO ─────────────────────────────────────────────────
const marco  = PIXI.Sprite.from('src/Assets/Symbols/Marco.png');
marco.width  = MARCO_W;
marco.height = MARCO_H;
marco.x      = MARCO_X;
marco.y      = MARCO_Y;
machine.addChild(marco);

// ── GIRL LEFT ─────────────────────────────────────────────
const girl1  = PIXI.Sprite.from('src/Assets/Symbols/Girl1.png');
girl1.height = MARCO_H * SCALE_GIRL1;
girl1.width  = girl1.height * (500 / 800);
girl1.x      = MARCO_X - girl1.width + 170;
girl1.y      = MARCO_Y;
const girl1Box = _group([girl1], girl1.x, girl1.y);

// ── GIRL RIGHT ────────────────────────────────────────────
const girl2  = PIXI.Sprite.from('src/Assets/Symbols/Girl2.png');
girl2.height = MARCO_H * SCALE_GIRL2;
girl2.width  = girl2.height * (500 / 800);
girl2.x      = MARCO_X + MARCO_W - 190;
girl2.y      = MARCO_Y;
const girl2Box = _group([girl2], girl2.x, girl2.y);

const winAnimator      = new WinAnimator(app, reelAreaX, reelAreaY, SYMBOL_SIZE, reelGap, girl1, girl2);
const freeSpinsManager = new FreeSpinsManager(app, APP_WIDTH, APP_HEIGHT);
const bigWinScreen     = new BigWinScreen(app, APP_WIDTH, APP_HEIGHT);
const bonusGame        = new BonusGame(app, soundManager);
let inFreeSpins        = false;
let inBonusGame        = false;   // desde que salen los 3 Bonus hasta que se cierra el minijuego

// ── BANNER INFERIOR ───────────────────────────────────────
const bannerInferior = PIXI.Sprite.from('src/Assets/Symbols/BannerInferior.png');
bannerInferior.anchor.set(0.5, 1);
bannerInferior.x = APP_WIDTH / 2;
bannerInferior.y = APP_HEIGHT;
bannerInferior.scale.set(SCALE_BANNER);
app.stage.addChild(bannerInferior);

const labelStyle = new PIXI.TextStyle({ fontFamily: 'Arial', fontSize: 14, fill: 0x8888bb, letterSpacing: 3 });
const valueStyle = new PIXI.TextStyle({ fontFamily: 'Arial Black', fontSize: 24, fill: 0xFFFFFF, fontWeight: 'bold' });

// ── 1. BALANCE ────────────────────────────────────────────
const balanceLabel = new PIXI.Text('BALANCE', labelStyle);
balanceLabel.anchor.set(0, 0.5);
balanceLabel.x = BAL_X;
balanceLabel.y = PANEL_MID_Y - 18;
app.stage.addChild(balanceLabel);

const balanceText = new PIXI.Text(formatCredits(balance), valueStyle);
balanceText.anchor.set(0, 0.5);
balanceText.x = BAL_X;
balanceText.y = PANEL_MID_Y + 12;
app.stage.addChild(balanceText);

// ── 2. BET CONTROLS ───────────────────────────────────────
const betLabel = new PIXI.Text('BET', labelStyle);
betLabel.anchor.set(0.5, 0.5);
betLabel.x = BET_CENTER_X;
betLabel.y = PANEL_MID_Y - 38;
app.stage.addChild(betLabel);

const huecoSprite = PIXI.Sprite.from('src/Assets/Symbols/Hueco.png');
huecoSprite.scale.set(SCALE_HUECO);
huecoSprite.anchor.set(0.5, 0.5);
huecoSprite.x = BET_CENTER_X;
huecoSprite.y = PANEL_MID_Y + 10;
app.stage.addChild(huecoSprite);

const betText = new PIXI.Text(`${bet}`, valueStyle);
betText.anchor.set(0.5, 0.5);
betText.x = BET_CENTER_X;
betText.y = PANEL_MID_Y + 10;
app.stage.addChild(betText);

const lessContainer       = new PIXI.Container();
lessContainer.interactive = true;
lessContainer.cursor      = 'pointer';
const lessBtn             = PIXI.Sprite.from('src/Assets/Symbols/ButtonLess.png');
lessBtn.scale.set(SCALE_BET_BTN);
lessBtn.anchor.set(0.5, 0.5);
lessContainer.addChild(lessBtn);
lessContainer.x = BET_CENTER_X - BET_GAP;
lessContainer.y = PANEL_MID_Y + 10;
lessContainer.on('pointerdown', () => {
  lessBtn.texture = PIXI.Texture.from('src/Assets/Symbols/ButtonLess2.png');
  _changeBet(-1);
});
lessContainer.on('pointerup',  () => { lessBtn.texture = PIXI.Texture.from('src/Assets/Symbols/ButtonLess.png'); });
lessContainer.on('pointerout', () => { lessBtn.texture = PIXI.Texture.from('src/Assets/Symbols/ButtonLess.png'); });
app.stage.addChild(lessContainer);

const addContainer       = new PIXI.Container();
addContainer.interactive = true;
addContainer.cursor      = 'pointer';
const addBtn             = PIXI.Sprite.from('src/Assets/Symbols/ButtonAdd.png');
addBtn.scale.set(SCALE_BET_BTN);
addBtn.anchor.set(0.5, 0.5);
addContainer.addChild(addBtn);
addContainer.x = BET_CENTER_X + BET_GAP;
addContainer.y = PANEL_MID_Y + 10;
addContainer.on('pointerdown', () => {
  addBtn.texture = PIXI.Texture.from('src/Assets/Symbols/ButtonAdd2.png');
  _changeBet(+1);
});
addContainer.on('pointerup',  () => { addBtn.texture = PIXI.Texture.from('src/Assets/Symbols/ButtonAdd.png'); });
addContainer.on('pointerout', () => { addBtn.texture = PIXI.Texture.from('src/Assets/Symbols/ButtonAdd.png'); });
app.stage.addChild(addContainer);

// ── 3. BOTÓN SPIN ─────────────────────────────────────────
const spinContainer       = new PIXI.Container();
spinContainer.x           = SPIN_X;
spinContainer.y           = APP_HEIGHT - PANEL_H - 30;
spinContainer.interactive = true;
spinContainer.cursor      = 'pointer';

const spinBtn  = PIXI.Sprite.from('src/Assets/Symbols/Button1.png');
spinBtn.width  = SPIN_BTN_SIZE;
spinBtn.height = SPIN_BTN_SIZE;
spinContainer.addChild(spinBtn);

spinContainer.on('pointerdown', () => {
  spinBtn.texture = PIXI.Texture.from('src/Assets/Symbols/Button2.png');
  _onSpin();
});
spinContainer.on('pointerup',  () => { spinBtn.texture = PIXI.Texture.from('src/Assets/Symbols/Button1.png'); });
spinContainer.on('pointerout', () => { spinBtn.texture = PIXI.Texture.from('src/Assets/Symbols/Button1.png'); });
app.stage.addChild(spinContainer);

// ── 4. BOTÓN AUTO ─────────────────────────────────────────
const autoContainer       = new PIXI.Container();
autoContainer.x           = AUTO_X;
autoContainer.y           = PANEL_MID_Y - 25;
autoContainer.interactive = true;
autoContainer.cursor      = 'pointer';

const autoBtnSprite = PIXI.Sprite.from('src/Assets/Symbols/ButtonAuto.png');
autoBtnSprite.scale.set(SCALE_AUTO_BTN);
autoContainer.addChild(autoBtnSprite);
app.stage.addChild(autoContainer);

autoContainer.on('pointerdown', () => { _onAutoPlay(); });
autoContainer.on('pointerup',   () => {});
autoContainer.on('pointerout',  () => {});

// ── 5. SELECTOR AUTOSPINS ─────────────────────────────────
const autoBtnOptions = [10, 25, 50, 100];
let selectedAuto     = 0;

const spinsLabel = new PIXI.Text('SPINS', labelStyle);
spinsLabel.anchor.set(0.5, 0.5);
spinsLabel.x = SPINS_X;
spinsLabel.y = PANEL_MID_Y - 38;
app.stage.addChild(spinsLabel);

const arrowLeft       = new PIXI.Container();
arrowLeft.x           = SPINS_X - 55;
arrowLeft.y           = PANEL_MID_Y;
arrowLeft.interactive = true;
arrowLeft.cursor      = 'pointer';
app.stage.addChild(arrowLeft);

const arrowLeftBg = new PIXI.Graphics();
arrowLeftBg.beginFill(0x1e1e3f);
arrowLeftBg.lineStyle(1, 0x5555cc);
arrowLeftBg.drawRoundedRect(0, 0, 32, 30, 6);
arrowLeftBg.endFill();
arrowLeft.addChild(arrowLeftBg);

const arrowLeftTxt = new PIXI.Text('◀', { fontFamily: 'Arial Black', fontSize: 13, fill: 0xaaaaff });
arrowLeftTxt.anchor.set(0.5); arrowLeftTxt.x = 16; arrowLeftTxt.y = 15;
arrowLeft.addChild(arrowLeftTxt);
arrowLeft.on('pointerdown', () => {
  if (!autoPlaying) { selectedAuto = (selectedAuto - 1 + autoBtnOptions.length) % autoBtnOptions.length; spinCountTxt.text = `${autoBtnOptions[selectedAuto]}`; }
});
arrowLeft.on('pointerover', () => { arrowLeftBg.tint = 0xaaaaff; });
arrowLeft.on('pointerout',  () => { arrowLeftBg.tint = 0xFFFFFF; });

const spinCountTxt = new PIXI.Text(`${autoBtnOptions[selectedAuto]}`, { fontFamily: 'Arial Black', fontSize: 22, fill: 0xFFFFFF, fontWeight: 'bold' });
spinCountTxt.anchor.set(0.5, 0.5);
spinCountTxt.x = SPINS_X;
spinCountTxt.y = PANEL_MID_Y + 15;
app.stage.addChild(spinCountTxt);

const arrowRight       = new PIXI.Container();
arrowRight.x           = SPINS_X + 22;
arrowRight.y           = PANEL_MID_Y;
arrowRight.interactive = true;
arrowRight.cursor      = 'pointer';
app.stage.addChild(arrowRight);

const arrowRightBg = new PIXI.Graphics();
arrowRightBg.beginFill(0x1e1e3f);
arrowRightBg.lineStyle(1, 0x5555cc);
arrowRightBg.drawRoundedRect(0, 0, 32, 30, 6);
arrowRightBg.endFill();
arrowRight.addChild(arrowRightBg);

const arrowRightTxt = new PIXI.Text('▶', { fontFamily: 'Arial Black', fontSize: 13, fill: 0xaaaaff });
arrowRightTxt.anchor.set(0.5); arrowRightTxt.x = 16; arrowRightTxt.y = 15;
arrowRight.addChild(arrowRightTxt);
arrowRight.on('pointerdown', () => {
  if (!autoPlaying) { selectedAuto = (selectedAuto + 1) % autoBtnOptions.length; spinCountTxt.text = `${autoBtnOptions[selectedAuto]}`; }
});
arrowRight.on('pointerover', () => { arrowRightBg.tint = 0xaaaaff; });
arrowRight.on('pointerout',  () => { arrowRightBg.tint = 0xFFFFFF; });

// ── ESTADO VISUAL DEL AUTOPLAY ────────────────────────────
// Un solo número: parado muestra las tiradas elegidas; en marcha, las que
// quedan (en dorado, con el rótulo SPINS LEFT y las flechas desactivadas).
function _renderAuto() {
  spinsLabel.text         = autoPlaying ? 'SPINS LEFT' : 'SPINS';
  spinCountTxt.text       = `${autoPlaying ? autoSpinsLeft : autoBtnOptions[selectedAuto]}`;
  spinCountTxt.style.fill = autoPlaying ? 0xFFD700 : 0xFFFFFF;
  autoBtnSprite.texture   = PIXI.Texture.from(`src/Assets/Symbols/${autoPlaying ? 'ButtonAuto2' : 'ButtonAuto'}.png`);
  for (const arrow of [arrowLeft, arrowRight]) {
    arrow.interactive = !autoPlaying;
    arrow.alpha       = autoPlaying ? 0.35 : 1;
  }
  // En los bonus no se puede encender, pero sí parar
  const usable = autoPlaying || !_inFeature();
  autoContainer.interactive = usable;
  autoContainer.alpha       = usable ? 1 : 0.5;
  _renderInfoBtn();
}

// ── 6. BOTONES DE MÚSICA Y SONIDO ─────────────────────────
// La preferencia se guarda entre visitas. La música arranca al pulsar
// PLAY NOW (los navegadores solo permiten audio tras una interacción).
const AUDIO_PREFS_KEY = 'slotforge.audio';
function _loadAudioPrefs() {
  try { return { music: true, sound: true, ...JSON.parse(localStorage.getItem(AUDIO_PREFS_KEY)) }; }
  catch { return { music: true, sound: true }; }
}
function _saveAudioPrefs() {
  try {
    localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify({
      music: soundManager.isMusicEnabled(), sound: soundManager.isEnabled(),
    }));
  } catch { /* sin localStorage (modo privado): la preferencia dura la sesión */ }
}
const audioPrefs = _loadAudioPrefs();
soundManager.setEnabled(audioPrefs.sound);
soundManager.setMusicEnabled(audioPrefs.music);   // solo guarda: aún no hay audio desbloqueado

const AUDIO_BTN_X = APP_WIDTH - 144;
const AUDIO_BTN_W = 96;
const AUDIO_BTN_H = 30;

// Hay una pareja de botones en la pantalla de entrada y otra en el panel: al
// pulsar cualquiera se redibujan todos, para que siempre muestren lo mismo.
const audioToggles = new Set();

function _makeAudioToggle(label, isOn, toggle) {
  const btn       = new PIXI.Container();
  btn.interactive = true;
  btn.cursor      = 'pointer';

  const bg  = new PIXI.Graphics();
  const txt = new PIXI.Text('', { fontFamily: 'Arial Black', fontSize: 12, letterSpacing: 1 });
  txt.anchor.set(0.5);
  txt.x = AUDIO_BTN_W / 2;
  txt.y = AUDIO_BTN_H / 2;
  btn.addChild(bg, txt);

  const render = () => {
    const on = isOn();
    bg.clear();
    bg.beginFill(on ? 0x1e1e3f : 0x15151f);
    bg.lineStyle(1, on ? 0x5555cc : 0x444455);
    bg.drawRoundedRect(0, 0, AUDIO_BTN_W, AUDIO_BTN_H, 6);
    bg.endFill();
    txt.text       = `${label}: ${on ? 'ON' : 'OFF'}`;
    txt.style.fill = on ? 0xaaaaff : 0x666677;
  };
  btn.on('pointerdown', () => {
    toggle();
    _saveAudioPrefs();
    for (const t of audioToggles) t.refresh();
  });
  btn.refresh = render;   // no llamarlo 'render': es el método con el que PixiJS lo dibuja
  audioToggles.add(btn);
  btn.once('destroyed', () => audioToggles.delete(btn));
  btn.on('pointerover', () => { bg.tint = 0xaaaaff; });
  btn.on('pointerout',  () => { bg.tint = 0xFFFFFF; });
  render();
  return btn;
}

const _makeMusicToggle = () => _makeAudioToggle('MUSIC', () => soundManager.isMusicEnabled(), () => {
  soundManager.setMusicEnabled(!soundManager.isMusicEnabled());
  // Si se entró con la música apagada, aún no ha arrancado
  if (currentScreen === 'game') soundManager.startMusic();
});
const _makeSoundToggle = () => _makeAudioToggle('SOUND', () => soundManager.isEnabled(),
  () => soundManager.setEnabled(!soundManager.isEnabled()));

const musicToggle = _makeMusicToggle();
const soundToggle = _makeSoundToggle();
musicToggle.position.set(AUDIO_BTN_X, PANEL_MID_Y - 36);
soundToggle.position.set(AUDIO_BTN_X, PANEL_MID_Y + 4);

// ── 7. BOTÓN DE INFORMACIÓN ───────────────────────────────
const INFO_X = APP_WIDTH / 2 - 193;   // simétrico al botón AUTO
const INFO_Y = PANEL_MID_Y + 10;

const infoBtn       = new PIXI.Container();
infoBtn.interactive = true;
infoBtn.cursor      = 'pointer';
infoBtn.position.set(INFO_X, INFO_Y);
infoBtn.hitArea     = new PIXI.Circle(0, 0, 32);
const infoBtnBg = new PIXI.Graphics();
infoBtnBg.beginFill(0x1e1e3f);
infoBtnBg.lineStyle(2, 0x5555cc);
infoBtnBg.drawCircle(0, 0, 23);
infoBtnBg.endFill();
const infoBtnTxt = new PIXI.Text('i', { fontFamily: 'Georgia', fontSize: 30, fontWeight: 'bold', fontStyle: 'italic', fill: 0xaaaaff });
infoBtnTxt.anchor.set(0.5);
infoBtn.addChild(infoBtnBg, infoBtnTxt);
infoBtn.on('pointerdown', () => { if (_canOpenInfo()) infoScreen.open(); });
infoBtn.on('pointerover', () => { infoBtnBg.tint = 0xaaaaff; });
infoBtn.on('pointerout',  () => { infoBtnBg.tint = 0xFFFFFF; });

// ── 7b. BOTÓN DE HISTORIAL ────────────────────────────────
// A la izquierda del de información, con un reloj dibujado (sin depender de fuentes)
const HISTORY_X  = INFO_X - 62;
const historyBtn = new PIXI.Container();
historyBtn.interactive = true;
historyBtn.cursor      = 'pointer';
historyBtn.position.set(HISTORY_X, INFO_Y);
historyBtn.hitArea     = new PIXI.Circle(0, 0, 32);
const historyBtnBg = new PIXI.Graphics();
historyBtnBg.beginFill(0x1e1e3f);
historyBtnBg.lineStyle(2, 0x5555cc);
historyBtnBg.drawCircle(0, 0, 23);
historyBtnBg.endFill();
const historyIcon = new PIXI.Graphics();
historyIcon.lineStyle(3, 0xaaaaff);
historyIcon.arc(0, 0, 12, -Math.PI * 0.35, Math.PI * 1.45);   // esfera abierta arriba a la derecha
historyIcon.moveTo(0, -6).lineTo(0, 0).lineTo(5, 4);         // agujas
historyIcon.lineStyle(0).beginFill(0xaaaaff).drawPolygon([5, -14, 12, -16, 10, -8]).endFill();   // flecha: hacia atrás
historyBtn.addChild(historyBtnBg, historyIcon);
historyBtn.on('pointerdown', () => { if (_canOpenInfo()) historyScreen.open(); });
historyBtn.on('pointerover', () => { historyBtnBg.tint = 0xaaaaff; });
historyBtn.on('pointerout',  () => { historyBtnBg.tint = 0xFFFFFF; });

// Solo con el juego parado: si no, la ventana taparía tiradas y premios
function _canOpenInfo() {
  return !isSpinning && !autoPlaying && !_inFeature() && !infoScreen.isOpen() && !rgScreen.isOpen() && !historyScreen.isOpen();
}
function _renderInfoBtn() {
  const usable = _canOpenInfo();
  for (const btn of [infoBtn, historyBtn]) {
    btn.interactive = usable;
    btn.alpha       = usable ? 1 : 0.5;
  }
}

// ── 8. AVISO DE DEMO ──────────────────────────────────────
// Siempre a la vista durante la partida: créditos sin valor y solo +18
const demoBadge = new PIXI.Container();
const demoBadgeBg = new PIXI.Graphics();
const demoBadgeTxt = new PIXI.Text('18+  ·  DEMO  ·  PLAY MONEY', {
  fontFamily: 'Arial Black', fontSize: 12, fill: 0xFFFFFF, letterSpacing: 2,
});
demoBadgeTxt.position.set(12, 7);
demoBadgeBg.beginFill(0x000000, 0.55);
demoBadgeBg.lineStyle(1, 0xFF4444, 0.9);
demoBadgeBg.drawRoundedRect(0, 0, demoBadgeTxt.width + 24, 30, 15);
demoBadgeBg.endFill();
demoBadge.addChild(demoBadgeBg, demoBadgeTxt);
demoBadge.position.set(14, 12);
app.stage.addChild(demoBadge);

// ── 9. BARRA DE SESIÓN ────────────────────────────────────
// Tiempo jugado y resultado neto, a la derecha del aviso de demo
const sessionBar = new SessionBar(app, session);
const SESSION_X  = 14 + demoBadge.width + 10;
sessionBar.container.position.set(SESSION_X, 12);

// ── 10. JUEGO RESPONSABLE ─────────────────────────────────
// Al tocar la barra de sesión se abren los ajustes. Se guardan entre visitas.
const RG_PREFS_KEY = 'slotforge.rg';
let rgSettings = normalizeSettings((() => {
  try { return JSON.parse(localStorage.getItem(RG_PREFS_KEY)); } catch { return null; }
})());

const rgScreen = new ResponsibleGamingScreen(app, {
  session,
  getSettings: () => rgSettings,
  setSettings(next) {
    rgSettings = normalizeSettings(next);
    try { localStorage.setItem(RG_PREFS_KEY, JSON.stringify(rgSettings)); } catch { /* sin localStorage */ }
  },
  onEndSession() {
    _stopAuto();
    rgScreen.showSessionEnd();
  },
  onNewSession() {
    session.reset();
    lastRealityCheckMs = 0;
  },
});

sessionBar.container.eventMode = 'static';
sessionBar.container.cursor    = 'pointer';
sessionBar.container.on('pointerdown', () => { if (_canOpenInfo()) rgScreen.openPanel(); });

// ── GRUPOS DEL PANEL ──────────────────────────────────────
const balanceGroup = _group([balanceLabel, balanceText], BAL_X, PANEL_MID_Y);
const betGroup     = _group([betLabel, huecoSprite, betText, lessContainer, addContainer], BET_CENTER_X, PANEL_MID_Y);
const spinGroup    = _group([spinContainer], APP_WIDTH / 2, spinContainer.y + SPIN_BTN_SIZE / 2);
const autoGroup    = _group([autoContainer], AUTO_X + 53, autoContainer.y + 55);

// Modo estricto: sin autoplay. En el hueco del botón AUTO, un rótulo que lo explica.
if (!market.autoplay) {
  autoContainer.visible = false;
  const strictLabel = new PIXI.Text('STRICT MODE\nno autoplay\nmin. 2.5 s per spin', {
    fontFamily: 'Arial Black', fontSize: 13, fill: 0xaaaaff, align: 'center', lineHeight: 19, letterSpacing: 1,
  });
  strictLabel.anchor.set(0.5);
  strictLabel.position.set(AUTO_X + 53, autoContainer.y + 55);
  autoGroup.addChild(strictLabel);
}
const spinsGroup   = _group([spinsLabel, arrowLeft, spinCountTxt, arrowRight], SPINS_X, PANEL_MID_Y);
spinsGroup.visible = market.autoplay;
const musicGroup   = _group([musicToggle], AUDIO_BTN_X + AUDIO_BTN_W / 2, musicToggle.y + AUDIO_BTN_H / 2);
const soundGroup   = _group([soundToggle], AUDIO_BTN_X + AUDIO_BTN_W / 2, soundToggle.y + AUDIO_BTN_H / 2);
const infoGroup    = _group([infoBtn], INFO_X, INFO_Y);
const historyGroup = _group([historyBtn], HISTORY_X, INFO_Y);
const demoGroup    = _group([demoBadge], 14, 12);
const sessionGroup = _group([sessionBar.container], SESSION_X, 12);

// Panel de piedra en vertical: se estira por el centro y conserva los bordes
const bannerPortrait = new PIXI.NineSlicePlane(PIXI.Texture.from('src/Assets/Symbols/BannerInferior.png'), 130, 100, 130, 100);
bannerPortrait.scale.set(SCALE_BANNER);
bannerPortrait.visible = false;
app.stage.addChildAt(bannerPortrait, app.stage.getChildIndex(bannerInferior));

// ── CAPA DE PANTALLAS SUPERPUESTAS ────────────────────────
// Free spins, minijuego y Big Win se crean antes que el panel inferior, así que quedaban
// por debajo de los botones: se veían sin oscurecer y seguían recibiendo clics
// (p. ej. SPIN durante el Big Win lanzaba otra tirada). addChild las mueve
// al final del stage, por encima de toda la UI.
const historyScreen = new HistoryScreen(app, { getRounds: () => history.rounds });
app.stage.addChild(freeSpinsManager.hud, freeSpinsManager.overlay, bonusGame.container, bigWinScreen.container, rgScreen.container, historyScreen.container);
// Aviso de demo y barra de sesión, por encima de todo: siempre a la vista
app.stage.addChild(demoGroup, sessionGroup);

const infoScreen = new InfoScreen(app, {
  reels:       REEL_COUNT,
  rows:        ROW_COUNT,
  autoOptions: autoBtnOptions,
  freeSpins:   freeSpinsManager.spinsTotal,
  multiplier:  freeSpinsManager.multiplier,
  getBet:      () => bet,
});

// ── DISPOSICIÓN (HORIZONTAL / VERTICAL) ───────────────────
// Las coordenadas de arriba son las de la horizontal. En vertical, de arriba
// abajo: chicas (si caben), máquina a todo el ancho y panel con botones grandes.
const PORTRAIT = {
  panelH:       400,
  machineScale: 0.88,
  machineTop:   20,    // primera fila con dibujo de Marco.png, ya escalada
  machineH:     500,   // alto visible del marco, ya escalado
  topMargin:    84,    // hueco para la barra de free spins
  girlMaxH:     620,
  girlFill:     0.78,  // parte de la altura de la imagen con dibujo (el resto es margen)
  girlMinSpace: 200,   // con menos hueco no se muestran
  hudScale:     1.35,
};

let layout = { portrait: false, width: APP_WIDTH, height: APP_HEIGHT };
let introScreen = null;   // pantalla de carga o de inicio, mientras exista

function _place(group, x, y, scale = 1) {
  group.position.set(x, y);
  group.scale.set(scale);
}

// Las pantallas completas están diseñadas en APP_WIDTH × APP_HEIGHT: se centran
function _placeScreen(container, portraitScale = 1) {
  container.pivot.set(APP_WIDTH / 2, APP_HEIGHT / 2);
  _place(container, layout.width / 2, layout.height / 2, layout.portrait ? portraitScale : 1);
}

function _applyLayout(next) {
  layout = next;
  const { portrait, width: W, height: H } = layout;

  // Fondo: cubre toda la pantalla; en vertical se encuadra el volcán
  const cover = Math.max(W / APP_WIDTH, H / APP_HEIGHT);
  background.width  = APP_WIDTH  * cover;
  background.height = APP_HEIGHT * cover;
  background.x = portrait ? Math.max(W - background.width, W / 2 - 1130 * cover) : 0;

  bannerInferior.visible = !portrait;
  bannerPortrait.visible = portrait;
  // En vertical, zonas táctiles mayores que el dibujo
  lessContainer.hitArea = portrait ? new PIXI.Rectangle(-46, -36, 74, 72) : null;
  addContainer.hitArea  = portrait ? new PIXI.Rectangle(-28, -36, 74, 72) : null;
  for (const arrow of [arrowLeft, arrowRight]) {
    arrow.hitArea = portrait ? new PIXI.Rectangle(arrow === arrowLeft ? -16 : -2, -14, 50, 58) : null;
  }
  for (const toggle of [musicToggle, soundToggle]) {
    toggle.hitArea = portrait ? new PIXI.Rectangle(-2, -12, AUDIO_BTN_W + 4, AUDIO_BTN_H + 24) : null;
  }

  if (portrait) {
    const P        = PORTRAIT;
    const panelTop = H - P.panelH;
    const top      = panelTop - P.machineH;                     // borde superior del marco
    const machineX = W / 2 - (APP_WIDTH / 2) * P.machineScale;
    const machineY = top - P.machineTop - MARCO_Y * P.machineScale;
    for (const layer of [machine, winAnimator.overlayContainer]) _place(layer, machineX, machineY, P.machineScale);

    const space = top - P.topMargin;
    const girlH = Math.min(P.girlMaxH, space / P.girlFill);
    const girlW = girlH * (500 / 800);
    const girlY = P.topMargin + (space - girlH) / 2;
    const girlDX = girlW * 0.45;   // del centro de la pantalla al centro de cada una
    girl1Box.visible = girl2Box.visible = space >= P.girlMinSpace;
    _place(girl1Box, W / 2 - girlDX - girlW / 2, girlY, girlH / (MARCO_H * SCALE_GIRL1));
    _place(girl2Box, W / 2 + girlDX - girlW / 2, girlY, girlH / (MARCO_H * SCALE_GIRL2));

    bannerPortrait.position.set(4, panelTop);
    bannerPortrait.width  = (W - 8) / SCALE_BANNER;
    bannerPortrait.height = P.panelH / SCALE_BANNER;
    _place(balanceGroup, 44,          panelTop + 78,  1.5);
    _place(musicGroup,   W - 264,     panelTop + 66,  1.4);
    _place(soundGroup,   W - 114,     panelTop + 66,  1.4);
    _place(infoGroup,    W - 378,     panelTop + 66,  1.25);
    _place(historyGroup, W - 440,     panelTop + 66,  1.25);
    _place(demoGroup,    18,          16,             1.35);
    sessionBar.setAlign('right');
    _place(sessionGroup, W - 18,      16,             1.35);
    _place(betGroup,     W / 2 - 232, panelTop + 245, 1.1);   // sin pisar el botón SPIN
    _place(spinGroup,    W / 2,       panelTop + 250, 1.2);
    _place(autoGroup,    W / 2 + 235, panelTop + 180, 1.1);
    _place(spinsGroup,   W / 2 + 235, panelTop + 310, 1.35);
  } else {
    for (const layer of [machine, winAnimator.overlayContainer]) _place(layer, 0, 0);
    sessionBar.setAlign('left');
    girl1Box.visible = girl2Box.visible = true;
    for (const group of [girl1Box, girl2Box, balanceGroup, betGroup, spinGroup, autoGroup, spinsGroup, musicGroup, soundGroup, infoGroup, historyGroup, demoGroup, sessionGroup]) {
      _place(group, group.home.x, group.home.y);
    }
  }

  freeSpinsManager.layoutHUD(W, portrait ? PORTRAIT.hudScale : 1);
  _placeScreen(freeSpinsManager.overlay);
  _placeScreen(bigWinScreen.container);
  bonusGame.setLayout(layout);
  infoScreen.setLayout(layout);
  rgScreen.setLayout(layout);
  historyScreen.setLayout(layout);
  if (introScreen) _placeScreen(introScreen.container, 1.15);
}

new ScaleManager(app, APP_WIDTH, APP_HEIGHT, _applyLayout);

// ── LÓGICA ────────────────────────────────────────────────

// Todo movimiento de saldo pasa por aquí: así la sesión cuenta lo mismo que el saldo
function _debit(amount) {
  balance          = roundCredits(balance - amount);
  balanceText.text = formatCredits(balance);
  session.stake(amount);
}
function _credit(amount) {
  balance          = roundCredits(balance + amount);
  balanceText.text = formatCredits(balance);
  session.win(amount);
  // Juego responsable: un premio grande para el AUTO (también en free spins y minijuego)
  if (autoPlaying && shouldStopAutoOnWin(rgSettings, amount, bet)) _stopAuto();
}

// Sube o baja un escalón en BET_STEPS. No se puede subir a una apuesta mayor
// que el saldo; bajar siempre está permitido (para poder seguir jugando).
function _changeBet(direction) {
  if (isSpinning || autoPlaying || _inFeature()) return;
  const next = betIndex + direction;
  if (next < 0 || next >= BET_STEPS.length) return;
  if (direction > 0 && BET_STEPS[next] > balance) return;
  betIndex     = next;
  bet          = BET_STEPS[betIndex];
  betText.text = `${bet}`;
}

function _stopAuto() {
  autoPlaying   = false;
  autoSpinsLeft = 0;
  _renderAuto();
}

// Descuenta la tirada pagada que acaba de terminar; apaga el AUTO si era la
// última. El saldo se mira al lanzar la siguiente: un bonus puede reponerlo.
function _countAutoSpin() {
  if (!autoPlaying) return;
  autoSpinsLeft--;
  if (autoSpinsLeft <= 0) _stopAuto();
  else _renderAuto();
}

// Lanza la siguiente tirada del AUTO tras una pausa. Si el jugador lo para
// durante la espera, no se lanza.
function _scheduleAutoSpin(delay) {
  if (!autoPlaying) return;
  if (balance < bet) { _stopAuto(); return; }
  setTimeout(() => { if (autoPlaying) _onSpin(); }, delay);
}

// Con el AUTO en marcha, el botón siempre lo para (también durante los bonus).
function _onAutoPlay() {
  if (!market.autoplay) return;
  if ((isSpinning || _inFeature()) && !autoPlaying) return;
  if (autoPlaying) {
    _stopAuto();
    return;
  }
  // Sin saldo para la apuesta no se activa: si no, el AUTO quedaba encendido
  // sin girar y bloqueaba +/- (el jugador no podía bajar la apuesta).
  if (balance < bet) return;
  autoSpinsLeft = autoBtnOptions[selectedAuto];
  autoPlaying   = true;
  _renderAuto();
  _onSpin();
}

function _onSpin() {
  if (isSpinning || inBonusGame || rgScreen.isOpen() || historyScreen.isOpen()) return;
  if (!inFreeSpins && balance < bet) return;
  if (!inFreeSpins && !_responsibleGamingAllows()) {
    spinBtn.texture = PIXI.Texture.from('src/Assets/Symbols/Button1.png');   // la ventana tapa el pointerup
    return;
  }
  if (!inFreeSpins && !canStartSpin(market, performance.now(), lastSpinStartMs)) return;
  if (!inFreeSpins) lastSpinStartMs = performance.now();

  winAnimator.clear();
  isSpinning   = true;
  _renderInfoBtn();
  reelsStopped = 0;

  const balanceBefore = balance;
  if (!inFreeSpins) _debit(bet);

  // El resultado se decide aquí, antes de que se mueva nada: los carretes solo lo muestran
  const options = { multiplier: inFreeSpins ? freeSpinsManager.getMultiplier() : 1, inFreeSpins };
  const forced  = forcedResult;
  forcedResult  = null;
  const result  = forced
    ? { stops: null, ...evaluateBaseGame(forced.map(col => col.map(_symbolById)), bet, options) }
    : spinBaseGame(bet, options);
  lastResult = result;
  if (inFreeSpins) history.addFreeSpin(result);
  else             history.startRound({ bet, balanceBefore, result });

  reels.forEach((reel, i) => {
    setTimeout(() => {
      soundManager.playReelTick();
      reel.spin(() => {
        soundManager.playReelStop();
        reelsStopped++;
        if (reelsStopped === reels.length) _showResult(result);
      }, result.stops ? { stop: result.stops[i] } : { symbols: result.matrix[i] });
    }, i * 150);
  });
}

// Comprobaciones de juego responsable antes de una tirada pagada. Si hay que avisar,
// la tirada no se hace y el AUTO espera a que el jugador elija en la ventana.
function _responsibleGamingAllows() {
  if (wouldExceedLossLimit(rgSettings, session.net, bet)) {
    _stopAuto();
    rgScreen.showLossLimit();
    return false;
  }
  if (realityCheckDue(rgSettings, session.elapsedMs, lastRealityCheckMs)) {
    lastRealityCheckMs = session.elapsedMs;
    rgScreen.showRealityCheck(() => _scheduleAutoSpin(400));
    return false;
  }
  return true;
}

// Con los carretes ya parados: premios, celebración y lo que active la tirada
function _showResult(result) {
  const { wins, scatter, total } = result;
  const features = { bonus: result.bonus, freeSpins: result.freeSpins };

  winAnimator.clear();

  if (wins.length > 0) {
    winAnimator.playWins(wins, reels);
    soundManager.playWin(result.lineTotal / bet);
  }

  if (scatter) {
    winAnimator.highlightScatters(scatter.positions);
    soundManager.playWin(scatter.payout / bet);
  }

  isSpinning = false;
  _renderInfoBtn();
  spinBtn.texture = PIXI.Texture.from('src/Assets/Symbols/Button1.png');

  if (total > 0) {
    _credit(total);
    if (inFreeSpins) freeSpinsManager.addWin(total);

    winAnimator.celebrateGirls();

    // ── BIG WIN CHECK ──────────────────────────────────────
    const tier = BigWinScreen.getTier(total, bet);
    if (tier) {
      if      (tier.id === 'super') soundManager.playSuperWin();
      else if (tier.id === 'mega')  soundManager.playMegaWin();
      else                          soundManager.playBigWin();

      // El flujo (free spins / bonus / autoplay) continúa al cerrar la pantalla
      bigWinScreen.show(tier, total, () => _resolveSpin(total, features, true));
      return;
    }
  } else {
    soundManager.playNoWin();
  }

  _resolveSpin(total, features, false);
}

// ¿Hay un bonus en marcha (free spins o minijuego)?
function _inFeature() {
  return inFreeSpins || inBonusGame;
}

// Durante los bonus los premios usan la apuesta actual, así que SPIN y +/- quedan
// bloqueados y atenuados. AUTO también, salvo que ya estuviera en marcha: entonces
// sigue activo para poder pararlo.
// (Los handlers de +/- y AUTO también comprueban _inFeature() como segunda barrera.)
function _renderFeatureLock() {
  const locked = _inFeature();
  for (const btn of [spinContainer, lessContainer, addContainer]) {
    btn.interactive = !locked;
    btn.alpha       = locked ? 0.5 : 1;
  }
  _renderAuto();
}
function _setFreeSpinsMode(active) { inFreeSpins = active; _renderFeatureLock(); }
function _setBonusGameMode(active) { inBonusGame = active; _renderFeatureLock(); }

// Los controles se bloquean al momento, no al acabar la pausa ni la intro.
function _startFreeSpins() {
  soundManager.playBonusTrigger();
  _setFreeSpinsMode(true);
  setTimeout(() => freeSpinsManager.trigger(() => _onSpin()), 900);
}

function _startBonusGame(onDone) {
  soundManager.playBonusTrigger();
  _setBonusGameMode(true);
  setTimeout(() => bonusGame.play(bet, won => {
    bonusGame.results.forEach(result => history.addBonusSpin(result));
    _credit(won);
    _setBonusGameMode(false);
    onDone();
  }), 900);
}

// Decide qué pasa tras una tirada: siguiente free spin, entrar en un bonus o seguir el autoplay.
function _resolveSpin(total, features, afterBigWin) {
  resolveCount++;
  // ── FREE SPINS FLOW ───────────────────────────────────────
  if (inFreeSpins) {
    const remaining = freeSpinsManager.consumeSpin();
    if (remaining <= 0) {
      const delay = afterBigWin ? 0 : (total > 0 ? 1400 : 600);
      setTimeout(() => {
        soundManager.playFreeSpinComplete();
        freeSpinsManager.end(() => {
          _endRound();
          _setFreeSpinsMode(false);
          _scheduleAutoSpin(800);
        });
      }, delay);
    } else {
      setTimeout(() => _onSpin(), afterBigWin ? 800 : 1000);
    }
    return;
  }

  // ── ENTRADA EN LOS BONUS ──────────────────────────────────
  // Si salen los dos a la vez, primero el minijuego y después las free spins.
  _countAutoSpin();   // si quedan tiradas, el AUTO sigue al acabar el bonus
  if (features.bonus) {
    winAnimator.highlightBonuses(features.bonus.positions);
    _startBonusGame(() => {
      if (features.freeSpins) { _startFreeSpins(); return; }
      _endRound();
      _scheduleAutoSpin(800);
    });
    return;
  }
  if (features.freeSpins) {
    _startFreeSpins();
    return;
  }

  // ── NORMAL AUTO-PLAY ──────────────────────────────────────
  _endRound();
  _scheduleAutoSpin(afterBigWin ? 800 : 600);
}

// La ronda (tirada pagada y lo que haya activado) ha terminado: al historial
function _endRound() {
  history.finishRound(balance);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch { /* sin localStorage */ }
}

function _symbolById(id) {
  const sym = SYMBOLS.find(s => s.id === id);
  if (!sym) throw new Error(`Símbolo desconocido: ${id}`);
  return sym;
}

if (DEBUG) {
  // Fila central con 5× '4' → Super Win; Bonus arriba en los carretes 1, 3 y 5.
  const SCENARIOS = {
    b: [['bonus','4','J'], ['Q','4','10'], ['bonus','4','J'], ['K','4','Q'], ['bonus','4','10']],
    n: [['bonus','A','J'], ['Q','K','10'], ['bonus','Q','J'], ['K','10','Q'], ['bonus','J','10']],
    f: [['scatter','A','J'], ['Q','K','10'], ['scatter','Q','J'], ['K','10','Q'], ['scatter','J','10']],
    m: [['scatter','A','bonus'], ['Q','K','10'], ['scatter','Q','bonus'], ['K','10','Q'], ['scatter','J','bonus']],
    l: [['A','K','Q'],     ['J','10','A'], ['K','Q','J'],     ['10','A','K'], ['Q','J','10']],   // sin premio
    w: [['A','4','J'],     ['Q','4','10'], ['K','4','J'],     ['K','4','Q'], ['J','4','10']],
  };
  window.slotDebug = {
    force(matrix) { forcedResult = matrix; },
    scenario(key) { forcedResult = SCENARIOS[key]; },
    // Próximas tiradas del minijuego: lista de matrices de 3 columnas × 3 ids
    forceBonusGame(matrices) { bonusGame.forceSpins(matrices); },
    // Adelanta el reloj de la sesión, para probar el aviso de tiempo sin esperar
    skipMinutes(minutes) { session.startedAt -= minutes * 60_000; },
    screen: () => currentScreen,
    layout: () => layout,
    // Rectángulos en pantalla (unidades de diseño) de los elementos principales
    bounds() {
      const parts = { machine, girl1Box, girl2Box, balanceGroup, betGroup, lessContainer, addContainer, spinContainer, autoContainer,
        spinsGroup, arrowLeft, arrowRight, musicToggle, soundToggle, infoBtn, historyBtn, demoBadge, sessionBar: sessionBar.container };
      if (currentScreen === 'start') {
        const [startMusic, startSound] = [...audioToggles].slice(-2);
        Object.assign(parts, { startMusic, startSound, playNow: introScreen.playBtn });
      }
      if (rgScreen.isOpen()) {
        rgScreen.container.children[1]?.children.forEach(function find(o) {
          if (o.name) parts[`rg:${o.name}`] = o;
          o.children?.forEach(find);
        });
        if (rgScreen.closeBtn && !rgScreen.closeBtn.destroyed) parts.rgClose = rgScreen.closeBtn;
      }
      if (historyScreen.isOpen()) {
        historyScreen.container.children[1]?.children.forEach(function find(o) {
          if (o.name) parts[`history:${o.name}`] = o;
          o.children?.forEach(find);
        });
      }
      // Panel de la ventana abierta (el hijo 0 es el fondo oscuro a pantalla completa)
      for (const [key, screen] of [['infoPanel', infoScreen], ['rgPanel', rgScreen], ['historyPanel', historyScreen]]) {
        if (screen.isOpen() && screen.container.children[1]) parts[key] = screen.container.children[1];
      }
      if (infoScreen.isOpen()) Object.assign(parts, { infoClose: infoScreen.closeBtn, infoPrev: infoScreen.prevBtn, infoNext: infoScreen.nextBtn });
      return Object.fromEntries(Object.entries(parts).filter(([, o]) => o.visible).map(([name, o]) => {
        const b = o.getBounds();
        return [name, { x: b.x, y: b.y, w: b.width, h: b.height }];
      }));
    },
    loadingProgress: () => loadingScreen?.getProgress() ?? 1,
    // Posición vertical de cada símbolo, por carrete (para medir el movimiento)
    reelPositions: () => reels.map(r => r.symbols.map(sym => Math.round(sym.y * 100) / 100)),
    // Centro real en pantalla (y escala) de un símbolo visible
    symbolCenter(reel, row) {
      const sym = reels[reel].getSymbolAt(row), b = sym.getBounds();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width };
    },
    // Ids de los símbolos visibles: 5 columnas × 3 filas, de arriba abajo
    grid: () => reels.map(r => r.getVisibleSymbols().map(sym => sym.id)),
    // Historial de jugadas y su verificación, ronda a ronda
    history: () => history.rounds,
    verifyHistory: () => history.rounds.map(verifyRound),
    // Última tirada tal como la decidió el motor: paradas, símbolos (ids) y premio
    lastResult: () => lastResult && {
      stops: lastResult.stops, total: lastResult.total,
      matrix: lastResult.matrix.map(col => col.map(sym => sym.id)),
    },
    // Recursos que mantiene vivos el renderer (para detectar fugas de memoria)
    gpu() {
      let objects = 0;
      const walk = node => { objects++; node.children?.forEach(walk); };
      walk(app.stage);
      return {
        geometries: Object.keys(app.renderer.geometry.managedGeometries).length,
        textures:   app.renderer.texture.managedTextures.length,
        objects,
      };
    },
    state: () => ({
      balance, bet, isSpinning, autoPlaying, autoSpinsLeft, spinsLabel: spinsLabel.text, spinsText: spinCountTxt.text, inFreeSpins, forced: !!forcedResult,
      freeSpinsLeft: freeSpinsManager.getSpinsLeft(),
      bigWinVisible: bigWinScreen.container.visible,
      infoPage: infoScreen.isOpen() ? infoScreen.page : null,
      musicEnabled: soundManager.isMusicEnabled(),
      musicPlaying: soundManager.isMusicPlaying(),
      soundEnabled: soundManager.isEnabled(),
      audioState: soundManager.getAudioState(),
      bigWinAlpha: bigWinScreen.container.alpha,
      resolveCount,
      freeSpinsOverlay: freeSpinsManager.overlay.visible,
      freeSpinsHud: freeSpinsManager.hud.visible,
      market: market.id,
      rg: { ...rgSettings, open: rgScreen.isOpen(), lastRealityCheckMs },
      historyOpen: historyScreen.isOpen(),
      session: { elapsedMs: session.elapsedMs, staked: session.staked, won: session.won, net: session.net, spins: session.spins },
      inBonusGame,
      bonusGameVisible: bonusGame.container.visible,
      bonusGameSpinsLeft: bonusGame.spinsLeft,
      bonusGameMultiplier: bonusGame.multiplier,
      bonusGameWon: bonusGame.totalWon,
      // Con los carretes del minijuego parados, ¿muestran lo que decidió el motor? (null: girando)
      bonusGameShowsResult: bonusGame.spinning ? null : !bonusGame.lastResult || bonusGame.reels.every((reel, i) =>
        reel.getVisibleSymbols().every((sym, row) => sym.id === bonusGame.lastResult.matrix[i][row].id)),
    }),
  };
  window.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    if (SCENARIOS[key]) { forcedResult = SCENARIOS[key]; console.log(`[debug] próxima tirada forzada: ${key}`); }
  });
  console.log('[debug] activo — B: Big Win + Bonus · N: Bonus · F: Free spins · M: Free spins + Bonus · W: Big Win');
}

const loadingScreen = new LoadingScreen(app, APP_WIDTH, APP_HEIGHT, () => {
  currentScreen = 'start';
  introScreen = new StartScreen(app, APP_WIDTH, APP_HEIGHT, () => {
    currentScreen = 'game';
    introScreen = null;
    session.reset();             // la sesión empieza al entrar en el juego
    soundManager.startMusic();   // dentro del clic en PLAY NOW: el navegador permite el audio
    console.log('ready');
  }, [_makeMusicToggle(), _makeSoundToggle()]);
  _applyLayout(layout);          // con las texturas ya cargadas (tamaños reales)
}, onProgress => loadTextures(ASSET_PATHS, onProgress));
introScreen = loadingScreen;
_applyLayout(layout);
