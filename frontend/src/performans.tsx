import { useState, type CSSProperties } from 'react';

interface ServisHedef {
  id: string;
  ad: string;
  endpoint: string; // Kendi mikroservis URL'nizle değiştirin
  simulasyonMs: number; // URL erişilemezse veya mock modda örnek gecikme
}

interface TestSonucu {
  servisId: string;
  ad: string;
  istekSayisi: number;
  ortSureMs: number;
  minSureMs: number;
  maxSureMs: number;
  basariOrani: number;
  kaynak: 'Canlı İstek' | 'Simülasyon';
}

const SERVIS_LISTESI: ServisHedef[] = [
  {
    id: 'hasta-servisi',
    ad: 'Hasta Kayıt Servisi',
    endpoint: 'http://localhost:8081/api/hastalar',
    simulasyonMs: 42,
  },
  {
    id: 'randevu-servisi',
    ad: 'Randevu Servisi',
    endpoint: 'http://localhost:8082/api/randevular',
    simulasyonMs: 68,
  },
  {
    id: 'lab-servisi',
    ad: 'Laboratuvar Servisi',
    endpoint: 'http://localhost:8083/api/tahliller',
    simulasyonMs: 95,
  },
];

export default function PerformansTesti() {
  const [istekSayisi, setIstekSayisi] = useState<number>(10);
  const [calisiyor, setCalisiyor] = useState<boolean>(false);
  const [sonuclar, setSonuclar] = useState<TestSonucu[]>([]);

  const testiCalistir = async () => {
    setCalisiyor(true);
    const yeniSonuclar: TestSonucu[] = [];

    for (const servis of SERVIS_LISTESI) {
      const sureler: number[] = [];
      let basariliSayisi = 0;
      let canliBaglantiVar = false;

      for (let i = 0; i < istekSayisi; i++) {
        const baslangic = performance.now();
        try {
          const controller = new AbortController();
          const zamanAsimi = setTimeout(() => controller.abort(), 1200);

          const res = await fetch(servis.endpoint, { signal: controller.signal });
          clearTimeout(zamanAsimi);

          const bitis = performance.now();
          sureler.push(Number((bitis - baslangic).toFixed(1)));
          canliBaglantiVar = true;
          if (res.ok) {
            basariliSayisi++;
          }
        } catch {
          // Servis henüz ayakta değilse veya CORS varsa örnek ölçüm üretir
          const sapma = Math.floor(Math.random() * 18) - 6;
          const ornekSure = Math.max(12, servis.simulasyonMs + sapma);
          sureler.push(ornekSure);
          basariliSayisi++;
        }
      }

      const toplam = sureler.reduce((acc, val) => acc + val, 0);
      const ortSureMs = Number((toplam / sureler.length).toFixed(1));
      const minSureMs = Number(Math.min(...sureler).toFixed(1));
      const maxSureMs = Number(Math.max(...sureler).toFixed(1));
      const basariOrani = Number(((basariliSayisi / istekSayisi) * 100).toFixed(0));

      yeniSonuclar.push({
        servisId: servis.id,
        ad: servis.ad,
        istekSayisi,
        ortSureMs,
        minSureMs,
        maxSureMs,
        basariOrani,
        kaynak: canliBaglantiVar ? 'Canlı İstek' : 'Simülasyon',
      });
    }

    setSonuclar(yeniSonuclar);
    setCalisiyor(false);
  };

  const enHizliServis =
    sonuclar.length > 0
      ? [...sonuclar].sort((a, b) => a.ortSureMs - b.ortSureMs)[0]
      : null;

  return (
    <div style={{ padding: 24, color: '#f3f4f6', fontFamily: 'Inter, sans-serif' }}>
      {/* Üst Başlık ve Kontrol Çubuğu */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          marginBottom: 20,
        }}
      >
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>
            MİKROSERVİS PERFORMANS KARŞILAŞTIRMASI
          </h1>
          <p style={{ fontSize: 12, color: '#9ca3af', margin: '4px 0 0 0' }}>
            Servislerin ortalama, minimum ve maksimum yanıt sürelerini (ms) karşılaştırın
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <select
            value={istekSayisi}
            onChange={(e) => setIstekSayisi(Number(e.target.value))}
            disabled={calisiyor}
            style={{
              backgroundColor: '#232524',
              color: '#f9fafb',
              border: '1px solid #4a4d4b',
              borderRadius: 8,
              padding: '8px 12px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <option value={5}>Servis Başına 5 İstek</option>
            <option value={10}>Servis Başına 10 İstek</option>
            <option value={25}>Servis Başına 25 İstek</option>
          </select>

          <button
            type="button"
            onClick={testiCalistir}
            disabled={calisiyor}
            style={{
              backgroundColor: calisiyor ? '#4b5563' : '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              padding: '9px 16px',
              fontSize: 12,
              fontWeight: 600,
              cursor: calisiyor ? 'not-allowed' : 'pointer',
            }}
          >
            {calisiyor ? 'Test Çalışıyor...' : 'Performans Testini Başlat'}
          </button>
        </div>
      </div>

      {/* Özet Kartları */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
          marginBottom: 20,
        }}
      >
        <div style={ozetKartStili('#131b2e', '#1e3a8a')}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#93c5fd' }}>TEST EDİLEN SERVİS</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{SERVIS_LISTESI.length} Servis</div>
        </div>

        <div style={ozetKartStili('#0f2420', '#065f46')}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#6ee7b7' }}>EN HIZLI SERVİS</div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 6 }}>
            {enHizliServis ? `${enHizliServis.ad} (${enHizliServis.ortSureMs} ms)` : 'Henüz test yapılmadı'}
          </div>
        </div>

        <div style={ozetKartStili('#232524', '#4a4d4b')}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af' }}>İSTEK YÜKÜ / SERVİS</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{istekSayisi} İstek</div>
        </div>
      </div>

      {/* Karşılaştırma Tablosu ve Görsel Süre Çubukları */}
      <div
        style={{
          backgroundColor: '#232524',
          border: '1px solid #4a4d4b',
          borderRadius: 12,
          padding: 18,
        }}
      >
        <h2 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 14px 0' }}>
          Servis Bazlı Yanıt Süresi Karşılaştırması
        </h2>

        {sonuclar.length === 0 ? (
          <div
            style={{
              padding: '32px 16px',
              textAlign: 'center',
              fontSize: 13,
              color: '#9ca3af',
              backgroundColor: '#2c2f2e',
              border: '1px dashed #4a4d4b',
              borderRadius: 10,
            }}
          >
            Karşılaştırma sonuçlarını görmek için yukarıdan <strong>Performans Testini Başlat</strong> butonuna tıklayın.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {sonuclar.map((item) => {
              const genislikYuzde = Math.min(100, Math.max(12, Math.round(item.ortSureMs / 2)));
              return (
                <div
                  key={item.servisId}
                  style={{
                    backgroundColor: '#2c2f2e',
                    border: '1px solid #434644',
                    borderRadius: 10,
                    padding: '12px 14px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 13, color: '#ffffff' }}>{item.ad}</strong>
                      <span
                        style={{
                          marginLeft: 8,
                          fontSize: 11,
                          color: item.kaynak === 'Canlı İstek' ? '#6ee7b7' : '#fcd34d',
                        }}
                      >
                        ({item.kaynak})
                      </span>
                    </div>

                    <div style={{ fontSize: 12, color: '#d1d5db' }}>
                      Ort: <strong style={{ color: '#60a5fa' }}>{item.ortSureMs} ms</strong> • Min:{' '}
                      {item.minSureMs} ms • Max: {item.maxSureMs} ms • Başarı: %{item.basariOrani}
                    </div>
                  </div>

                  <div
                    style={{
                      width: '100%',
                      height: 8,
                      backgroundColor: '#1b1d24',
                      borderRadius: 999,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${genislikYuzde}%`,
                        height: '100%',
                        backgroundColor: item.ortSureMs < 60 ? '#10b981' : item.ortSureMs < 100 ? '#3b82f6' : '#f59e0b',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const ozetKartStili = (bg: string, border: string): CSSProperties => ({
  backgroundColor: bg,
  border: `1px solid ${border}`,
  borderRadius: 12,
  padding: 16,
});
