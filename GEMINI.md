# akvariumLab — Proje Bağlamı ve Geliştirme Kuralları

## 1. Proje Özeti ve Mimari
- **Proje:** `akvariumLab`, 3D akvaryum ekosistem simülasyonu, uyumluluk/ekoloji motoru ve akvaryum ürünleri e-ticaret/katalog web uygulamasıdır.
- **Teknoloji Yığını:** Next.js, TypeScript, Three.js (React Three Fiber / sahne modülleri), Zustand state yönetimi, Supabase (veritabanı ve veri katmanı) ve Netlify/Vercel dağıtım akışı.
- **Not:** Projede harici `.glb` veya Blender tabanlı model boru hattı kullanılmaz; 3D nesneler ve bitkiler prosedürel/modüler TypeScript geometri ve kayıt modülleri üzerinden yönetilir.

## 2. Temel Modüller ve Sorumluluk Alanları
- **Zustand Store (`useAquariumStore` ve ilgili store dosyaları):** Tank içeriği, canlı/bitki/ekipman/kum ekleme-güncelleme (`addToTank`, `updateQuantity` vb.), minimum sıcaklık gibi uyumluluk/ekoloji kuralları ve kullanıcı uyarı/hata durumları (`actionError`, toast uyarıları vb.).
- **Ekoloji / Uyumluluk Motoru (`ecosystemengine` ve ilgili kurallar):** Canlı türleri, su sıcaklık limitleri, kum özellikleri (örneğin silis ve bazalt kum türleri) ve ekosistem uyumluluk hesaplamaları.
- **3D Sahne ve Kayıt Katmanı (`AquariumScene.tsx`, `SceneObjectRegistry.tsx`, `DraggableEquipment.tsx`, `CounterFeedRegistry.tsx`, `EquipmentConnectionsAndBubbles.tsx`, `bitkiler/*` vb.):**
  - Bitki geometrileri (`AmazonHanceriGeometry.ts`, `AnubiasBarteriGeometry.ts`, `AnubiasGeometry.ts`, `CryptocoryneGeometry.ts`, `JavaFernGeometry.ts`, `JavaMossGeometry.ts`, `LudwigiaGeometry.ts`, `TilkiKuyruguGeometry.ts`, `VallisneriaGeometry.ts` vb.) kendi modüllerinde tanımlı ve kayıt defteri üzerinden sahneye bağlanır.
  - Tüm nesneler (bitki, kum, ekipman, canlı) akvaryum cam sınırları içinde tutulmalıdır.
  - Sürükleme/yerleştirme, seçim ve sahne etkileşimleri (`onDragStateChange`, pointer olayları vb.) mevcut prop ve tip sözleşmelerine uygun çalışmalıdır.

## 3. Kod Yazımı ve Değişiklik Kuralları
- **Tam Dosya Kodu:** Düzenlenen veya yeni oluşturulan her dosya için `// ... rest of code` veya eksik blok bırakmadan **eksiksiz, derlenebilir tam kod** üret.
- **Mevcut İşlevleri Koru:** İstenmeyen dosyalara dokunma; çalışan özellikleri ve modül arayüzlerini bozma. Değişiklik yaparken mevcut bileşenlerin ve store aksiyonlarının beklediği imzaları/prop'ları koru veya bilinçli şekilde uyumlu hale getir.
- **Sıkı TypeScript ve Null Güvenliği:** `strict` tip uyumsuzluklarını (`string | null` ile `string | undefined` farkları, `PlantBuiltAsset` ve `BufferGeometry` ayrımları, eksik prop'lar) net tiplerle çöz; `any` kullanımından kaçın.
- **Bağımlılık Disiplini:** Yeni bir dış paket önermeden önce mevcut bağımlılıkları ve proje yapısını gözet; gereksiz bağımlılık ekleme.

## 4. 3D Performans ve Sahne Kuralları
- Bitki salınımı, kabarcık veya ortam efektleri gibi animasyonları sahne FPS değerini düşürmeyecek şekilde hafif, yeniden kullanılabilir ve bellek sızıntısı oluşturmayacak biçimde tasarla.
- Sahne nesnelerinin sınır, çarpışma ve yerleşim mantığını tek kaynaklı (tutarlı) koordinat ve boyut kurallarıyla yönet.

## 5. Supabase ve Ortam Değişkenleri
- Veritabanı şema/kayıt değişikliklerinde (canlılar, bitkiler, salyangozlar, kumlar, ürünler vb.) alan adlarını ve tipleri hem Supabase tarafı hem TypeScript modelleriyle tutarlı kurgula.
- API anahtarlarını, gizli token'ları veya hassas ortam değişkeni değerlerini kod örneklerine, loglara veya dokümanlara yazma.

## 6. Dil ve İletişim
- Tüm açıklamaları, analizleri ve kod yorumlarını net, doğrudan ve **Türkçe** yaz.
- Bir dosyada değişiklik yapmadan önce hangi dosyayı neden değiştirdiğini kısa ve açık biçimde belirt.