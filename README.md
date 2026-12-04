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
| Ana menü (duraklatınca / oyun sonunda) | M | — |

## Ekranlar

Ana menü (Oyna · Nasıl Oynanır · Ses) → cadı seçimi → arka plan seçimi → oyun.
Oyunda cadının üstünde **Duraklat**, **Yeniden Başla** ve **Ana Menü** simgeleri var (klavyede P / R / M);
yeniden başlatma ve menüye dönüş onay ister.

### Oyun ekranı: cadının atölyesi

- Sonbahar temalı, kehribar ışıklı bir atölye: taş duvar, ahşap raflar, iksir şişeleri, taş zemin.
  Hepsi kodla çizilir (`src/render/workshop.ts`). Sağ duvardaki pencereden seçilen arka plan görünür.
- Cadı ve kedisi çerçevesiz, doğrudan atölyenin zemininde durur; ayaklarının altında temas gölgesi vardır.
- Tahta: mat koyu kahverengi zemin, ince ızgara, köşe süslü ince altın çerçeve. Düşen üçlünün sütunu
  hafif kehribar ışıkla aydınlanır ve üçlüyle birlikte kayar.
- Sağ kenarda daldan zincirle sarkan küçük **Sıradaki** tılsımı; altında puan ve en iyi puanın yazdığı
  ahşap levha ve dönüşüm ilerlemesiyle dolan iksir şişesi (seviye, cadının evresi, kalan taş).
- Cadının üstünde üç simge düğme: Duraklat, Yeniden Başla, Ana Menü (üzerine gelince adı görünür).
- Ekran oranına uyum: oyun ekranının genişliği 4:3 ile 16:9 arasında değişir (960–1280 sanal piksel).
  Dar ekranda önce dekor alanı daralır ve pencere gizlenir; tahta, hücreler, tılsım, göstergeler ve düğmeler
  aynı boyda kalır. Pencere oyun sırasında yeniden boyutlanırsa oyun kaldığı yerden sürer.
- Yazı tipi: Lora (Türkçe karakter desteği olan serif; `@fontsource/lora` ile pakete dahil).
- **Her seviyede yer değiştirme:** seviye atlanınca sıradaki üçlü geldiğinde cadı ışığa dönüşüp kaybolur,
  sahne aynalanır (cadı öbür yana, tılsım ve göstergeler karşı kenara geçer) ve cadı yeni yerinde belirir.
  Aşama değiştiyse dönüşüm o anda olur.

### Canlı karakterler

Cadı ve kedi tek parça resimlerdir; ince bir ızgaraya bölünüp köşeleri her karede bükülerek canlandırılır
(`src/render/Puppet.ts`).

- **Cadı** (`src/render/Witch.ts`): etekler ve pelerin kenarlara doğru güçlenen dalgalarla uçuşur,
  büyü yaparken esinti artar; saç uçları salınır; nefes alır; başı ve şapkası boyun çevresinde oynar.
  Asayı tutan eli salınır, büyüde asayı kaldırır (asanın ucundaki ışık eli izler).
  Yüz: göz kırpar, gülümser (ağız kenarları ve yanaklar kalkar, gözler kısılır), şaşırınca kaşları kalkar,
  taşlar tepeye yaklaşınca ve oyun bitince kaşlarını çatar.
- **Kedi** (`src/render/Cat.ts`): otururken nefes alır, başını oynatır, kuyruğunu sallar. Ara sıra kalkıp
  oyun tahtasının arkasından atölyenin öbür yanına yürür (`walk1..2.webp`), orada oyalanır, döner ve
  cadının eteğine sürünür (`rub1..2.webp`), sonra yanına oturur. Cadı o sırada ona dönüp gülümser.
- **Okşama** (ilk aşama): cadı çömelip kedisine uzanır, başını, sonra sırtını okşar (`pet1..3.webp`);
  ayakta duran cadı ile oturan kedi bu karelere yumuşak geçişle döner. Kareler yaşlı cadıyla çizildiği için
  sonraki aşamalarda cadı yalnızca kediye dönüp gülümser.
- Yürüme, sürünme ve okşama kareleri `tools/sheets/` altındaki iki sayfadan `tools/make_pets.py` ile
  ayıklanır (arka plan ve sürünme karelerindeki etek/çizme parçaları temizlenir, `src/render/catArt.ts`
  üretilir). Ay kedisinin ikinci sürünme karesi çizmeyle iç içe olduğu için kullanılmadı.
- Katmanlar: `witch1..4.webp` (kedisiz cadı) ve `cat1..4.webp`, `figure1..4.webp`'den `tools/make_layers.py`
  ile üretilir. Yüz, el, asa ucu ve kedi bilgileri `tools/faces.json`, `tools/hands.json`,
  `tools/cat_boxes.json` dosyalarındadır; betik bunları `src/render/rig.ts` olarak yazar.

## Cadılar (profiller)

Üç cadı var: **Orman**, **Ay** ve **Güneş Cadısı**. Her birinin kendi 3 arka planı,
kendi taş takımı ve büyü rengi var. Cadı yaşlı başlar, seviye 4, 7 ve 10'da bir sonraki aşamaya dönüşür.

- Cadı görselleri: `public/assets/profiles/<profil>/stage1..4.webp` (orijinal görseller `art/source/` içinde)
- Dekupe cadı + kedi figürleri: `figure1..4.webp` (oyunda bunlardan ayrılan `witch*`/`cat*` katmanları kullanılır). Aşama görsellerinden arka planı
  ayıklanarak üretilir (`tools/make_figures.py`; maskeler BiRefNet ve IS-Net modelleriyle çıkarıldı,
  modellerin kopardığı asa parçaları betikte elle tamamlanır).
- Arka planlar (her cadıya 3 tane, oyuncu seçer; seçim cadı başına hatırlanır): `public/assets/profiles/<profil>/bg1..3.jpg`
  - Orman: Eğrelti Serası, Meşe Kütüphanesi, Ay Işığında Huş Ormanı
  - Ay: Ametist Mağarası, Hilal Gölü, Yıldız Gözlemevi
  - Güneş: Nar Bahçesi, Bakır Demirhane, Kızıl Simyahane
- Profil tanımları, taş takımları, asa ucu konumları: `src/render/profiles.ts`

Geliştirme sürümünde (`npm run dev`) oyun sırasında **L** tuşu seviyeyi bir artırır, adrese `?seviye=7`
eklenirse oyun o seviyeden başlar. Bunlar dönüşümleri hızlıca denemek içindir.

## Proje yapısı

```
src/core/     Saf oyun mantığı (ızgara, eşleşme, zincir, puan). Görüntüden bağımsız, testli.
src/render/   Geçici çizimler, mumlar, sesler, yerleşim ölçüleri.
src/scenes/   Phaser sahneleri: Boot, Title (ana menü), Select (cadı), Backdrop (arka plan), Game.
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
    "gem_forest_amber": "gems/forest/amber.png",
    "gem_moon_amethyst": "gems/moon/amethyst.png"
  }
}
```

| Anahtar | Ne | Önerilen ölçü |
|---|---|---|
| `gem_<profil>_<taş>` ör. `gem_forest_amber`, `gem_moon_star_sapphire`, `gem_sun_pearl` | Taşlar (taş kimlikleri `src/render/profiles.ts` içinde) | 256×256 şeffaf PNG |
| `gem_<profil>_eye` | Cadı Gözü | 256×256 şeffaf PNG |
| — | Arka planlar için dosyanın (`bg1..3.jpg`) üzerine yazın; küçük resimler `bg1..3_thumb.jpg` | 1672×941 ya da 16:9 |
| `cabinet_frame` | Dolap çerçevesi (ortası şeffaf) | 328×650 oranında |
| `cabinet_back` | Dolabın iç arka yüzü | 276×598 oranında |
| `cabinet_glass` | Cam yansıması (yarı saydam) | 276×598 oranında |
| `parchment_side`, `parchment_small`, `parchment_wide` | Parşömen paneller | 250×300, 250×200, 460×300 |
| `candle_body`, `candle_flame` | Mum ve alev | 40×120, 24×48 |
