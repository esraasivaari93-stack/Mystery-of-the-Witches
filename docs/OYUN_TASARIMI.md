# Mystery of the Witches — Oyun Tasarım Belgesi (Taslak v0.2)

> Düşen üçlü sütunları eşleştirme türünde, gerçekçi görsel ve fiziksel his hedefleyen,
> cadılık temalı bir bulmaca oyunu. Tür mekaniği 1990'ların düşen-mücevher oyunlarından
> esinlenir; isim, karakter, görsel, müzik ve bölüm tasarımı tamamen bize özgüdür.

---

## 1. Oyunun Özü

**Tek cümle:** 17. yüzyılda lanetli bir köyde, kaybolan bir cadının gizemini çözmek için
onun simya dolabındaki büyülü taşları eşleştirip iksirleri yeniden damıtıyorsun.

**Temel duygu:** Hızlı refleks değil, *dikkatli ve dokunsal* bir bulmaca. Mum ışığında,
ağır ve gerçek hissettiren taşlar; her eşleşme bir ritüelin parçası.

**Arcade'den farkımız (gerçekçilik):**

| Konu | Klasik arcade | Bizim oyun |
|---|---|---|
| Düşüş | Hücre hücre zıplar | Akıcı, yerçekimi ivmeli düşüş; hücreye oturunca hafif "oturma" titreşimi |
| Taşlar | Düz renkli kareler | Gerçek mineral dokulu taşlar (ışık kırılması, parlama, yüzey kusurları) |
| Yok olma | Yanıp söner, kaybolur | Taş çatlar, toza/kıvılcıma dönüşür; malzemeye göre farklı efekt |
| Ses | Bip sesleri | Taşın türüne göre gerçek çarpma/tıkırtı sesleri, ortam sesleri (mum, rüzgâr, ahşap gıcırtısı) |
| Arayüz | Parlak sayılar, yazılar | Diegetik arayüz: puan bir parşömende, seviye bir mum üzerinde, sıradaki taşlar bir tepside |
| Hız | Seviyeyle sert artar | Daha yumuşak eğri; zorluk daha çok engel ve hedeflerle gelir |

---

## 2. Temel Oynanış

### 2.1 Oyun alanı
- Izgara: **6 sütun × 13 satır** (üstte görünmeyen 3 satırlık giriş alanı).
- Görsel olarak: cadının eski ahşap ve camdan **simya dolabı**; taşlar camın arkasında
  rafa düşüyor gibi.

### 2.2 Düşen parça
- Her parça **dikey 3 taştan** oluşan bir sütundur.
- Oyuncu:
  - sütunu **sola / sağa** kaydırır,
  - taşların **sırasını döndürür** (alt → orta → üst döngüsü),
  - **yumuşak düşüş** (hızlandırma) veya **sert düşüş** (anında indir) yapar.
- **Kilitlenme gecikmesi:** Parça yere değdikten sonra ~0.5 sn boyunca hâlâ kaydırılıp
  döndürülebilir. Gerçekçi "oturma" hissini bu süre ve küçük bir sekme animasyonu verir.

### 2.3 Eşleşme kuralı
- Aynı türden **3 veya daha fazla taş** yatay, dikey veya **çapraz** sıralanınca yok olur.
- Aynı anda birden fazla çizgi oluşursa hepsi birlikte silinir.
- Silinen taşların üstündekiler yerçekimiyle **ivmeli olarak** düşer; yeni eşleşmeler
  oluşursa **zincir (kombo)** sayılır.

### 2.4 Oyunun bitişi
- Yeni parça giriş alanına sığamazsa oyun biter (dolap taşar, cam çatlar).

### 2.5 Özel parça: Cadı Gözü
- Nadiren (ör. her ~40 parçada bir) düşen, üç gözden oluşan özel sütun.
- Yere oturduğunda **altındaki taşın türündeki tüm taşları** tahtadan siler.
- Görsel: içinde göz bebeği kıpırdayan, yarı saydam opal küre.

---

## 2.6 Cadı Profilleri (v0.2)

Oyuncu ana menüde üç cadıdan birini seçer. Her cadının **kendi arka planı, kendi 6 taşlık takımı
ve kendi büyü rengi** vardır. Her cadı **4 aşamadan** geçer: yaşlı ve çirkin başlar, seviye
ilerledikçe gençleşip güçlenir. Ekranın solunda çerçeveli portresi durur.

| Profil | Büyü rengi | Taş takımı (6 taş, hepsinin silueti farklı) |
|---|---|---|
| **Orman Cadısı** — Üvez dalının bekçisi | Yeşil | Zümrüt Yaprağı, Üvez Lalı, Kehribar, Dağ Kristali, Turkuaz, Kara Kehribar |
| **Ay Cadısı** — Mor salkımların kâhini | Mor | Ametist, Ay Taşı (hilal), Lal, Yıldız Safiri, Sitrin, Obsidyen |
| **Güneş Cadısı** — Şafak ışığının taşıyıcısı | Altın | Güneş Taşı, Altın Topaz, İnci, Peridot, Akuamarin, Tanzanit |

**Aşamalar** (Sonsuz modda seviyeye bağlı; `src/core/config.ts` → `STAGE_LEVELS`):

| Aşama | Ad | Başladığı seviye |
|---|---|---|
| 1 | Yaşlı Cadı | 1 |
| 2 | Bilge Cadı | 4 |
| 3 | Genç Cadı | 7 |
| 4 | Kudretli Cadı | 10 |

Aşama değişince portre ışık patlamasıyla bir sonraki görsele dönüşür. Hikâye modunda aşamalar
bölümlere bağlanacak.

**Büyü ve patlama:** Taşlar eşleştiğinde cadının asasının ucu parlar, oradan çıkan ışık topları
kavis çizerek taşlara uçar. Ulaştığı taş içten parlar, kırılır ve **kendi renginde bir toz bulutu**
çıkararak dağılır.

---

## 3. Taşlar (Mineraller)

> v0.2 notu: Taşlar artık profile göre değişiyor (bkz. 2.6). Aşağıdaki tablo ilk taslaktır.

Altı temel taş. Her birinin **farklı rengi VE farklı silueti** olacak (renk körlüğü
erişilebilirliği için şart).

| # | Taş | Renk | Siluet | Silinme efekti | Hikâyedeki anlamı |
|---|---|---|---|---|---|
| 1 | Ametist | Mor | Uzun altıgen kristal | Mor kristal kırıkları | Koruma |
| 2 | Lal (Kan Taşı) | Koyu kırmızı | Damla | Kırmızı buhar | Kan bağı / lanet |
| 3 | Zümrüt | Yeşil | Kare kesim | Yaprak benzeri kıvılcım | Şifa otları |
| 4 | Ay Taşı | Süt beyazı / mavi yansıma | Yuvarlak kabaşon | Gümüş toz | Kehanet |
| 5 | Kehribar | Bal sarısı | Düzensiz, içinde böcek | Erime, damlama | Hafıza / geçmiş |
| 6 | Obsidyen | Siyah, cam parlaklığı | Keskin kenarlı parça | Cam kırılması | Karanlık büyü |

- İlk seviyelerde **4 taş türü**, ilerledikçe 5 ve 6'ya çıkılır (zorluğu hızdan çok çeşitlilik artırır).

---

## 4. Engeller (Hikâye modunda kademeli açılır)

| Engel | Davranış |
|---|---|
| **Lanetli Taş** | Normal taş gibi görünür ama üstünde mühür vardır; silinmesi için yanında **iki kez** eşleşme olması gerekir. |
| **Kök** | Belli aralıklarla tabandan bir sıra kök/sarmaşık yükselir (alttan çöp satırı). Yanında eşleşme yapınca kurur. |
| **Sis** | "Sıradaki parça" önizlemesini gizler. |
| **Mühürlü Hücre** | Tahtada taş giremeyen, sadece yanındaki eşleşmeyle açılan hücre. |
| **Söndürülen Mum** | Süre baskısı: mum erimeden hedefe ulaşılmalı. |

---

## 5. Oyun Modları

1. **Hikâye Modu (ana mod)** — 5 bölüm × ~8 seviye. Her seviyenin bir hedefi vardır:
   - "12 Ametist topla", "3 lanetli taşı kır", "4'lü zincir yap", "Kökler tepeye ulaşmadan 30 parça yerleştir" vb.
   - Seviye aralarında kısa, görsel-roman tarzı hikâye sahneleri (çizimler + metin).
2. **Sonsuz Ritüel** — klasik mod; oyun bitene kadar oyna, hız ve taş çeşidi kademeli artar.
3. **(İleride) Günlük Kehanet** — herkes için aynı tohumla üretilmiş günlük tahta, skor tablosu.

---

## 6. Hikâye Taslağı

- **Ortam:** 1600'ler, sisli bir dağ köyü: *Kuzgunyurdu* (isim değişebilir).
- **Kahraman:** Köye çağrılan genç bir şifacı / çırak cadı.
- **Gizem:** Köyün bilge kadını *Morwen Ana* bir gece ortadan kaybolmuş; geride yalnızca
  kilitli simya dolabı ve yarım kalmış bir büyü kitabı kalmış. Köylüler cadı avına hazırlanıyor.
- **Bölümler:**
  1. **Kulübe** — dolabı açmayı öğrenmek (öğretici seviyeler).
  2. **Orman** — kayıp otları ve köklerin izini sürmek (Kök engeli).
  3. **Köy Kilisesi** — lanetli mühürler (Lanetli Taş).
  4. **Bataklık** — sisler ve hayaletler (Sis engeli).
  5. **Ay Tutulması** — gerçek suçlunun ortaya çıktığı final ritüeli.
- Her bölüm sonunda büyü kitabına bir sayfa eklenir (ilerleme + koleksiyon hissi).

---

## 7. Puanlama ve İlerleme

- **Temel puan:** silinen taş başına 10.
- **Uzun çizgi bonusu:** 4'lü ×1.5, 5'li ve üstü ×2.
- **Zincir çarpanı:** 1., 2., 3. zincir … → ×1, ×2, ×3 …
- **Seviye çarpanı** (Sonsuz modda).
- **Formül:** `puan = taş_sayısı × 10 × çizgi_bonusu × zincir_no × seviye`
- **Seviye atlama (Sonsuz):** her 30 silinen taşta bir; düşme hızı yumuşak bir eğriyle artar.
- **Hikâye modu yıldızları:** her seviyede hedef + puan eşiklerine göre 1–3 mum.

---

## 8. Kontroller

| Eylem | Klavye | Gamepad | Dokunmatik (mobil) |
|---|---|---|---|
| Sola / sağa | ← / → | D-pad | Sola/sağa kaydır |
| Taşları döndür | ↑ veya X | A | Dokun |
| Yumuşak düşüş | ↓ | D-pad aşağı | Aşağı sürükle |
| Sert düşüş | Boşluk | B | Hızlıca aşağı kaydır |
| Duraklat | Esc / P | Start | Duraklat düğmesi |

---

## 9. Görsel ve Ses Yönü

**Görsel:**
- Gerçekçi, karanlık ama sıcak palet: koyu ahşap, pirinç, eski cam, parşömen; tek ışık
  kaynağı olarak mumlar.
- Taşlar yüksek çözünürlüklü, gerçekçi render veya fotoğraf tabanlı; hafif dinamik
  parlama (ışık yansıması) efekti kodla eklenir.
- Arka plan bölüme göre değişir (kulübe, orman, kilise, bataklık, tutulma).
- Ekran kompozisyonu (16:9 yatay):
  ```
  ┌───────────────────────────────────────────────┐
  │  [Büyü kitabı / hedef]   ┌──────┐  [Sıradaki]  │
  │   parşömen paneli        │ DOLAP│   tepsi      │
  │                          │ 6×13 │              │
  │  [Puan - parşömen]       │      │  [Seviye -   │
  │                          │      │   mum]       │
  │                          └──────┘              │
  └───────────────────────────────────────────────┘
  ```
- Mobil (dikey) için dolap ortada, paneller üstte ve altta.

**Ses:**
- Her taş türü için 2–3 varyasyonlu çarpma ve kırılma sesi.
- Zincir arttıkça yükselen, koro/fısıltı katmanları.
- Bölüme özel ortam sesi + sakin, orijinal müzik.

---

## 10. Teknik Mimari (Öneri)

- **Platform:** Web (masaüstü + mobil tarayıcı). İleride Electron/Capacitor ile paketlenebilir.
- **Teknoloji:** TypeScript + **Phaser 3** (sprite, animasyon, ses, girdi yönetimi) + Vite.
- **İlke:** Oyun mantığı görüntüden tamamen ayrı.
  - `core/` — saf TypeScript: ızgara, parça, eşleşme bulma, zincir çözme, puan. Birim testli.
  - `render/` — Phaser sahneleri; sadece `core`'un durumunu çizer.
  - Böylece görseller değişse de mantık bozulmaz; görseller sonradan kolayca takılır.

**Klasör yapısı:**
```
src/
  core/        Board.ts, Piece.ts, Matcher.ts, Scoring.ts, Rng.ts
  modes/       StoryMode.ts, EndlessMode.ts, levels/*.json
  scenes/      BootScene, MenuScene, GameScene, StoryScene, PauseScene
  render/      GemSprite.ts, Effects.ts, Hud.ts
  audio/
public/assets/
  gems/  board/  backgrounds/  ui/  story/  fx/  audio/
tests/
docs/
```

**Oyun döngüsü:** Sabit zaman adımlı mantık (ör. 60 Hz), görüntü ara değerlemeli
(interpolasyon) — akıcı düşüşün temeli bu.

**Durum makinesi:** `Spawn → Falling → Locking → Resolving (eşleş/sil/düş, zincir döngüsü) → Spawn` / `GameOver`.

---

## 11. Görsel Teslim Listesi (Senden gelecek görseller için)

Görselleri entegre ederken bu isim ve ölçüler kullanılırsa doğrudan takılır;
farklı ölçüler de olur, ben uyarlarım.

| Klasör | Dosya | Önerilen ölçü | Not |
|---|---|---|---|
| `gems/` | `amethyst.png`, `ruby.png`, `emerald.png`, `moonstone.png`, `amber.png`, `obsidian.png` | 256×256, şeffaf PNG | Taş hücreyi ~%90 doldursun |
| `gems/` | `witch_eye.png` | 256×256 | Özel parça |
| `gems/` | `cursed_overlay.png`, `root.png`, `sealed_cell.png` | 256×256 | Engeller |
| `board/` | `cabinet_frame.png` | ~900×1600 | Ortası şeffaf (ızgaranın görüneceği alan) |
| `board/` | `cabinet_back.png` | ızgara oranında | Taşların arkasındaki doku |
| `backgrounds/` | `cottage.jpg`, `forest.jpg`, `church.jpg`, `swamp.jpg`, `eclipse.jpg` | 1920×1080 | |
| `ui/` | `parchment_panel.png`, `candle.png`, `tray.png`, butonlar | serbest | |
| `story/` | sahne çizimleri, karakter portreleri | 1920×1080 / 1024×1024 | |
| `fx/` | kıvılcım, toz, duman parçacıkları | 64×64 | İsteğe bağlı; yoksa kodla üretilir |

Görseller gelene kadar oyun **geçici (placeholder) çizimlerle** tamamen oynanabilir olacak.

---

## 12. Yol Haritası

1. **Prototip (çekirdek)** — ızgara, düşen sütun, döndürme, eşleşme, zincir, oyun sonu; placeholder grafikler. ✅ Oynanabilir ilk sürüm.
2. **His (gerçekçilik)** — ivmeli düşüş, oturma animasyonu, kırılma efektleri, sesler.
3. **Görsel entegrasyon** — senin vereceğin görsellerin takılması.
4. **Sonsuz Ritüel modu** — seviye eğrisi, Cadı Gözü, skor kaydı.
5. **Hikâye modu** — seviye hedefleri, engeller, hikâye sahneleri.
6. **Cila** — menüler, ayarlar, erişilebilirlik, mobil dokunmatik, kayıt sistemi.

---

## 13. Açık Sorular

- Hedef platform: yalnızca web mi, mobil mağaza da düşünülüyor mu?
- Görsel stil: 3D render benzeri gerçekçi taşlar mı, yağlıboya/el çizimi gerçekçilik mi?
- Hikâye modu öncelikli mi, yoksa önce Sonsuz mod mu çıksın?
- Oyun dili: Türkçe, İngilizce, ikisi birden?
