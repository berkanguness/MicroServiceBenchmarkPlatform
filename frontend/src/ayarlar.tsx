import { useState, type CSSProperties } from 'react';
import { kayitliTema, temaUygula } from './tema';

export default function AyarlarEkrani() {
  // Klinik / Sistem Bilgileri
  const [klinikAdi, setKlinikAdi] = useState('Merkez Poliklinik & Sağlık Merkezi');
  const [sorumluHekim, setSorumluHekim] = useState('Dr. Demir');
  const [randevuSuresi, setRandevuSuresi] = useState('30');
  const [mesaiBaslangic, setMesaiBaslangic] = useState('08:30');
  const [mesaiBitis, setMesaiBitis] = useState('17:30');

  // Laboratuvar & Bildirim Tercihleri
  const [kritikDegerUyarisi, setKritikDegerUyarisi] = useState(true);
  const [otomatikLabSenkron, setOtomatikLabSenkron] = useState(true);
  const [smsHatirlatma, setSmsHatirlatma] = useState(false);

  // Görünüm & Veri Tercihleri
    const [temaModu, setTemaModu] = useState<'Koyu (Varsayılan)' | 'Yüksek Kontrast'>(
        kayitliTema() === 'yuksek-kontrast' ? 'Yüksek Kontrast' : 'Koyu (Varsayılan)',
    );

    const temaSec = (mod: 'Koyu (Varsayılan)' | 'Yüksek Kontrast') => {
        setTemaModu(mod);
        temaUygula(mod === 'Yüksek Kontrast' ? 'yuksek-kontrast' : 'koyu');
    };
  const [kaydedildiMesaji, setKaydedildiMesaji] = useState(false);

  const handleKaydet = (e: React.FormEvent) => {
    e.preventDefault();
    setKaydedildiMesaji(true);
    setTimeout(() => setKaydedildiMesaji(false), 2500);
  };

  const handleVarsayilanaDon = () => {
    setKlinikAdi('Merkez Poliklinik & Sağlık Merkezi');
    setSorumluHekim('Dr. Demir');
    setRandevuSuresi('30');
    setMesaiBaslangic('08:30');
    setMesaiBitis('17:30');
    setKritikDegerUyarisi(true);
    setOtomatikLabSenkron(true);
    setSmsHatirlatma(false);
    temaSec('Koyu (Varsayılan)');
  };

  return (
    <div style={{ padding: 24, color: '#f3f4f6', fontFamily: 'Inter, sans-serif' }}>
      {/* Üst Başlık */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, letterSpacing: 0.4 }}>
            SİSTEM &amp; KLİNİK AYARLARI
          </h1>
          <p style={{ fontSize: 12, color: '#9ca3af', margin: '4px 0 0 0' }}>
            Randevu süreleri, laboratuvar bildirimleri ve çalışma tercihlerini yönetin
          </p>
        </div>

        {kaydedildiMesaji && (
          <div
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.18)',
              color: '#6ee7b7',
              border: '1px solid rgba(16, 185, 129, 0.45)',
              borderRadius: 8,
              padding: '7px 14px',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            Ayarlar kaydedildi ✓
          </div>
        )}
      </div>

      <form onSubmit={handleKaydet}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 18,
            alignItems: 'start',
          }}
        >
          {/* Sol Kart: Klinik & Randevu Ayarları */}
          <div style={kartStili}>
            <div style={kartBaslikAlani}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#60a5fa' }}>GENEL YAPILANDIRMA</div>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: '2px 0 0 0' }}>
                Klinik ve Randevu Bilgileri
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={etiketStili}>KLINIK / KURUM ADI</label>
                <input
                  type="text"
                  value={klinikAdi}
                  onChange={(e) => setKlinikAdi(e.target.value)}
                  style={girdiStili}
                />
              </div>

              <div>
                <label style={etiketStili}>SORUMLU HEKİM</label>
                <input
                  type="text"
                  value={sorumluHekim}
                  onChange={(e) => setSorumluHekim(e.target.value)}
                  style={girdiStili}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={etiketStili}>MESAİ BAŞLANGIÇ</label>
                  <input
                    type="time"
                    value={mesaiBaslangic}
                    onChange={(e) => setMesaiBaslangic(e.target.value)}
                    style={girdiStili}
                  />
                </div>
                <div>
                  <label style={etiketStili}>MESAİ BİTİŞ</label>
                  <input
                    type="time"
                    value={mesaiBitis}
                    onChange={(e) => setMesaiBitis(e.target.value)}
                    style={girdiStili}
                  />
                </div>
              </div>

              <div>
                <label style={etiketStili}>VARSAYILAN RANDEVU SÜRESİ</label>
                <select
                  value={randevuSuresi}
                  onChange={(e) => setRandevuSuresi(e.target.value)}
                  style={{ ...girdiStili, cursor: 'pointer' }}
                >
                  <option value="15">15 Dakika</option>
                  <option value="20">20 Dakika</option>
                  <option value="30">30 Dakika</option>
                  <option value="45">45 Dakika</option>
                </select>
              </div>
            </div>
          </div>

          {/* Sağ Kart: Laboratuvar, Bildirim & Görünüm */}
          <div style={kartStili}>
            <div style={kartBaslikAlani}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#6ee7b7' }}>TAHLİL &amp; UYARILAR</div>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: '2px 0 0 0' }}>
                Laboratuvar ve Bildirim Tercihleri
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <AnahtarSatiri
                baslik="Kritik Değer Uyarıları"
                aciklama="Referans dışı tahlil sonuçlarında görsel uyarı göster"
                aktif={kritikDegerUyarisi}
                onToggle={() => setKritikDegerUyarisi(!kritikDegerUyarisi)}
              />

              <AnahtarSatiri
                baslik="Otomatik Laboratuvar Senkronizasyonu"
                aciklama="Yeni tahlil sonuçlarını listeye otomatik yansıt"
                aktif={otomatikLabSenkron}
                onToggle={() => setOtomatikLabSenkron(!otomatikLabSenkron)}
              />

              <AnahtarSatiri
                baslik="Randevu Hatırlatma Bildirimi"
                aciklama="Yaklaşan hasta randevuları için bildirim oluştur"
                aktif={smsHatirlatma}
                onToggle={() => setSmsHatirlatma(!smsHatirlatma)}
              />

              <div style={{ marginTop: 6 }}>
                <label style={etiketStili}>EKRAN GÖRÜNÜM MODU</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['Koyu (Varsayılan)', 'Yüksek Kontrast'] as const).map((mod) => {
                    const secili = temaModu === mod;
                    return (
                      <button
                        key={mod}
                        type="button"
                        onClick={() => temaSec(mod)}
                        aria-pressed={secili}
                        style={{
                          flex: 1,
                          backgroundColor: secili ? '#1d63ff' : '#2c2f2e',
                          color: secili ? '#ffffff' : '#d1d5db',
                          border: secili ? '1px solid #1d63ff' : '1px solid #434644',
                          borderRadius: 8,
                          padding: '8px 12px',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {mod}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Alt Aksiyon Butonları */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            marginTop: 20,
          }}
        >
          <button
            type="button"
            onClick={handleVarsayilanaDon}
            style={{
              backgroundColor: '#333635',
              color: '#e5e7eb',
              border: '1px solid #4a4d4b',
              borderRadius: 8,
              padding: '9px 16px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Varsayılana Dön
          </button>
          <button
            type="submit"
            style={{
              backgroundColor: '#1d63ff',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              padding: '9px 18px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Değişiklikleri Kaydet
          </button>
        </div>
      </form>
    </div>
  );
}

interface AnahtarSatiriProps {
  baslik: string;
  aciklama: string;
  aktif: boolean;
  onToggle: () => void;
}

function AnahtarSatiri({ baslik, aciklama, aktif, onToggle }: AnahtarSatiriProps) {
  return (
    <div
      onClick={onToggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        backgroundColor: '#2c2f2e',
        border: '1px solid #434644',
        borderRadius: 10,
        padding: '10px 14px',
        cursor: 'pointer',
      }}
    >
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#f3f4f6' }}>{baslik}</div>
        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{aciklama}</div>
      </div>

      <span
        style={{
          backgroundColor: aktif ? 'rgba(16, 185, 129, 0.22)' : 'rgba(107, 114, 128, 0.22)',
          color: aktif ? '#6ee7b7' : '#9ca3af',
          border: aktif ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(107, 114, 128, 0.4)',
          borderRadius: 999,
          padding: '4px 10px',
          fontSize: 11,
          fontWeight: 700,
          whiteSpace: 'nowrap',
        }}
      >
        {aktif ? 'Aktif' : 'Kapalı'}
      </span>
    </div>
  );
}

const kartStili: CSSProperties = {
  backgroundColor: '#232524',
  border: '1px solid #4a4d4b',
  borderRadius: 12,
  padding: 18,
};

const kartBaslikAlani: CSSProperties = {
  paddingBottom: 12,
  marginBottom: 14,
  borderBottom: '1px solid #3f4240',
};

const etiketStili: CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  color: '#9ca3af',
  marginBottom: 6,
  letterSpacing: 0.4,
};

const girdiStili: CSSProperties = {
  width: '100%',
  backgroundColor: '#2c2f2e',
  color: '#f9fafb',
  border: '1px solid #4a4d4b',
  borderRadius: 8,
  padding: '9px 12px',
  fontSize: 13,
  outline: 'none',
  boxSizing: 'border-box',
};
