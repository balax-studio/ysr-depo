# YSR Depo — Endüstriyel Aydınlık & Net Tasarım Sistemi

YSR Depo, şantiye malzeme, sevkiyat/iade ve sipariş takibi için tasarlanmış yüksek kontrastlı, saha odaklı bir endüstriyel arayüz sistemidir. Güneş ışığı altında okunabilirlik, eldivenle veya tek elle hızlı dokunma (minimum 44px hedef) ve sıfır görsel gürültü temel ilkelerdir.

## 1. Renk Paleti

### Zemin ve Çelik Grileri
- **Ana Zemin (`#F4F3F0`)**: Sıcak beton grisi; göz yormayan, yüksek kontrastlı arka plan.
- **Kart / Yüzey (`#FFFFFF`)**: Temiz etiket beyazı; veri tabloları ve form alanları.
- **İkincil Yüzey (`#EAE8E3`)**: Girintili beton; tablo başlıkları ve pasif alanlar.
- **İnce Çizgi (`#D6D3CD`)**: Çelik kenarlık; gölge yerine 1px net sınırlar.
- **Güçlü Çizgi (`#9E9A93`)**: Form odakları ve aktif kart çerçeveleri.

### Güvenlik Turuncusu (Vurgu)
- **Ana Vurgu (`#D9531E`)**: Birincil aksiyonlar ("Yeni Sevkiyat", "Onayla"), aktif sekme göstergesi.
- **Hover (`#B84214`)**: Koyu güvenlik turuncusu.
- **Hafif Ton (`#FCECE5`)**: Seçili satır veya vurgu rozet zemini.

### Durum Renkleri (Yüksek Kontrast)
| Durum | Metin / İkon | Zemin | Kenarlık | Kullanım |
| :--- | :--- | :--- | :--- | :--- |
| **Giriş** | `#0F766E` | `#CCFBF1` | `#5EEAD4` | Depoya malzeme kabulü |
| **Çıkış** | `#1D4ED8` | `#DBEAFE` | `#93C5FD` | Şantiyeye sevkiyat |
| **İade** | `#B45309` | `#FEF3C7` | `#FCD34D` | Şantiyeden iade / hasarlı |
| **Kritik Stok** | `#B91C1C` | `#FEE2E2` | `#FCA5A5` | Minimum eşik altı uyarı |

## 2. Tipografi
- **Başlıklar (`Space Grotesk`)**: Endüstriyel, net ve geometrik başlıklar.
- **Arayüz (`Inter`)**: Okunaklı gövde metni ve etiketler.
- **Sayısal / Kod (`JetBrains Mono`)**: Stok miktarları, irsaliye numaraları, SKU ve tarihler için `tabular-nums` zorunludur.

## 3. Saha Ergonomisi ve Bileşen Kuralları
- **Dokunma Hedefleri**: Tüm butonlar, filtreler, sekme çubukları ve satır aksiyonları en az `44px × 44px` boyutunda olmalıdır.
- **Köşe Yuvarlaklığı**: Rozetler `2px`, buton ve inputlar `4px`, kartlar `6px`. Yuvarlak hap (pill) tasarımlar kullanılmaz.
- **Derinlik**: Bulanık gölgeler (drop-shadow) yerine `1px solid #D6D3CD` kenarlıklar ve net yüzey kontrastı kullanılır.
