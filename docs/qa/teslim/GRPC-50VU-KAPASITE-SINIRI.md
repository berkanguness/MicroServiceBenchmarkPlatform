# gRPC S2 50 VU • yük üreticisi kapasite sınırı kaydı

20 Aralık 2026. Kampanya `714aeb2c…` (QA `974c54a`, backend `f5230d9`). Guard eşikleri değiştirilmedi. Başarısız koşular silinmedi ve kabul edilmedi. Aynı koşu tekrarlanmadı.

## Koşular

| runId | Başlangıç | Sonuç | Neden |
|---|---|---|---|
| `e3680cbd23d54da4b9bf92ea6747ebd1` | 20 Ara | failed, geçersiz | Uzak başlatma komutu 8.416 karakter; Acer `sshd` kabuğu `cmd.exe` (8.191 sınırı). Worker başlamadı, Acer'da yük üretilmedi. Acer `DefaultShell` PowerShell yapılarak giderildi. |
| `268def7dc5e94761954111de3cb01317` | 20 Ara 14:09:33 | safety-stopped-invalid | Üretici (Acer) `host-cpu-saturated`: host CPU 4 örnekte %99–100 (eşik %95, 4 örnek). k6 süreci host CPU'nun %76–84'ü (ayrı eşik %70, 3 örnek). Boş RAM 3,5 GB, paging yok. Denetleyici CPU %17–40. |

## Ölçülen üretici yükü (Acer, i5-10300H, 4 çekirdek / 8 iş parçacığı)

| Koşu | Protokol, 50 VU, S2 | Sürekli k6 CPU (host %) | İterasyon/s | Not |
|---|---|---|---|---|
| `1ab8b808` | REST | ≈ 4–7 (başlangıçta tek örnek 56) | ≈ 190 | verified |
| `2b1c8317` | GraphQL | ≈ 3–5 (başlangıçta tek örnek 53) | ≈ 127 | verified |
| `268def7d` | gRPC | 76–84, host 99–100 | ≈ 260 (22 s'de ~5.800) | guard durdurdu |

Tek makineli 19 Aralık denemelerinde de gRPC 50 VU koşularının tamamı (`5664f824`, `87f31607`, `ab591736`, `20c320c0`, `e14bc160`) `host-cpu-saturated` ile durdu. REST ve GraphQL aynı yükte 150 s tamamlandı.

## Değerlendirme

- Darboğaz yük üreticisindedir, servisler değil. Denetleyicideki servis CPU'su düşük kaldı.
- gRPC'de her iterasyon 1.000 kalemlik bir Protobuf yanıtını k6 içinde JavaScript nesnelerine çevirir. Ölçülen değerlerle bu iş yaklaşık 24 ms CPU/iterasyondur. REST ve GraphQL'de JSON ayrıştırma çok daha ucuzdur.
- Bu nedenle 50 VU ve 0 düşünme süresinde gRPC yükü bu üreticiyle güvenlik eşikleri içinde üretilemez. Bu, protokolün sunucu tarafı performansı hakkında bir sonuç değildir; raporda istemci kapasitesi sınırlaması olarak yazılır.
- Aynı koşuyu yeniden denemek sonucu değiştirmez. Eşik değişikliği yapılmadı.

## Sonuç

S2 50 VU serisi üç protokolde eşit koşullarla tamamlanamaz. REST ve GraphQL'in tekrar 1 sonuçları geçerli kanıt olarak saklanır ama eksik grup protokol karşılaştırmasına girmez. Alternatif: [daha düşük VU planı](ALTERNATIF-PLAN-S2-DUSUK-VU.md).
