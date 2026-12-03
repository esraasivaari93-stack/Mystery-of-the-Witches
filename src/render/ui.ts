import Phaser from 'phaser';
import { FONT, HEIGHT, INK, WIDTH } from './layout';
import { sfx } from './Sfx';

export interface ButtonOptions {
  w?: number;
  h?: number;
  size?: number;
  /** Vurgulu (ana eylem) buton. */
  primary?: boolean;
  depth?: number;
}

export type Button = Phaser.GameObjects.Container & { setLabel(s: string): void };

/** Pirinç kenarlı, koyu ahşap buton. Fare, dokunma; üzerine gelince parlar. */
export function makeButton(scene: Phaser.Scene, x: number, y: number, label: string, onClick: () => void, opts: ButtonOptions = {}): Button {
  const w = opts.w ?? 240;
  const h = opts.h ?? 54;
  const size = opts.size ?? 22;
  const g = scene.add.graphics();
  const text = scene.add
    .text(0, 0, label, { fontFamily: FONT, fontSize: `${size}px`, color: opts.primary ? '#fff1cc' : '#f1dfb8' })
    .setOrigin(0.5);

  const paint = (state: 'idle' | 'hover' | 'down') => {
    g.clear();
    const fill = opts.primary ? (state === 'idle' ? 0x5a2f12 : 0x7a4119) : state === 'idle' ? 0x2a180c : 0x3e2512;
    g.fillStyle(0x000000, 0.45).fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, 12);
    g.fillStyle(fill, 0.96).fillRoundedRect(-w / 2, -h / 2, w, h, 12);
    g.fillStyle(0xffffff, state === 'idle' ? 0.05 : 0.1).fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h / 2 - 3, 9);
    g.lineStyle(1.5, state === 'idle' ? 0xc29a52 : 0xf0cf84, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
  };
  paint('idle');

  const btn = scene.add.container(x, y, [g, text]) as Button;
  btn.setSize(w, h);
  btn.setInteractive({ useHandCursor: true });
  if (opts.depth !== undefined) btn.setDepth(opts.depth);
  btn.on('pointerover', () => paint('hover'));
  btn.on('pointerout', () => {
    paint('idle');
    btn.setScale(1);
  });
  btn.on('pointerdown', () => {
    paint('down');
    btn.setScale(0.97);
  });
  btn.on('pointerup', () => {
    paint('hover');
    btn.setScale(1);
    sfx.unlock();
    sfx.tick();
    onClick();
  });
  btn.setLabel = (s: string) => text.setText(s);
  return btn;
}

export interface DialogButton {
  label: string;
  onClick: () => void;
  primary?: boolean;
  /** Bu butonu tetikleyen klavye tuşları (KeyboardEvent.code), ör. ['Enter']. */
  keys?: string[];
}

export interface Dialog {
  close(): void;
}

/**
 * Ekranın ortasında parşömen üzerinde başlık, metin ve butonlar.
 * Arkasındaki her şeyi tıklamaya kapatır.
 */
export function showDialog(scene: Phaser.Scene, title: string, body: string, buttons: DialogButton[]): Dialog {
  const depth = 200;
  const dim = scene.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.62).setInteractive();
  const t = scene.add
    .text(WIDTH / 2, 0, title, { fontFamily: FONT, fontSize: '38px', color: INK, fontStyle: 'italic' })
    .setOrigin(0.5, 0);
  const b = scene.add
    .text(WIDTH / 2, 0, body, { fontFamily: FONT, fontSize: '19px', color: INK, align: 'center', lineSpacing: 7 })
    .setOrigin(0.5, 0);

  // İçeriğe göre dikey yerleşim, ortalanmış
  const btnH = 50;
  const contentH = t.height + 22 + b.height + 34 + btnH;
  const top = HEIGHT / 2 - contentH / 2;
  t.setY(top);
  b.setY(top + t.height + 22);
  const btnY = top + t.height + 22 + b.height + 34 + btnH / 2;

  const bw = buttons.length > 2 ? 170 : 200;
  const gap = 14;
  const total = buttons.length * bw + (buttons.length - 1) * gap;
  const sheetW = Math.max(520, b.width + 110, total + 90);
  const sheetH = contentH + 100;
  const sheet = scene.add.image(WIDTH / 2, HEIGHT / 2, 'parchment_wide').setDisplaySize(sheetW, sheetH);
  const btnObjs = buttons.map((d, i) =>
    makeButton(scene, WIDTH / 2 - total / 2 + bw / 2 + i * (bw + gap), btnY, d.label, () => fire(d), {
      w: bw,
      h: btnH,
      size: 19,
      primary: d.primary,
    }),
  );
  const root = scene.add.container(0, 0, [dim, sheet, t, b, ...btnObjs]).setDepth(depth).setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 220 });

  let closed = false;
  const kb = scene.input.keyboard;
  const onKey = (e: KeyboardEvent) => {
    const d = buttons.find((x) => x.keys?.includes(e.code));
    if (d && !e.repeat) fire(d);
  };
  kb?.on('keydown', onKey);

  const close = () => {
    if (closed) return;
    closed = true;
    kb?.off('keydown', onKey);
    root.destroy();
  };
  function fire(d: DialogButton) {
    if (closed) return;
    close();
    d.onClick();
  }
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, close);
  return { close };
}

/** Sahneyi kararan bir geçişle değiştirir. */
export function goTo(scene: Phaser.Scene, key: string, ms = 400) {
  if (scene.registry.get('transitioning')) return;
  scene.registry.set('transitioning', true);
  scene.cameras.main.fadeOut(ms, 0, 0, 0);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
    scene.registry.set('transitioning', false);
    scene.scene.start(key);
  });
}

/** Tam ekranı kaplayan arka plan görseli (oranı korur, taşanı kırpar). */
export function coverImage(scene: Phaser.Scene, key: string) {
  const img = scene.add.image(WIDTH / 2, HEIGHT / 2, key);
  img.setScale(Math.max(WIDTH / img.width, HEIGHT / img.height));
  return img;
}

/** Gölgeli başlık yazısı (görsel arka planlar üzerinde okunur kalsın diye). */
export function shadowText(scene: Phaser.Scene, x: number, y: number, s: string, size: number, color = '#f1dfb8', italic = false) {
  return scene.add
    .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: italic ? 'italic' : 'normal', align: 'center' })
    .setOrigin(0.5)
    .setShadow(0, 3, '#000000', 10, true, true);
}
