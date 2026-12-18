> 18 Aralık güncellemesi · [Son kabul matrisi ve gerçek pilotlar](FINAL-KABUL.md) önceki durum kayıtlarının önüne geçer. #61 ve #63–70 birleşti. #71 ayrı aday olarak sınandı. T09 açık. Resmî seri henüz başlamadı.

﻿# Ekip final teslim kontrolü — 16 Aralık 2026

Hedef: 18 Aralık entegrasyon hazırlığı.
Backend referansı: 4f497f8.
Bütün servisler localhost üzerinde çalışacaktır.
Uzak sunucu veya IP teslimi gerekmiyor.

## Doruk

- [ ] #63, #64 ve #65 PR'larını sonuçlandır.
- [ ] Üç protokol için k6/Compose uyumluluğunu doğrula.
- [ ] CPU, RAM, RX/TX ve Hikari zaman serilerini doğrula.
- [ ] Monitoring ON/OFF geçişini hazırla.
- [ ] S8 için güvenli, izole hata enjeksiyonu desteği.
- [ ] S15 için izole ağ gecikmesi desteği (ek araştırma).

Kabul: Temiz kurulum, sabit kaynak limitleri,
çalışan servisler ve zaman eşlemeli metrikler.

## Berkay

- [ ] S1 vital sorgusu kapsamını Berkan ile netleştir.
- [ ] S2 tam alan ve ortak servis eşdeğerliğini doğrula.
- [ ] 200 VU pilotundaki Hikari havuzu baskısını incele.
- [ ] DB kesintisi ve iptal sonrası bütünlüğü doğrula.
- [ ] JSON serileştirme ölçüm desteğini değerlendir.
- [ ] S6 cache, S7 payload, S14 write ve S16 nested
      sorgu desteğini değerlendir (ek araştırma).

Kabul: Ortak veri, aynı alanlar, hata semantiği,
veri bütünlüğü ve ölçülebilir servis davranışı.

## Berkan

- [ ] #60 gRPC eşdeğerliği ve payload PR'ını sonuçlandır.
- [ ] #59 ile #65 env değişikliklerini uzlaştır.
- [ ] Protobuf mesaj boyutu ve encode süresini ayır.
- [ ] S8 gRPC hata ve iptal davranışını doğrula.
- [ ] S11 direct/BFF trace desteğini tamamla.
- [ ] UI için üç protokol ve runner sözleşmesini netleştir.
- [ ] S7/S14/S16 ortak sözleşmelerini değerlendir.

Kabul: Üç protokolde eşdeğer cevap, doğrulanabilir
bayt ölçümü, hata kodları ve izlenebilir çağrılar.

## Aylin

- [ ] T03: Arama değişince eski hasta detayını temizle.
- [ ] T05: GraphQL ve gRPC seçeneklerini ekle.
- [ ] T06: Sabit laboratuvar kayıtlarını API verisine bağla.
- [ ] T09: HTML lang değerini tr yap.
- [ ] Performans ekranında VU, süre, run ID,
      durum, gecikme, boyut ve sonuç akışını tamamla.
- [ ] Hasta kayıt formunun kalıcılığını incele.

Kabul: Playwright 11/11 ve üç protokollü
uçtan uca performans ekranı doğrulaması.

## Azra — final QA

- [ ] Yetkili yeni bilgisayarda temiz kurulum.
- [ ] Final ekip sürümü entegrasyonu.
- [ ] Regresyon, smoke, UI ve eşdeğerlik kontrolü.
- [ ] S9 ortak hedef RPS ve yöntem onayları.
- [ ] Güvenli kademeli resmi benchmark.
- [ ] İstatistiksel analiz, grafikler, rapor ve demo.

## Ortak kararlar

Vital kapsamı, monitoring yüzde 3 kabul metriği,
S8 eşikleri ve ek araştırma senaryoları ekipçe
kesinleştirilecektir.

Ek araştırma maddeleri zorunlu ders gereksinimlerinden
ayrı değerlendirilmelidir.

Tamamlanan işler yeniden talep edilmeyecektir.
Resmi benchmark henüz 0/18.
