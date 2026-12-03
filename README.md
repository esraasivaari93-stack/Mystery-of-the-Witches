# Mystery of the Witches — Cadıların Gizemi

Düşen üçlü taş sütunlarını eşleştirdiğin, mum ışığında geçen gerçekçi bir cadılık bulmaca oyunu.
Tasarım belgesi: [docs/OYUN_TASARIMI.md](docs/OYUN_TASARIMI.md)

## Çalıştırma

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # oyun mantığı testleri
npm run build      # dist/ klasörüne yayın sürümü
```

## Kontroller

| Eylem | Klavye | Dokunmatik |
|---|---|---|
| Sola / sağa | ← → (basılı tut: hızlı kayar) | Yatay kaydır |
| Döndür | ↑, X veya Z | Dokun |
| Hızlı düşür | ↓ | Aşağı sürükle ve tut |
| Bırak | Boşluk | Hızla aşağı kaydır |
| Duraklat | P / Esc | — |

## Proje yapısı

```
src/core/     Saf oyun mantığı (ızgara, eşleşme, zincir, puan). Görüntüden bağımsız, testli.
src/render/   Geçici çizimler, mumlar, sesler, yerleşim ölçüleri.
src/scenes/   Phaser sahneleri: Boot (görsel yükleme), Menu, Game.
tests/        Mantık testleri (Vitest).
public/assets Gerçek görseller ve manifest.json.
```

Dengeleme ayarları (hız, kilit süresi, Cadı Gözü sıklığı vb.): `src/core/config.ts`.

## Gerçek görselleri eklemek

Görseller gelene kadar oyun kodla çizilen geçici görsellerle çalışır. Bir görseli değiştirmek için
dosyayı `public/assets/` altına koyup `public/assets/manifest.json` içine anahtarını yazmak yeterli:

```json
{
  "images": {
    "gem_amethyst": "gems/amethyst.png",
    "bg_cottage": "backgrounds/cottage.jpg"
  }
}
```

| Anahtar | Ne | Önerilen ölçü |
|---|---|---|
| `gem_amethyst`, `gem_ruby`, `gem_emerald`, `gem_moonstone`, `gem_amber`, `gem_obsidian` | Taşlar | 256×256 şeffaf PNG |
| `gem_witch_eye` | Cadı Gözü | 256×256 şeffaf PNG |
| `bg_cottage` | Arka plan | 1920×1080 |
| `cabinet_frame` | Dolap çerçevesi (ortası şeffaf) | 328×650 oranında |
| `cabinet_back` | Dolabın iç arka yüzü | 276×598 oranında |
| `cabinet_glass` | Cam yansıması (yarı saydam) | 276×598 oranında |
| `parchment_side`, `parchment_small`, `parchment_wide` | Parşömen paneller | 250×300, 250×200, 460×300 |
| `candle_body`, `candle_flame` | Mum ve alev | 40×120, 24×48 |
