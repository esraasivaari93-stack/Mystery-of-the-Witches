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

Ana menü (Oyna · Nasıl Oynanır · Ses) → arka plan seçimi → oyun. (Birden çok cadı açıksa arada cadı seçimi gelir.)
Oyunda cadının üstünde **Duraklat**, **Yeniden Başla** ve **Ana Menü** simgeleri var (klavyede P / R / M);
yeniden başlatma ve menüye dönüş onay ister.

### Oyun ekranı

- Arka plan seçme ekranında seçilen manzara bütün oyun ekranını kaplar. Taşlar, yazılar ve cadı
  okunur kalsın diye üstüne kodla çizilen hafif bir gölge düşer: kenarlar ve zemin koyulaşır, tahtanın
  arkasında yumuşak gölge olur (`backdropShade`, `src/render/workshop.ts`).
- Cadı ve kedisi çerçevesiz, doğrudan manzaranın önünde durur; ayaklarının altında temas gölgesi vardır.
- Tahta: mat koyu kahverengi zemin, ince ızgara, köşe süslü ince altın çerçeve. Düşen üçlünün sütunu
  hafif kehribar ışıkla aydınlanır ve üçlüyle birlikte kayar.
- Sağ kenarda zincirle sarkan küçük **Sıradaki** tılsımı; altında puan ve en iyi puanın yazdığı
  ahşap levha ve dönüşüm ilerlemesiyle dolan iksir şişesi (seviye, cadının evresi, kalan taş).
- Cadının üstünde üç simge düğme: Duraklat, Yeniden Başla, Ana Menü (üzerine gelince adı görünür).
- Ekran oranına uyum: oyun ekranının genişliği 4:3 ile 16:9 arasında değişir (960–1280 sanal piksel).
  Dar ekranda önce dekor alanı daralır; tahta, hücreler, tılsım, göstergeler ve düğmeler
  aynı boyda kalır. Pencere oyun sırasında yeniden boyutlanırsa oyun kaldığı yerden sürer.
- Yazı tipi: Lora (Türkçe karakter desteği olan serif; `@fontsource/lora` ile pakete dahil).
- **Seviye atlama:** cadı ve tahta yerinde kalır; tahtanın ortasında yeni seviye yazar. Aşama değiştiyse
  (seviye 4, 7, 10) cadı olduğu yerde asasını kaldırır, ışık patlar ve yeni aşamaya dönüşür.
  (Eskiden her seviyede cadı ile tahta yer değiştiriyordu; bu kaldırıldı. Ayna yerleşimin kodu duruyor.)

### Canlı karakterler

Cadı ve kedi, ortak tuvalde çizilmiş 12 fps kliplerden oynatılır; resimler bükülmez.

- **Cadı** (`src/render/Witch.ts`): ayakta beklerken nefes alır (`idle`). Taş temizlenince asasını
  kaldırıp indirir (`cast`); aşama dönüşümünde de aynı klip oynar, zirvede ışık
  patlar ve yeni aşamanın cadısı asasını indirir.
- **Okşama**: cadı çömelir (`crouch`), kediye uzanır (`reach`), başını ve sırtını 2–3 kez okşar (`pet`),
  aynı yoldan kalkar. Okşamada kedi cadının karelerindedir; ayrı oturan kedi başta ve sonda örtüşerek
  geçer. Kedi sürtünüp oturunca ve ara sıra kendiliğinden olur.
- **Kedi** (`src/render/Cat.ts`): cadının yanında oturur, kuyruğunu ve kulaklarını oynatır (`sit`).
  Ara sıra kalkar (`rise`), gerekirse döner (`turn`), cadının ve tahtanın arkasından öbür yana yürür
  (`walk`), orada oturup oyalanır, geri gelir, başını cadının eteğine sürter (`rub`) ve yerine oturur.
- Kareler tahta ile ekran kenarı arasına sığacak biçimde yerleşir. Cadı her zaman tahtaya bakar: çizimde
  öbür yana dönükse (ör. Ay Cadısı 2–4. aşama) kareler yatay çevrilir, kedi de onunla birlikte yer değiştirir.
- Dosyalar `cadi-kedi-12fps` klasöründen `tools/make_anim.py` ile üretilir. Cadı kareleri iki
  katmandır (`asa` alta, `asasiz` üste). Ayakta bekleme ve büyü karelerinden oturan kedi çıkarılır
  (kedi klasöründeki oturan kediyle eşlenip renge göre ayrılır); aynı kareler tek dosyaya iner
  ve en çok 4096×4096 boyutlu ızgara sayfalarına dizilir (`public/assets/anim/<profil>/s<aşama>_<k>.webp`,
  `c_<k>.webp`, Phaser `spritesheet` olarak yüklenir; `src/render/animArt.ts`: sayfa düzeni, klip
  sıraları, ayak hizası, kedinin yeri ve ölçeği, etek kenarı, her karede asanın başı).
- **Test menüsü (geçici):** Duraklat → Test (T): sonraki aşamaya geç (seviye 1, 4, 7, 10; sonuncudan
  başa döner) ya da kedi okşamasını hemen başlat (O). Animasyonları oynamadan denemek içindir.
- **24 fps video kareleri (deneme):** Yapay zekâ ile üretilmiş video klipler karelere çevrilip bir aşamanın
  bekleme, iniş, uzanma ve okşama kliplerinin yerine geçebilir; büyü 12 fps kalır. Şimdilik yalnızca
  Ay Cadısı 2. aşamada var. Üretim: `python3 tools/make_anim.py <cadi-kedi-12fps> <runway-cikti>`;
  `runway-cikti/<cadı>-asama-<n>/{ayakta-bekleme-24,inis-24,oksama-24}` klasörü olan aşamalar 24 fps
  oynar (`animArt.ts` içinde `fps`). Video kareleri tek katmandır; asanın ucu en yakın 12 fps kareden alınır.
- Oyun yalnızca seçili cadının o anki aşamasını yükler; bir sonraki aşama oyun sürerken arka planda
  gelir, gerekmeyenler bellekten atılır.

## Cadılar (profiller)

Şu an oyunda yalnızca **Ay Cadısı** (esmer, kara kedili) açık; geliştirme onun üzerinden sürüyor.
**Orman** ve **Güneş Cadısı**nın kodu ve görselleri duruyor; `src/render/profiles.ts` içindeki
`ACTIVE_PROFILE_IDS` listesine eklenince geri gelirler ve cadı seçme ekranı kendiliğinden açılır
(ileride sihir tozuyla satın alınan karakterler olarak düşünülüyor). Her cadının kendi 3 arka planı,
kendi taş takımı ve büyü rengi var. Cadı yaşlı başlar, seviye 4, 7 ve 10'da bir sonraki aşamaya dönüşür.

- Cadı görselleri: `public/assets/profiles/<profil>/stage1..4.webp` (orijinal görseller `art/source/` içinde)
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
