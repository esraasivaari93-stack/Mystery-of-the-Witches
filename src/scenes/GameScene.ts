import Phaser from 'phaser';
import { CONFIG, STAGE_LEVELS, TOTAL_ROWS, stageForLevel } from '../core/config';
import { Game } from '../core/Game';
import { ClearedGem, Gem, GameEvent, NORMAL_GEMS } from '../core/types';
import {
  AMULET_GEM,
  BOARD_H,
  BOARD_W,
  CELL,
  FONT,
  FRAME_ORN,
  FRAME_PAD,
  GAME_MAX_W,
  GAME_MIN_W,
  GameLayout,
  HEIGHT,
  AMULET_SCALE,
  FLASK_H,
  FLASK_W,
  WIDTH,
  computeGameLayout,
  mirrorLayout,
} from '../render/layout';
import { Cat, queueCat } from '../render/Cat';
import { Witch, dropStages, queueStage, stageLoaded } from '../render/Witch';
import { ANIM_ART } from '../render/animArt';
import {
  Profile,
  backgroundKey,
  loadBackdrop,
  gemStyle,
  gemTextureKey,
  getProfile,
  loadBest,
  loadProfileId,
  saveBest,
} from '../render/profiles';
import { sfx } from '../render/Sfx';
import { Dialog, goTo, makeIconButton, showDialog } from '../render/ui';
import { amuletGemYs, backdropShade } from '../render/workshop';

const GEM_SIZE = CELL * 0.94;
const DAS_DELAY = 170;
const DAS_REPEAT = 50;
const SWIPE_STEP = 36;
/** Büyünün asadan taşa uçuş süresi (ms). */
const BOLT_MS = 250;
const MAX_BOLTS = 8;
const STAGE_NAMES = ['Yaşlı Cadı', 'Bilge Cadı', 'Genç Cadı', 'Kudretli Cadı'];

/** Ekran boyutu değişince sahne yeniden kurulurken oyun durumu korunur. */
const DIK_KEY = 'motw.dikAsa';
/** Test: dik asalı deneme seti açık mı (tarayıcıda hatırlanır). */
function dikAsaOn(): boolean {
  try {
    return localStorage.getItem(DIK_KEY) === '1';
  } catch {
    return false;
  }
}
function setDikAsa(on: boolean) {
  try {
    localStorage.setItem(DIK_KEY, on ? '1' : '0');
  } catch {
    /* depolama kapalı: bu oturumda varsayılan kalır */
  }
}

interface GameSceneData {
  core?: Game;
  reopen?: 'pause' | 'gameOver';
  record?: boolean;
  /** Cadı sağda, gösterge sütunu solda. Her seviyede taraflar değişir. */
  mirrored?: boolean;
  /** Seviye atlayıp yer değiştirdikten sonra yeni yerinde belirme. */
}

interface CollapseAnim {
  fromR: number;
  toR: number;
  start: number;
}

interface GemFx {
  shards: Phaser.GameObjects.Particles.ParticleEmitter;
  cloud: Phaser.GameObjects.Particles.ParticleEmitter;
  sparks: Phaser.GameObjects.Particles.ParticleEmitter;
}

export class GameScene extends Phaser.Scene {
  private core!: Game;
  private profile!: Profile;
  /** Cadı ve kedi karelerinin profili (bkz. animProfile). */
  private anim!: Profile;
  private L!: GameLayout;
  /** Atölye dokusunun çizildiği aynasız yerleşim. */
  private base!: GameLayout;
  private witch!: Witch;
  private cat!: Cat;
  /** Seviye atlandı; sıradaki üçlü gelince cadı ile tahta yer değiştirir. */
  private layer!: Phaser.GameObjects.Container;
  private colLight!: Phaser.GameObjects.Image;
  private cells: Phaser.GameObjects.Image[][] = [];
  private pieceImgs: Phaser.GameObjects.Image[] = [];
  private nextImgs: Phaser.GameObjects.Image[] = [];
  private fx = new Map<Gem, GemFx>();

  private collapse = new Map<number, CollapseAnim>();
  private squash = new Map<number, number>();
  private landSoundPlayed = false;

  private texts!: Record<'score' | 'best' | 'level' | 'stage' | 'progress', Phaser.GameObjects.Text>;
  /** Dönüşüm ilerlemesini gösteren iksir şişesindeki sıvı. */
  private liquid!: Phaser.GameObjects.Image;
  private liquidSurface!: Phaser.GameObjects.Rectangle;
  private shownFill = -1;
  private shownScore = -1;
  private lastRecord = false;
  private resizeTimer = 0;
  /** Açık iletişim kutusu (duraklatma, onay, oyun sonu); açıkken oyun durur. */
  private dialog: Dialog | null = null;

  private keys!: Record<'left' | 'right' | 'down', Phaser.Input.Keyboard.Key>;
  private dasDir = 0;
  private dasTimer = 0;
  private paused = false;
  private best = 0;
  private touch = { active: false, startX: 0, startY: 0, lastX: 0, time: 0, moved: false };

  constructor() {
    super('Game');
  }

  /**
   * Yalnızca seçili cadının şu anki (ve dönüşümde geçilecek) aşamasının kareleri
   * yüklenir; bir sonraki aşama oyun sürerken arka planda gelir.
   */
  preload() {
    const p = getProfile(this.registry.get('profile') ?? loadProfileId());
    const data = (this.sys.settings.data ?? {}) as GameSceneData;
    const startLevel = Math.max(1, Number(new URLSearchParams(location.search).get('seviye')) || 1);
    const stage = stageForLevel(data.core?.level ?? startLevel);
    const a = this.animProfile(p);
    dropStages(this, a, [stage, stage + 1]);
    queueStage(this, a, stage);
    queueCat(this, a);
  }

  /** Bir sonraki aşamanın karelerini oyun sürerken yükler. */
  private prefetchNextStage() {
    const next = stageForLevel(this.core.level) + 1;
    if (next >= STAGE_LEVELS.length) return;
    queueStage(this, this.anim, next);
    if (this.load.list.size > 0) this.load.start();
  }

  create() {
    // Bir kez okunur ve temizlenir: veri verilmeden başlatılan sahne eskisini yeniden kullanmasın.
    const data = (this.sys.settings.data ?? {}) as GameSceneData;
    this.sys.settings.data = {};

    // Oyun ekranının genişliği pencerenin oranına uyar (yükseklik sabit 720).
    this.base = computeGameLayout(this.desiredWidth());
    this.L = data.mirrored ? mirrorLayout(this.base) : this.base;
    if (this.scale.width !== this.L.W) this.scale.setGameSize(this.L.W, HEIGHT);

    this.profile = getProfile(this.registry.get('profile') ?? loadProfileId());
    this.anim = this.animProfile(this.profile);
    // Test kolaylığı: adrese ?seviye=7 eklenirse oyun o seviyeden başlar.
    const startLevel = Math.max(1, Number(new URLSearchParams(location.search).get('seviye')) || 1);
    this.core = data.core ?? new Game({ startLevel });
    this.best = loadBest(this.profile);
    this.lastRecord = data.record ?? false;
    this.collapse.clear();
    this.squash.clear();
    this.fx.clear();
    this.paused = false;
    this.dialog = null;
    this.shownScore = -1;
    this.shownFill = -1;
    this.registry.set('transitioning', false);

    this.buildBackdrop();
    const stage = stageForLevel(this.core.level);
    this.witch = new Witch(this, this.anim, stage, this.L);
    this.cat = new Cat(this, this.anim, stage, this.L, this.witch);
    this.buildBoard();
    this.buildAmulet();
    this.buildHud();
    this.buildMenuButtons();
    this.setupInput();
    this.watchResize();

    this.time.addEvent({ delay: 650, loop: true, callback: () => this.glint() });
    this.time.delayedCall(1500, () => this.prefetchNextStage());
    if (data.reopen === 'gameOver') this.showGameOver(this.lastRecord);
    else if (data.reopen === 'pause') this.openPause();
    else this.cameras.main.fadeIn(450, 0, 0, 0);
  }

  /** Pencerenin oranına göre oyun ekranının sanal genişliği. */
  private desiredWidth() {
    const parent = this.scale.parent as HTMLElement | null;
    const w = parent?.clientWidth || window.innerWidth;
    const h = parent?.clientHeight || window.innerHeight;
    const aspect = w > 0 && h > 0 ? w / h : WIDTH / HEIGHT;
    return Phaser.Math.Clamp(Math.round(HEIGHT * aspect), GAME_MIN_W, GAME_MAX_W);
  }

  /** Pencere boyutu değişince yerleşimi oyunu bozmadan yeniden kurar. */
  private watchResize() {
    const onResize = () => {
      window.clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.relayout(), 220);
    };
    window.addEventListener('resize', onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(this.resizeTimer);
      // Menü ekranları sabit 1280 genişliğe göre çizilir.
      this.scale.setGameSize(WIDTH, HEIGHT);
    });
  }

  private relayout() {
    if (!this.sys.isActive() || this.registry.get('transitioning')) return;
    if (Math.abs(this.desiredWidth() - this.L.W) < 12) return;
    const reopen = this.core.phase === 'gameOver' ? 'gameOver' : this.dialog || this.paused ? 'pause' : undefined;
    this.dialog?.close();
    this.dialog = null;
    const data: GameSceneData = { core: this.core, reopen, record: this.lastRecord, mirrored: this.L.mirrored };
    this.scene.restart(data);
  }

  // ------------------------------------------------------------ kurulum

  /** Seçilen manzara bütün ekranı kaplar; yazılar ve taşlar okunsun diye üstüne hafif gölge düşer. */
  private buildBackdrop() {
    const W = this.L.W;
    const backdrop = this.registry.get('backdrop') ?? loadBackdrop(this.profile);
    const view = this.add.image(W / 2, HEIGHT / 2, backgroundKey(this.profile, backdrop));
    view.setScale(Math.max(W / view.width, HEIGHT / view.height));
    this.add.image(0, 0, backdropShade(this, this.L)).setOrigin(0);
  }

  private buildBoard() {
    const L = this.L;
    this.add.image(L.boardX, L.boardY, 'board_back').setOrigin(0).setDepth(10);

    this.layer = this.add.container(0, 0).setDepth(11);
    const maskShape = this.make.graphics({}, false).fillRect(L.boardX, L.boardY, BOARD_W, BOARD_H);
    this.layer.setMask(maskShape.createGeometryMask());

    // Düşen üçlünün sütununu izleyen kehribar ışık (taşların altında)
    this.colLight = this.add.image(0, L.boardY, 'col_light').setOrigin(0.5, 0).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.layer.add(this.colLight);

    const key0 = gemTextureKey(this.profile, Gem.Amethyst);
    this.cells = [];
    for (let r = 0; r < TOTAL_ROWS; r++) {
      const row: Phaser.GameObjects.Image[] = [];
      for (let c = 0; c < CONFIG.cols; c++) {
        const img = this.add.image(L.colX(c), L.rowY(r), key0).setVisible(false);
        this.layer.add(img);
        row.push(img);
      }
      this.cells.push(row);
    }
    this.pieceImgs = [0, 1, 2].map(() => {
      const img = this.add.image(0, 0, key0);
      this.layer.add(img);
      return img;
    });

    for (const gem of [...NORMAL_GEMS, Gem.WitchEye]) {
      const tint = gemStyle(this.profile, gem).particle;
      const shards = this.add.particles(0, 0, 'fx_shard', {
        emitting: false,
        speed: { min: 70, max: 260 },
        angle: { min: 0, max: 360 },
        gravityY: 650,
        lifespan: { min: 450, max: 850 },
        scale: { start: 0.9, end: 0.3 },
        rotate: { min: 0, max: 360 },
        alpha: { start: 1, end: 0 },
        tint,
      });
      // Taşın renginde kabaran toz bulutu
      const cloud = this.add.particles(0, 0, 'fx_smoke', {
        emitting: false,
        speed: { min: 12, max: 75 },
        angle: { min: 0, max: 360 },
        gravityY: -22,
        lifespan: { min: 900, max: 1600 },
        scale: { start: 0.3, end: 1.35 },
        alpha: { start: 0.85, end: 0 },
        rotate: { min: 0, max: 360 },
        tint,
      });
      const sparks = this.add.particles(0, 0, 'fx_dust', {
        emitting: false,
        speed: { min: 30, max: 140 },
        lifespan: { min: 300, max: 700 },
        scale: { start: 0.35, end: 0 },
        alpha: { start: 1, end: 0 },
        tint,
        blendMode: Phaser.BlendModes.ADD,
      });
      this.layer.add([shards, cloud, sparks]);
      this.fx.set(gem, { shards, cloud, sparks });
    }

    this.add
      .image(L.boardX - FRAME_PAD - FRAME_ORN, L.boardY - FRAME_PAD - FRAME_ORN, 'board_frame')
      .setOrigin(0)
      .setDepth(12);
  }

  /** Ekranın sağ kenarında, daldan ince zincirle sarkan küçük tılsım; içinde sıradaki üç taş. */
  private buildAmulet() {
    const L = this.L;
    const chainLen = L.amuletTop - L.hangY;
    const root = this.add.container(L.sideX, L.hangY).setDepth(20).setScale(AMULET_SCALE);

    const chain = this.add.graphics();
    for (let y = 0; y < chainLen; y += 5) {
      const across = (y / 5) % 2 === 0;
      chain.lineStyle(1.6, 0x2a1a08, 0.6).strokeEllipse(0.6, y + 3, across ? 4 : 1.8, 5.5);
      chain.lineStyle(1, 0xd8b46a, 0.95).strokeEllipse(0, y + 2.5, across ? 4 : 1.8, 5.5);
    }
    const frameY = chainLen - 3;
    const frame = this.add.image(0, frameY, 'amulet_frame').setOrigin(0.5, 0);

    // Küçük "Sıradaki" etiketi
    const tagY = frameY + 50;
    const tag = this.add.graphics();
    tag.fillStyle(0x24150a, 0.92).fillRoundedRect(-41, tagY - 12, 82, 24, 5);
    tag.lineStyle(1.3, 0xc9a35a, 0.9).strokeRoundedRect(-41, tagY - 12, 82, 24, 5);
    const label = this.add
      .text(0, tagY, 'Sıradaki', { fontFamily: FONT, fontSize: '17px', color: '#efdcb0', fontStyle: 'italic' })
      .setOrigin(0.5);

    this.nextImgs = amuletGemYs().map((y, i) =>
      this.add.image(0, frameY + y, gemTextureKey(this.profile, this.core.next[i])).setDisplaySize(AMULET_GEM, AMULET_GEM),
    );
    root.add([chain, frame, tag, label, ...this.nextImgs]);

    // Hafif salınım
    root.setAngle(-0.6);
    this.tweens.add({ targets: root, angle: 0.6, duration: 2800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /**
   * Sağ sütunda küçük göstergeler: puan ve en iyi puan ahşap bir levhada; seviye,
   * cadının evresi ve dönüşüme kalan taş, dolan bir iksir şişesinde.
   */
  private buildHud() {
    const L = this.L;
    const x = L.sideX;
    const text = (y: number, size: number, color: string, style = 'normal') =>
      this.add
        .text(x, y, '', { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: style })
        .setOrigin(0.5)
        .setShadow(0, 1, '#000000', 4, true, true)
        .setDepth(22);

    // Puan levhası
    this.add.image(x + 2, L.plaqueY + 3, 'score_plaque').setDepth(20);
    text(L.plaqueY - 22, 11, '#cdb487', 'italic').setText('Puan');
    const score = text(L.plaqueY - 1, 27, '#f6e6c2', '600');
    const best = text(L.plaqueY + 24, 12, '#cdb487');

    // Dönüşüm şişesi: sıvı cadının büyü renginde dolar
    const top = L.flaskY - FLASK_H / 2;
    const level = text(top - 18, 18, '#f3e2bc', '600');
    this.add.image(x, L.flaskY, 'fx_glow').setTint(this.profile.magic).setBlendMode(Phaser.BlendModes.ADD).setScale(0.55).setAlpha(0.25).setDepth(19);
    this.liquid = this.add.image(x, L.flaskY, 'gauge_liquid').setTint(this.profile.magic).setAlpha(0.9).setDepth(20);
    this.liquidSurface = this.add.rectangle(x, 0, FLASK_W - 30, 2, 0xffffff, 0.45).setDepth(21).setVisible(false);
    this.add.image(x, L.flaskY, 'gauge_flask').setDepth(21);
    const stage = text(top + FLASK_H + 14, 12, this.profile.accent, 'italic');
    const progress = text(top + FLASK_H + 32, 12, '#d9c095');

    this.texts = { score, best, level, stage, progress };
  }

  /** Şişedeki sıvının seviyesi (0..1). */
  private setFill(f: number) {
    if (Math.abs(f - this.shownFill) < 0.002) return;
    this.shownFill = f;
    // Boşken dipte, doluyken boyunun altında
    const empty = FLASK_H - 8;
    const full = 30;
    const y = Math.round(empty + (full - empty) * f);
    this.liquid.setCrop(0, y, FLASK_W, FLASK_H - y);
    const top = this.L.flaskY - FLASK_H / 2;
    this.liquidSurface.setVisible(f > 0.02 && f < 0.99).setY(top + y + 1);
    // Yüzey çizgisi şişenin o yükseklikteki genişliğine sığsın
    const r = FLASK_W / 2 - 9;
    const cy = FLASK_H - r - 9;
    const dy = Math.abs(y - cy);
    this.liquidSurface.width = dy < r ? Math.max(4, 2 * Math.sqrt(r * r - dy * dy) - 6) : 16;
  }

  /** Cadının üst tarafında üç simge düğme: Duraklat, Yeniden Başla, Ana Menü. */
  private buildMenuButtons() {
    const L = this.L;
    const [a, b, c] = L.iconXs;
    makeIconButton(this, a, L.iconY, 'icon_pause', 'Duraklat (P)', () => this.openPause());
    makeIconButton(this, b, L.iconY, 'icon_restart', 'Yeniden Başla (R)', () => this.confirmRestart());
    makeIconButton(this, c, L.iconY, 'icon_home', 'Ana Menü (M)', () => this.confirmMenu());
  }

  private openDialog(title: string, body: string, buttons: Parameters<typeof showDialog>[3]) {
    this.paused = true;
    this.core.setSoftDrop(false);
    this.dialog = showDialog(this, title, body, buttons);
  }

  private resume() {
    this.dialog = null;
    if (this.core.phase !== 'gameOver') this.paused = false;
  }

  /**
   * Cadı ve kedinin kare seti. Test menüsünden "Dik asa" açıksa ve bu cadının dik asalı
   * deneme seti varsa (ör. moon-dik) o kullanılır; renkler, taşlar ve rekorlar asıl profilden gelir.
   */
  private animProfile(p: Profile): Profile {
    const id = `${p.id}-dik`;
    // Kare seti kimliği profil kimliklerinden biri değildir; Witch ve Cat onu yalnızca ANIM_ART için kullanır.
    return dikAsaOn() && ANIM_ART[id] ? ({ ...p, id } as unknown as Profile) : p;
  }

  private openPause() {
    if (this.dialog || this.core.phase === 'gameOver') return;
    this.openDialog('Duraklatıldı', 'Cadın seni bekliyor.', [
      { label: 'Devam', primary: true, keys: ['Enter', 'KeyP', 'Escape', 'Space'], onClick: () => this.resume() },
      { label: 'Yeniden Başla', keys: ['KeyR'], onClick: () => this.restart() },
      { label: 'Ana Menü', keys: ['KeyM'], onClick: () => this.toMenu() },
      { label: 'Test', keys: ['KeyT'], onClick: () => this.openTest() },
    ]);
  }

  /** Geçici test menüsü: animasyonları beklemeden görmek için aşama atlama ve okşama. */
  private openTest() {
    this.dialog = null;
    const stage = stageForLevel(this.core.level);
    const next = (stage + 1) % STAGE_LEVELS.length;
    this.time.delayedCall(260, () =>
      this.openDialog('Test', `Şu an ${stage + 1}. aşama (seviye ${this.core.level}).`, [
        { label: `${next + 1}. Aşamaya Geç`, primary: true, keys: ['Enter'], onClick: () => this.skipToStage(next) },
        { label: 'Okşamayı Göster', keys: ['KeyO'], onClick: () => this.showPet() },
        { label: `Dik Asa: ${dikAsaOn() ? 'Açık' : 'Kapalı'}`, keys: ['KeyA'], onClick: () => this.toggleDikAsa() },
        { label: 'Geri', keys: ['Escape'], onClick: () => this.resume() },
      ]),
    );
  }

  /** Seviyeyi aşamanın ilk seviyesine ayarlar; cadı yer değiştirip yeni aşamaya dönüşür. */
  private skipToStage(stage: number) {
    this.dialog = null;
    this.core.debugSetLevel(STAGE_LEVELS[stage]);
    this.resume();
    this.showLevel(this.core.level);
  }

  /** Dik asalı deneme setiyle eski seti değiştirir; oyun kaldığı yerden sürer. */
  private toggleDikAsa() {
    this.dialog = null;
    setDikAsa(!dikAsaOn());
    const data: GameSceneData = { core: this.core, record: this.lastRecord, mirrored: this.L.mirrored };
    this.scene.restart(data);
  }

  private showPet() {
    this.resume();
    this.cat.go('petNow');
  }

  private confirmRestart() {
    if (this.dialog) return;
    if (this.core.phase === 'gameOver') return this.restart();
    this.openDialog('Yeniden başlatılsın mı?', 'Bu oyundaki puanın kaybolacak.', [
      { label: 'Yeniden Başla', primary: true, keys: ['Enter'], onClick: () => this.restart() },
      { label: 'Vazgeç', keys: ['Escape'], onClick: () => this.resume() },
    ]);
  }

  private confirmMenu() {
    if (this.dialog) return;
    if (this.core.phase === 'gameOver') return this.toMenu();
    this.openDialog('Ana menüye dönülsün mü?', 'Bu oyundaki puanın kaybolacak.', [
      { label: 'Ana Menü', primary: true, keys: ['Enter'], onClick: () => this.toMenu() },
      { label: 'Vazgeç', keys: ['Escape'], onClick: () => this.resume() },
    ]);
  }

  private restart() {
    this.dialog = null;
    this.scene.restart({});
  }

  private setupInput() {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = { left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT), down: kb.addKey(K.DOWN) };
    kb.addCapture([K.UP, K.SPACE]);
    const onKey = (e: KeyboardEvent) => this.onKeyDown(e);
    kb.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.off('keydown', onKey));

    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      sfx.unlock();
      // Buton ya da iletişim kutusu üzerindeki dokunuşlar oyunu yönetmez.
      if (over.length > 0 || this.dialog) {
        this.touch.active = false;
        return;
      }
      this.touch = { active: true, startX: p.x, startY: p.y, lastX: p.x, time: p.downTime, moved: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const t = this.touch;
      if (!t.active || this.paused) return;
      let dx = p.x - t.lastX;
      while (Math.abs(dx) >= SWIPE_STEP) {
        const dir = dx > 0 ? 1 : -1;
        this.core.move(dir);
        t.lastX += dir * SWIPE_STEP;
        dx = p.x - t.lastX;
        t.moved = true;
      }
      if (!t.moved && p.y - t.startY > 50) this.core.setSoftDrop(true);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const t = this.touch;
      if (!t.active) return;
      t.active = false;
      this.core.setSoftDrop(false);
      if (this.paused || this.core.phase === 'gameOver') return;
      const dx = p.x - t.startX;
      const dy = p.y - t.startY;
      const dt = p.upTime - t.time;
      if (!t.moved && Math.abs(dx) < 20 && Math.abs(dy) < 20) this.core.rotate();
      else if (!t.moved && dy > 80 && dt < 280) this.core.hardDrop();
    });
  }

  // ------------------------------------------------------------ döngü

  update(time: number, delta: number) {
    const dt = Math.min(delta, 50);
    this.handleHeldKeys(dt);
    if (!this.paused) this.core.update(dt);
    for (const e of this.core.drainEvents()) this.onEvent(e, time);
    this.draw(time);
  }

  /** Tekil eylemler olayla işlenir; tek karede basılıp bırakılan tuşlar da kaçmaz. */
  private onKeyDown(e: KeyboardEvent) {
    sfx.unlock();
    // İletişim kutusu açıkken tuşları o yönetir; basılı tutma tekrarlarını DAS yönetir.
    if (this.dialog || this.paused || this.core.phase === 'gameOver' || e.repeat) return;
    switch (e.code) {
      case 'KeyP':
      case 'Escape':
        this.openPause();
        return;
      case 'KeyR':
        this.confirmRestart();
        return;
      case 'KeyM':
        this.confirmMenu();
        return;
      case 'ArrowLeft':
      case 'ArrowRight': {
        if (e.repeat) return;
        const dir = e.code === 'ArrowLeft' ? -1 : 1;
        this.core.move(dir);
        this.dasDir = dir;
        this.dasTimer = DAS_DELAY;
        break;
      }
      case 'ArrowUp':
      case 'KeyX':
      case 'KeyZ':
        if (!e.repeat) this.core.rotate();
        break;
      case 'Space':
        if (!e.repeat) this.core.hardDrop();
        break;
      case 'KeyL':
        // Yalnızca geliştirme sürümünde: aşama geçişlerini denemek için seviye atla.
        if (import.meta.env.DEV) this.core.debugLevelUp();
        break;
    }
  }

  /** Basılı tutulan yön tuşu için otomatik tekrar (DAS) ve yumuşak düşüş. */
  private handleHeldKeys(dt: number) {
    if (this.paused || this.core.phase === 'gameOver') return;
    const k = this.keys;
    const held = this.dasDir === -1 ? k.left.isDown : this.dasDir === 1 ? k.right.isDown : false;
    if (!held) {
      this.dasDir = k.left.isDown && !k.right.isDown ? -1 : k.right.isDown && !k.left.isDown ? 1 : 0;
      this.dasTimer = DAS_DELAY;
    } else {
      this.dasTimer -= dt;
      while (this.dasTimer <= 0) {
        this.core.move(this.dasDir as -1 | 1);
        this.dasTimer += DAS_REPEAT;
      }
    }
    if (!this.touch.active) this.core.setSoftDrop(k.down.isDown);
  }

  private toMenu() {
    this.dialog = null;
    goTo(this, 'Title', 350);
  }

  // ------------------------------------------------------------ olaylar

  private onEvent(e: GameEvent, now: number) {
    switch (e.type) {
      case 'spawn':
        this.landSoundPlayed = false;
        this.refreshNext();
        break;
      case 'move':
      case 'rotate':
        sfx.tick();
        break;
      case 'land': {
        const p = this.core.piece;
        sfx.land(p ? p.gems[2] : null, 0.6);
        this.landSoundPlayed = true;
        break;
      }
      case 'lock': {
        for (const g of e.cells) this.squash.set(g.r * CONFIG.cols + g.c, now);
        if (!this.landSoundPlayed) {
          const bottom = e.cells[e.cells.length - 1];
          sfx.land(bottom.gem, 1);
          this.cameras.main.shake(70, 0.0025);
          this.fx.get(bottom.gem)?.cloud.explode(3, this.L.colX(bottom.c), this.L.rowY(bottom.r) + CELL * 0.4);
        }
        break;
      }
      case 'clear':
        this.castSpell(e.gems, e.chain, e.points, e.witchEye);
        break;
      case 'collapse':
        for (const m of e.moves) this.collapse.set(m.toR * CONFIG.cols + m.c, { fromR: m.fromR, toR: m.toR, start: now });
        break;
      case 'levelUp':
        this.onLevelUp(e.level);
        break;
      case 'gameOver':
        this.onGameOver();
        break;
    }
  }

  /** Seviye atlandı: cadı ile tahta yerinde kalır; aşama değiştiyse cadı olduğu yerde dönüşür. */
  private onLevelUp(level: number) {
    sfx.magic();
    this.showLevel(level);
  }

  private showLevel(level: number) {
    const stage = stageForLevel(level);
    const cx = this.L.boardX + BOARD_W / 2;
    const cy = this.L.boardY + BOARD_H / 2;
    if (stage === this.witch.stage) {
      this.floatText(cx, cy, `Seviye ${level}`, 44, '#ffe2a8');
      return;
    }
    // Yeni aşamanın kareleri genelde önceden yüklenmiştir; değilse yüklenince dönüşür.
    this.whenStageLoaded(stage, () => {
      this.cat.transform(stage);
      this.witch.transform(stage);
      this.floatText(cx, cy - 30, STAGE_NAMES[stage], 40, this.profile.accent, 2200);
      this.floatText(cx, cy + 14, 'Cadın güç kazandı', 20, '#f1dfb8', 2200);
      // Dönüşüm bitince eski aşamayı bellekten at, sıradakini getir.
      this.time.delayedCall(1500, () => {
        dropStages(this, this.anim, [this.witch.stage, this.witch.stage + 1]);
        this.prefetchNextStage();
      });
    });
  }

  private whenStageLoaded(stage: number, done: () => void) {
    if (stageLoaded(this, this.anim, stage)) return done();
    queueStage(this, this.anim, stage);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      if (this.sys.isActive() && stageLoaded(this, this.anim, stage)) done();
    });
    if (!this.load.isLoading()) this.load.start();
  }

  /**
   * Cadı asasını kaldırır, ışık asanın ucundan taşlara uçar; ulaştığı taş
   * kendi renginde bir toz bulutuyla patlar.
   */
  private castSpell(gems: ClearedGem[], chain: number, points: number, witchEye: boolean) {
    const magic = this.profile.magic;
    const [tx, ty] = this.witch.tip();
    this.witch.cast(Math.min(1 + (chain - 1) * 0.5 + (witchEye ? 1 : 0), 3));
    if (witchEye) sfx.magic();

    // Patlayana kadar taşlar yerinde görünsün (çekirdek onları çoktan sildi).
    const imgs = gems.map((g) => {
      const img = this.add.image(this.L.colX(g.c), this.L.rowY(g.r), gemTextureKey(this.profile, g.gem)).setDisplaySize(GEM_SIZE, GEM_SIZE);
      this.layer.add(img);
      return img;
    });

    // Her büyü topu bir grup taşa gider.
    const boltCount = Math.min(gems.length, MAX_BOLTS);
    const groups: number[][] = Array.from({ length: boltCount }, () => []);
    gems.forEach((_, i) => groups[i % boltCount].push(i));

    let soundPlayed = false;
    groups.forEach((group, b) => {
      const first = gems[group[0]];
      this.flyBolt(tx, ty, this.L.colX(first.c), this.L.rowY(first.r), b * 28, magic, witchEye ? 1.4 : 1, () => {
        if (!soundPlayed) {
          soundPlayed = true;
          sfx.shatter(gems.length, chain);
          if (witchEye) this.cameras.main.flash(300, 160, 255, 210);
        }
        for (const i of group) this.burst(gems[i], imgs[i]);
      });
    });

    let sx = 0;
    let sy = 0;
    for (const g of gems) {
      sx += this.L.colX(g.c);
      sy += this.L.rowY(g.r);
    }
    const n = Math.max(gems.length, 1);
    this.time.delayedCall(BOLT_MS, () => {
      if (points > 0) this.floatText(sx / n, sy / n, `+${points}`, 22 + Math.min(chain, 5) * 3, '#ffe6a8');
      if (chain >= 2) this.floatText(this.L.boardX + BOARD_W / 2, this.L.boardY + 60, `Zincir ×${chain}`, 30 + chain * 2, this.profile.accent);
    });
  }

  /** Asanın ucundan hedefe kavisli uçan ışık topu ve izi. */
  private flyBolt(x0: number, y0: number, x1: number, y1: number, delay: number, tint: number, size: number, onHit: () => void) {
    const cx = (x0 + x1) / 2 + Phaser.Math.Between(-40, 40);
    const cy = Math.min(y0, y1) - Phaser.Math.Between(60, 160);
    const orb = this.add
      .image(x0, y0, 'fx_dust')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.9 * size)
      .setDepth(41)
      .setVisible(false);
    const core = this.add.image(x0, y0, 'fx_dust').setBlendMode(Phaser.BlendModes.ADD).setScale(0.35 * size).setDepth(42).setVisible(false);
    const trail = this.add
      .particles(0, 0, 'fx_dust', {
        speed: { min: 4, max: 30 },
        lifespan: { min: 220, max: 480 },
        scale: { start: 0.55 * size, end: 0 },
        alpha: { start: 0.85, end: 0 },
        tint,
        blendMode: Phaser.BlendModes.ADD,
        frequency: 10,
        emitting: false,
      })
      .setDepth(40);
    trail.startFollow(orb);

    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(x0, y0),
      new Phaser.Math.Vector2(cx, cy),
      new Phaser.Math.Vector2(x1, y1),
    );
    const pos = new Phaser.Math.Vector2();
    this.tweens.addCounter({
      from: 0,
      to: 1,
      delay,
      duration: BOLT_MS,
      ease: 'Sine.in',
      onStart: () => {
        orb.setVisible(true);
        core.setVisible(true);
        trail.start();
      },
      onUpdate: (tw) => {
        curve.getPoint(tw.getValue() ?? 0, pos);
        orb.setPosition(pos.x, pos.y);
        core.setPosition(pos.x, pos.y);
      },
      onComplete: () => {
        orb.destroy();
        core.destroy();
        trail.stop();
        this.time.delayedCall(600, () => trail.destroy());
        onHit();
      },
    });
  }

  /** Taşın patlaması: içten parlama, kırık parçalar, renkli toz bulutu. */
  private burst(g: ClearedGem, img: Phaser.GameObjects.Image) {
    const x = this.L.colX(g.c);
    const y = this.L.rowY(g.r);
    const fx = this.fx.get(g.gem);
    const flash = this.add
      .image(x, y, img.texture.key)
      .setDisplaySize(GEM_SIZE, GEM_SIZE)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.9);
    this.layer.add(flash);
    const base = img.scaleX;
    this.tweens.add({ targets: flash, alpha: 0, scale: base * 1.5, duration: 260, onComplete: () => flash.destroy() });
    this.tweens.add({
      targets: img,
      scale: base * 1.18,
      duration: 70,
      yoyo: true,
      onComplete: () => {
        fx?.shards.explode(8, x, y);
        fx?.cloud.explode(7, x, y);
        fx?.sparks.explode(6, x, y);
        img.destroy();
      },
    });
  }

  private floatText(x: number, y: number, s: string, size: number, color: string, duration = 1100) {
    const t = this.add
      .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'italic' })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 6, true, true)
      .setDepth(50);
    this.tweens.add({ targets: t, y: y - 40, alpha: { from: 1, to: 0 }, duration, ease: 'Sine.out', onComplete: () => t.destroy() });
  }

  private onGameOver() {
    sfx.gameOver();
    this.cameras.main.shake(400, 0.006);
    const g = this.core;
    this.lastRecord = g.score > this.best;
    if (this.lastRecord) {
      this.best = g.score;
      saveBest(this.profile, g.score);
    }
    // Kısa bir gecikme: son basışlar kazara bir butonu tetiklemesin.
    this.time.delayedCall(700, () => this.showGameOver(this.lastRecord));
  }

  private showGameOver(record: boolean) {
    const g = this.core;
    this.dialog?.close();
    this.paused = true;
    this.dialog = showDialog(
      this,
      'Dolap taştı',
      `${record ? 'Yeni rekor!\n' : ''}Puan: ${g.score}\nSeviye ${g.level} · ${g.gemsCleared} taş · en uzun zincir ×${g.bestChain}`,
      [
        { label: 'Yeniden Başla', primary: true, keys: ['Enter', 'Space', 'KeyR'], onClick: () => this.restart() },
        { label: 'Ana Menü', keys: ['KeyM', 'Escape'], onClick: () => this.toMenu() },
      ],
    );
  }

  /** Yeni üçlü düşmeye başlayınca tılsımdaki taşlar yenilenir. */
  private refreshNext() {
    this.core.next.forEach((gem, i) => {
      const img = this.nextImgs[i];
      img.setTexture(gemTextureKey(this.profile, gem)).setDisplaySize(AMULET_GEM, AMULET_GEM);
      const s = img.scaleX;
      img.setAlpha(0).setScale(s * 0.6);
      this.tweens.add({ targets: img, alpha: 1, scale: s, delay: i * 60, duration: 260, ease: 'Back.out' });
    });
  }

  /** Yerleşik bir taşın yüzeyinde ara sıra ışık parıltısı. */
  private glint() {
    if (this.paused) return;
    const filled: [number, number][] = [];
    for (let r = CONFIG.hiddenRows; r < TOTAL_ROWS; r++)
      for (let c = 0; c < CONFIG.cols; c++) if (this.core.board.get(r, c) !== null) filled.push([r, c]);
    if (!filled.length) return;
    const [r, c] = filled[Phaser.Math.Between(0, filled.length - 1)];
    const s = this.add
      .image(this.L.colX(c) - CELL * 0.15, this.L.rowY(r) - CELL * 0.18, 'fx_glint')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0)
      .setAlpha(0.9);
    this.layer.add(s);
    this.tweens.add({ targets: s, scale: 0.45, angle: 45, duration: 260, yoyo: true, ease: 'Sine.inOut', onComplete: () => s.destroy() });
  }

  // ------------------------------------------------------------ çizim

  private place(img: Phaser.GameObjects.Image, gem: Gem, x: number, y: number, sx = 1, sy = 1) {
    const key = gemTextureKey(this.profile, gem);
    if (img.texture.key !== key) img.setTexture(key);
    const base = GEM_SIZE / img.width;
    img.setPosition(x, y).setScale(base * sx, base * sy).setVisible(true);
  }

  private draw(now: number) {
    const g = this.core;
    const G = CONFIG.collapseGravity;

    for (let r = 0; r < TOTAL_ROWS; r++) {
      for (let c = 0; c < CONFIG.cols; c++) {
        const img = this.cells[r][c];
        const gem = g.board.get(r, c);
        if (gem === null) {
          img.setVisible(false);
          continue;
        }
        const k = r * CONFIG.cols + c;
        let y = this.L.rowY(r);
        let sx = 1;
        let sy = 1;

        // Yerçekimiyle hızlanarak düşüş + hafif sekme
        const a = this.collapse.get(k);
        if (a) {
          const t = (now - a.start) / 1000;
          const dist = a.toR - a.fromR;
          const fallen = 0.5 * G * t * t;
          if (fallen < dist) {
            y = this.L.rowY(a.fromR + fallen);
          } else {
            const tl = Math.sqrt((2 * dist) / G);
            const p = (t - tl) / 0.12;
            if (p < 1) {
              const b = Math.sin(p * Math.PI) * Math.min(dist, 3) * 0.05;
              y = this.L.rowY(r) - b * CELL;
              sy = 1 - Math.sin(p * Math.PI) * 0.06;
              sx = 2 - sy;
            } else this.collapse.delete(k);
          }
        }

        // Kilitlenirken ezilme (ağırlık hissi)
        const sq = this.squash.get(k);
        if (sq !== undefined) {
          const p = (now - sq) / 140;
          if (p < 1) {
            const s = Math.sin(p * Math.PI);
            sy *= 1 - s * 0.09;
            sx *= 1 + s * 0.05;
            y += s * CELL * 0.04;
          } else this.squash.delete(k);
        }

        this.place(img, gem, this.L.colX(c), y, sx, sy);
      }
    }

    const p = g.piece;
    this.pieceImgs.forEach((img, i) => {
      if (!p) {
        img.setVisible(false);
        return;
      }
      this.place(img, p.gems[i], this.L.colX(p.col), this.L.rowY(p.row + p.progress + i));
    });

    // Düşen üçlünün sütunu, üçlüyle birlikte anında kayar
    if (p) this.colLight.setVisible(true).setX(this.L.colX(p.col));
    else this.colLight.setVisible(false);

    if (g.score !== this.shownScore) {
      if (this.shownScore >= 0 && g.score > this.shownScore) {
        this.tweens.add({ targets: this.texts.score, scale: { from: 1.1, to: 1 }, duration: 260, ease: 'Quad.out' });
      }
      this.shownScore = g.score;
      this.texts.score.setText(g.score.toLocaleString('tr-TR'));
    }
    this.texts.best.setText(`En iyi ${Math.max(this.best, g.score).toLocaleString('tr-TR')}`);
    this.texts.level.setText(`Seviye ${g.level}`);
    const stage = stageForLevel(g.level);
    this.texts.stage.setText(`${STAGE_NAMES[stage]} · ${stage + 1}/4`);
    if (stage < STAGE_LEVELS.length - 1) {
      const from = (STAGE_LEVELS[stage] - 1) * CONFIG.gemsPerLevel;
      const to = (STAGE_LEVELS[stage + 1] - 1) * CONFIG.gemsPerLevel;
      const f = Phaser.Math.Clamp((g.gemsCleared - from) / (to - from), 0, 1);
      this.setFill(f);
      this.texts.progress.setText(`Dönüşüme ${Math.max(0, to - g.gemsCleared)} taş`);
    } else {
      this.setFill(1);
      this.texts.progress.setText('Tüm güçler uyandı');
    }
  }
}
