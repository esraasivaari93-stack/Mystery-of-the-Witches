// Türkçe karakterleri de kapsayan okunaklı serif yazı tipi (oyunla birlikte paketlenir)
import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-ext-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-ext-400-italic.css';
import '@fontsource/lora/latin-600.css';
import '@fontsource/lora/latin-ext-600.css';
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { SelectScene } from './scenes/SelectScene';
import { TitleScene } from './scenes/TitleScene';
import { BackdropScene } from './scenes/BackdropScene';
import { GameScene } from './scenes/GameScene';
import { HEIGHT, WIDTH } from './render/layout';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#0b0806',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true },
  scene: [BootScene, TitleScene, SelectScene, BackdropScene, GameScene],
});

// Geliştirme sürümünde testlerin oyuna erişebilmesi için
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
