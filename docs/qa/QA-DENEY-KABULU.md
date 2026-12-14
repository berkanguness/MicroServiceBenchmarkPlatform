# QA deney kabulü ve kanıt sözleşmesi

14 Aralık 2026 • Ek ölçüm kararları ekip onayına sunulan önerilerdir. [Matris](GEREKSINIM-IZLENEBILIRLIK-MATRISI.md), [plan](DENEY-PLANI.md) ve [S8 kaynakları](S8-METODOLOJI-VE-KAYNAKLAR.md) ile birlikte kullanılır. Rev.2 önceliklidir. Bu belge hata üretme veya ortam değiştirme yetkisi vermez.

## Kanıt akışı

QA dalı temiz, onay kaydı tarihli ve erişilebilir olmalıdır. Çalışan backend SHA ve QA SHA ayrı ayrı sabitlenir. Aynı SHA zorunluluğu eski tekil çalıştırıcıda sürer. Aşamalı çalıştırıcı iki farklı sürümü yalnız kayıt ikisini de açıkça belirttiğinde kabul eder. Servis sürümü, verinin tam doğrulaması, seed, imaj digest, CPU/RAM sınırları, bağlantı ve cache durumu, istemci sürümü, zaman senkronizasyonu ve izleme durumu kaydedilir. Her blok öncesi üç protokolde aynı hasta ve rapor sırası, hata semantiği, tüm alanlar ve S2b projeksiyonu kontrol edilir. S1 vital farkı yazılı kapanana kadar özet sorgusu ön çalışmadır.

Her denemede endpoint, parametreler ve UTC başlangıç/bitiş kaydedilir. Geçersiz koşular saklanır. Bir tekrarı kurtarmak için başarısız istekler çıkarılmaz. Derlenen grup yalnız aynı iş yükünü, deney koşulunu ve ölçüm sınırını içerir. Üç tekrarda sıralar REST–GraphQL–gRPC, GraphQL–gRPC–REST, gRPC–REST–GraphQL. Aksi belirtilmedikçe süreler 30 s ısınma, 120 s ölçüm, en az 30 s gözlem. QA hazırlığında kısa pilotlar bu sürelerin yerine geçmez.

## Monitoring ON/OFF

1. Doruk'tan yetkili ve geri alınabilir iki durum, açık/kapalı doğrulama kaydı, bağımsız dış CPU ve RAM sayacı, hedeflerin ve scrape aralıklarının listesi, aynı limitler ve durum geri yükleme kanıtı gerekir. OFF sırasında da istemci zamanlayıcıları ve kaynak güvenliği çalışmalı. Örnekler eksikse seriyi geçersiz say.
2. Her protokol için beş çift üret. evidence.mjs şablonunun rastgele seçtiği ilk modu denemeden önce sakla. Aynı çiftte yalnız izleme değişir. Sabit S1 işinde önerilen 50 VU, aynı trafik şekli, veri, seed, SHA, ağ, cache, JVM ısınması, kaynaklar ve zaman penceresi gerekir. Her çift arasında kararlı başlangıcı doğrula. Mod değişimi veya yeniden kurulum süresi ölçüme girmez.
3. ON ve OFF için dış sayaçlarla CPU saniyesi ve tepe MiB, k6 ile p95 ms ve başarılı istek/s topla. Her ölçü için 100 × (ON − OFF) / OFF. Throughput kaybı grafikteki değişimin ters işaretidir. Sıfır payda, hata veya örtüşen zamanlar kabul edilmez.
4. Öneri, protokol başına beş p95 değişiminin medyanının en çok %3 olmasıdır. Tüm protokoller ayrı değerlendirilir. Her çifti ve dağılımı göster. Birincil metrik ve karar kuralı onaylanmadan resmî kabul verilmez. %3 sınırı Rev.2'den gelir.

## S8 alt deneyleri

|Alt deney|Ön koşul ve zaman akışı|Ölçü ve önerilen kabul|Otomasyon|
|---|---|---|---|
|S8a doygunluk|Kaynak izni, 5 VU 60 s temel, 10 s artış, 200 VU 60 s, 1 s düşüş, 5 VU 180 s gözlem|30 s pencerelerde p95 en çok temel × 1,10, başarılı RPS en az %90, hata <%1, Hikari pending ve yeni timeout sıfır. 60 s hedef, 180 s üst sınır. Doygunluk gerçekten görülmediyse ayrıca belirt.|s8-recovery.mjs, faz raporu ve geçerli üç tekrar/protokol|
|S8b DB kesintisi|İzole kopya ve geri dönüş provası, 30 s referans, yetkili operatörün 10 s kesintisi, en çok 180 s gözlem|İstek kimliği ve 5xx/GraphQL errors/gRPC kodları, ilk başarılı yeniden bağlantı ≤60 s, kararlı toparlanma ≤180 s, readiness UP, Hikari kaynakları iade|S8b dış kayıt denetimi, 9 tekrar|
|S8c istemci iptali|İzole geciktirilebilir işlem, 30 s referans, işlem sürerken 1 s sonra iptal, 30 s gözlem|İstemci zamanı, sunucu iptal izi, en çok 5 s içinde bağlantı iadesi, sızan bağlantı sıfır, sonraki istek başarılı|S8c dış kayıt denetimi, 9 tekrar|
|S8d bütünlük|S8b/c öncesi ve sonrasında 30 s doğrulama penceresi|Tam dataset checksum, aynı hastalar, ID, alan, sıralama ve sayılar eşleşir. Kısmi sonuç kabul edilmez.|Her S8b/c kaydında before, after ve resultVerified zorunlu. Ek koşu yok.|

Gerçek kesinti ve iptal ayrı güvenlik prosedürü gerektirir. Standart çalıştırıcının readiness koruması kapatılmaz. S8b/c için otomasyon yalnız onaylı tatbikatın ürettiği veriyi değerlendirir. OOM, restart, kontrolsüz kayıp veya izleme boşluğu deneyi geçersiz kılar.

## Dış kanıt alanları

Her satırda scenario, variant, protocol, repeat, benzersiz runId, approved, official, approvalRef, evidence=backend, qaSha, backendSha, dataset, controls, stable, equivalent, integrity bulunur. Boolean alanlar gerçek doğrulama kaydına dayanmalıdır. controls, bilinçli müdahale, protokol, sıra ve tekrar dışındaki sabit koşulların standartlaştırılmış JSON dosyasının SHA-256 değeridir. dataset tam veri checksum değeridir. Tek dosyaya bir senaryo ve bir kontrol grubu konur. Otomasyon alanları denetler. Kaynak belgelerin gerçekliği ayrıca incelenir.

|Senaryo|Varyant ve ölçüm sınırı|Ek alanlar ve kontrol|
|---|---|---|
|S6|cold/warm, doğrulanmış başlangıç ve ilk erişim, sonraki erişimler ayrı|stateVerified, cacheHits, cacheMisses. İlk erişim kanıtı olmadan cold sonucu verilmez.|
|S7|small/medium/large, aynı sorgu ve sıralama, onaylı üç limit|limit=rows artmalı, resultHash aynı boyutta eşleşmeli. networkBytes ve protokole göre httpBytes veya protobufBytes pozitif.|
|S11|direct/bff, aynı servis işi, ayrı uçtan uca süre|traceId, hops, resultHash iki yolda eşleşmeli.|
|S13|encode, sabit nesne, serializer ısınması sonrası ağ dışında zamanla|isolated, inputHash, samples, serializationMs. Örnek başına süreyi ms olarak kaydet.|
|S14|read/write, izole ve geri yüklenebilir veri|disposable, restored, rows ve bütünlük kontrolü.|
|S15|low/medium/high, yalnız izole proxy|isolated, injectedMs, observedMs, toleranceMs. Üç düzey artmalı, tolerans önceden belirlenmeli.|
|S16|nested, aynı iç içe veri, tek istemci işlemi|traceId, sqlQueries, roundTrips, rows, resultHash. N+1 değerlendirmesi sorgu izine dayanır.|
|S8b/c|outage/cancel|isolated, ready, before, after, resultVerified. S8b için outageSeconds, errors, reconnectSeconds, recoverySeconds. S8c için cancelled, releasedSeconds, leakedConnections, serverCancelled.|
|monitoring|ON/OFF|modeVerified, firstMode, start/end ISO zamanları, p95Ms, successfulRps, cpuSeconds, peakMiB, errors.|

S12 için S4 ve S8 üzerinde Hikari pending/active, timeout artışı, PostgreSQL bekleme ve JVM GC serilerini eşleştir. S17 için aynı pencerede CPU saniyesi / başarı ve tersi hesaplanır. Docker örneklerinden yaklaşık integrasyon yapılır. Eksik veya sıfırlanan sayaçları sıfırla doldurma. S8'in ayrık fazlarında gerekli sayaç sınırları olmadan bütün koşu maliyeti türetme.
