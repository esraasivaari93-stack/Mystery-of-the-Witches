import Phaser from 'phaser';

/** Bir köşenin bükülmüş konumunu yazan işlev (resim pikselleri, y aşağı). */
export type Deform = (i: number, x: number, y: number, out: { x: number; y: number }) => void;

/**
 * Tek bir resmi ince bir ızgaraya bölüp köşelerini her karede yeniden konumlayan
 * kukla. Kıyafet dalgalanması, nefes, baş ve el hareketi gibi kemiksiz hareketler
 * resmi yerinden bükerek yapılır.
 *
 * Resim, alt-orta noktası (ayaklar) nesnenin konumuna gelecek biçimde çizilir.
 */
export class Puppet {
  readonly mesh: Phaser.GameObjects.Mesh;
  /** Izgara köşelerinin resimdeki dinlenme konumları. */
  readonly px: Float32Array;
  readonly py: Float32Array;
  readonly w: number;
  readonly h: number;
  private readonly idx: number[];
  private readonly ox: Float32Array;
  private readonly oy: Float32Array;

  /**
   * @param xs, ys ızgaranın sütun ve satır çizgileri (piksel, sıralı)
   * @param color köşelere uygulanan ton
   */
  constructor(scene: Phaser.Scene, key: string, xs: number[], ys: number[], color = 0xffffff) {
    const frame = scene.textures.getFrame(key);
    this.w = frame.width;
    this.h = frame.height;
    const nx = xs.length;
    const ny = ys.length;
    const n = nx * ny;
    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
    this.ox = new Float32Array(n);
    this.oy = new Float32Array(n);
    const verts: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const alphas: number[] = [];
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        this.px[k] = xs[i];
        this.py[k] = ys[j];
        verts.push(xs[i] - this.w / 2, this.h - ys[j]);
        uvs.push(xs[i] / this.w, ys[j] / this.h);
        colors.push(color);
        alphas.push(1);
      }
    }
    const idx: number[] = [];
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i;
        const b = a + 1;
        const c = a + nx;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    this.idx = idx;
    this.mesh = scene.add.mesh(0, 0, key);
    this.mesh.addVertices(verts, uvs, idx, false, undefined, colors, alphas);
    this.mesh.hideCCW = false;
    this.mesh.ignoreDirtyCache = true;
    this.mesh.setOrtho(this.mesh.width, this.mesh.height);
  }

  /** Bütün köşeleri verilen bükme işlevine göre yeniden konumlar. */
  update(deform: Deform) {
    const out = { x: 0, y: 0 };
    const { px, py, ox, oy } = this;
    for (let k = 0; k < px.length; k++) {
      deform(k, px[k], py[k], out);
      ox[k] = out.x - this.w / 2;
      oy[k] = this.h - out.y;
    }
    const v = this.mesh.vertices;
    const idx = this.idx;
    for (let k = 0; k < idx.length; k++) {
      const vert = v[k];
      vert.x = ox[idx[k]];
      vert.y = oy[idx[k]];
    }
  }

  destroy() {
    this.mesh.destroy();
  }
}

/**
 * Sütun/satır çizgileri: genelde `step` aralıklı, verilen bölgelerde `fine` aralıklı.
 */
export function gridLines(len: number, step: number, fine: [number, number][] = [], fineStep = 4): number[] {
  const set = new Set<number>();
  for (let a = 0; a < len; a += step) set.add(Math.round(a));
  set.add(len);
  for (const [a, b] of fine) for (let x = Math.max(0, a); x <= Math.min(len, b); x += fineStep) set.add(Math.round(x));
  const sorted = [...set].sort((a, b) => a - b);
  // Kaba ve ince çizgiler üst üste binmesin
  return sorted.filter((x, i) => i === 0 || x - sorted[i - 1] >= 2 || x === len);
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
