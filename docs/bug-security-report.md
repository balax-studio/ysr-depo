# YSR Depo — Bug & Güvenlik (Exploit) Denetim Raporu

**Tarih:** 2026-12-16  
**Kapsam:** GitHub Pages statik sürüm (`src/lib/local-store.ts`, `src/lib/excel-import.ts`, `src/lib/folder-sync.ts`, `src/components/*.tsx`)

## 1. Tespit Edilen ve Düzeltilen Bug / Exploit Riskleri
1. **CSV Formül Enjeksiyonu (CSV Injection) — [DÜZELTİLDİ]**:
   - *Risk:* Hareket notu, malzeme adı veya isteyen kişi alanı `=`, `+`, `-`, `@` ile başlarsa Excel'de formül olarak çalışabilirdi.
   - *Çözüm:* `buildMovementsCsv()` içinde `^[=+\-@\t\r]` ile başlayan hücrelerin başına `'` (tek tırnak) eklendi.
2. **Yazdırma Fişinde HTML / XSS Enjeksiyonu — [DÜZELTİLDİ]**:
   - *Risk:* `printMovementReceipt()` yeni pencerede `document.write()` ile HTML üretirken malzeme adı/not içindeki `<script>` veya `<` karakterleri yorumlanabilirdi.
   - *Çözüm:* `escapeHtml()` ile tüm dinamik alanlar HTML-escape edildi.
3. **Stok Matematiği Kenar Durumları (`NaN` / `Infinity` / Negatif Miktar / Aynı Şantiyeye Transfer) — [DÜZELTİLDİ]**:
   - *Risk:* `addMovementsBatch`, `transferBetweenSites` ve `addOrder` içinde geçersiz sayısal değerler stoğu bozabilirdi.
   - *Çözüm:* `Number.isFinite(...) && > 0` doğrulaması ve `from_site_id === to_site_id` engeli eklendi.

## 2. Statik Yayın Güvenlik Sınırı (Bilgilendirme)
- Uygulama GitHub Pages üzerinde %100 ücretsiz statik olarak çalıştığı için veriler ve giriş kontrolü (`yasar`, `cihat`, `harun`, `nurullah`) tarayıcı (`localStorage`) tarafında çalışır. Bu, günlük şantiye/ofis kullanımını düzenlemek için uygundur; ancak gerçek sunucu tarafı yetkilendirme gerektiriyorsa ileride Supabase + Vercel mimarisine geçilmelidir.
