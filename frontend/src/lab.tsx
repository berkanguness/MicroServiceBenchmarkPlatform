import { useState, type CSSProperties } from 'react';

interface TestParametre {
  ad: string;
  sonuc: string;
  birim: string;
  referans: string;
  durum: 'Normal' | 'Yüksek' | 'Düşük';
}

interface LabKaydi {
  id: string;
  tcNo: string;
  hastaAdi: string;
  tarih: string;
  saat: string;
  doktor: string;
  testTuru: string;
  genelDurum: 'Tamamlandı' | 'İnceleniyor' | 'Kritik Değer';
  parametreler: TestParametre[];
}

const ORNEK_KAYITLAR: LabKaydi[] = [
  {
    id: 'LAB-1042',
    tcNo: '12345678901',
    hastaAdi: 'Ayşe Gül',
    tarih: '19.10.2026',
    saat: '14:30',
    doktor: 'Dr. Demir',
    testTuru: 'Tam Kan Sayımı (Hemogram)',
    genelDurum: 'Tamamlandı',
    parametreler: [
      { ad: 'WBC (Lökosit)', sonuc: '7.4', birim: '10³/µL', referans: '4.0 - 10.5', durum: 'Normal' },
      { ad: 'HGB (Hemoglobin)', sonuc: '13.2', birim: 'g/dL', referans: '12.0 - 16.0', durum: 'Normal' },
      { ad: 'PLT (Trombosit)', sonuc: '245', birim: '10³/µL', referans: '150 - 450', durum: 'Normal' },
    ],
  },
  {
    id: 'LAB-1043',
    tcNo: '23456789012',
    hastaAdi: 'Mehmet Öz',
    tarih: '19.10.2026',
    saat: '11:15',
    doktor: 'Dr. Demir',
    testTuru: 'Biyokimya & Kan Şekeri',
    genelDurum: 'Kritik Değer',
    parametreler: [
      { ad: 'Açlık Kan Şekeri', sonuc: '168', birim: 'mg/dL', referans: '70 - 100', durum: 'Yüksek' },
      { ad: 'Kreatinin', sonuc: '0.95', birim: 'mg/dL', referans: '0.70 - 1.30', durum: 'Normal' },
      { ad: 'LDL Kolesterol', sonuc: '154', birim: 'mg/dL', referans: '0 - 130', durum: 'Yüksek' },
    ],
  },
  {
    id: 'LAB-1044',
    tcNo: '34567890123',
    hastaAdi: 'Selin Arslan',
    tarih: '20.10.2026',
    saat: '09:45',
    doktor: 'Dr. Kaya',
    testTuru: 'Tiroid Paneli (TSH, T3, T4)',
    genelDurum: 'İnceleniyor',
    parametreler: [],
  },
];

export default function LaboratuvarSonuclari({ hastaTc }: { hastaTc?: string }) {
    {
        const [arama, setArama] = useState('');
        const [durumFiltresi, setDurumFiltresi] = useState<string>('Tümü');
        const [seciliKayit, setSeciliKayit] = useState<LabKaydi | null>(
            ORNEK_KAYITLAR.find((k) => k.tcNo === hastaTc) ?? ORNEK_KAYITLAR[0]
        );

        const filtrelenmisKayitlar = ORNEK_KAYITLAR.filter((kayit) => {
            const aramaEslesmesi =
                kayit.hastaAdi.toLowerCase().includes(arama.toLowerCase()) ||
                kayit.tcNo.includes(arama) ||
                kayit.testTuru.toLowerCase().includes(arama.toLowerCase());
            const durumEslesmesi = durumFiltresi === 'Tümü' || kayit.genelDurum === durumFiltresi;
            return aramaEslesmesi && durumEslesmesi;
        });

        const durumRozetStili = (durum: LabKaydi['genelDurum']): CSSProperties => {
            if (durum === 'Tamamlandı') {
                return {
                    backgroundColor: 'rgba(16, 185, 129, 0.18)',
                    color: '#6ee7b7',
                    border: '1px solid rgba(16, 185, 129, 0.45)',
                };
            }
            if (durum === 'Kritik Değer') {
                return {
                    backgroundColor: 'rgba(244, 63, 94, 0.18)',
                    color: '#fda4af',
                    border: '1px solid rgba(244, 63, 94, 0.45)',
                };
            }
            return {
                backgroundColor: 'rgba(245, 158, 11, 0.18)',
                color: '#fcd34d',
                border: '1px solid rgba(245, 158, 11, 0.45)',
            };
        };

        return (
            <div style={{padding: 24, color: '#f3f4f6', fontFamily: 'Inter, sans-serif'}}>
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
                        <h1 style={{fontSize: 20, fontWeight: 700, margin: 0}}>
                            LABORATUVAR &amp; TAHLİL SONUÇLARI
                        </h1>
                        <p style={{fontSize: 12, color: '#9ca3af', margin: '4px 0 0 0'}}>
                            Hasta tahlil geçmişi ve referans aralıkları
                        </p>
                    </div>

                    <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                        <input
                            type="text"
                            placeholder="Hasta adı veya T.C. ara..."
                            value={arama}
                            onChange={(e) => setArama(e.target.value)}
                            style={{
                                backgroundColor: '#343736',
                                color: '#f9fafb',
                                border: '1px solid #525654',
                                borderRadius: 999,
                                padding: '8px 14px',
                                fontSize: 12,
                                width: 210,
                                outline: 'none',
                            }}
                        />
                    </div>
                </div>

                <div style={{display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16}}>
                    {['Tümü', 'Tamamlandı', 'Kritik Değer', 'İnceleniyor'].map((durum) => {
                        const aktif = durumFiltresi === durum;
                        return (
                            <button
                                key={durum}
                                type="button"
                                onClick={() => setDurumFiltresi(durum)}
                                style={{
                                    backgroundColor: aktif ? '#1d63ff' : '#333635',
                                    color: aktif ? '#ffffff' : '#d1d5db',
                                    border: aktif ? '1px solid #1d63ff' : '1px solid #4a4d4b',
                                    borderRadius: 8,
                                    padding: '6px 12px',
                                    fontSize: 12,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                {durum}
                            </button>
                        );
                    })}
                </div>

                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                        gap: 16,
                        alignItems: 'start',
                    }}
                >
                    <div
                        style={{
                            backgroundColor: '#232524',
                            border: '1px solid #4a4d4b',
                            borderRadius: 12,
                            overflow: 'hidden',
                        }}
                    >
                        <table style={{width: '100%', borderCollapse: 'collapse', textAlign: 'left'}}>
                            <thead>
                            <tr style={{backgroundColor: '#1c1e1d', borderBottom: '1px solid #4a4d4b'}}>
                                <th style={{padding: '10px 12px', fontSize: 11, color: '#9ca3af'}}>Hasta</th>
                                <th style={{padding: '10px 12px', fontSize: 11, color: '#9ca3af'}}>Tahlil</th>
                                <th style={{padding: '10px 12px', fontSize: 11, color: '#9ca3af'}}>Durum</th>
                            </tr>
                            </thead>
                            <tbody>
                            {filtrelenmisKayitlar.map((kayit) => {
                                const seciliMi = seciliKayit?.id === kayit.id;
                                return (
                                    <tr
                                        key={kayit.id}
                                        onClick={() => setSeciliKayit(kayit)}
                                        style={{
                                            backgroundColor: seciliMi ? 'rgba(29, 99, 255, 0.16)' : 'transparent',
                                            borderBottom: '1px solid #383b3a',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <td style={{padding: '10px 12px'}}>
                                            <div style={{fontWeight: 600, fontSize: 13}}>{kayit.hastaAdi}</div>
                                            <div style={{fontSize: 11, color: '#9ca3af'}}>{kayit.tcNo}</div>
                                        </td>
                                        <td style={{padding: '10px 12px', fontSize: 12}}>{kayit.testTuru}</td>
                                        <td style={{padding: '10px 12px'}}>
                      <span
                          style={{
                              ...durumRozetStili(kayit.genelDurum),
                              display: 'inline-block',
                              padding: '3px 8px',
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 600,
                          }}
                      >
                        {kayit.genelDurum}
                      </span>
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>

                    <div
                        style={{
                            backgroundColor: '#232524',
                            border: '1px solid #4a4d4b',
                            borderRadius: 12,
                            padding: 16,
                        }}
                    >
                        {seciliKayit ? (
                            <>
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-start',
                                        paddingBottom: 12,
                                        marginBottom: 12,
                                        borderBottom: '1px solid #3f4240',
                                    }}
                                >
                                    <div>
                                        <div style={{
                                            fontSize: 11,
                                            color: '#60a5fa',
                                            fontWeight: 700
                                        }}>{seciliKayit.id}</div>
                                        <h2 style={{
                                            fontSize: 16,
                                            fontWeight: 700,
                                            margin: '2px 0 0 0'
                                        }}>{seciliKayit.hastaAdi}</h2>
                                        <div style={{fontSize: 12, color: '#9ca3af'}}>
                                            {seciliKayit.testTuru} • {seciliKayit.tarih} {seciliKayit.saat}
                                        </div>
                                    </div>
                                    <span
                                        style={{
                                            ...durumRozetStili(seciliKayit.genelDurum),
                                            padding: '3px 8px',
                                            borderRadius: 999,
                                            fontSize: 11,
                                            fontWeight: 600,
                                        }}
                                    >
                  {seciliKayit.genelDurum}
                </span>
                                </div>

                                {seciliKayit.parametreler.length > 0 ? (
                                    <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                                        {seciliKayit.parametreler.map((param, idx) => (
                                            <div
                                                key={idx}
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    backgroundColor: '#2c2f2e',
                                                    border: '1px solid #434644',
                                                    borderRadius: 8,
                                                    padding: '8px 12px',
                                                }}
                                            >
                                                <span style={{fontSize: 12, fontWeight: 600}}>{param.ad}</span>
                                                <div style={{textAlign: 'right'}}>
                                                    <div
                                                        style={{
                                                            fontSize: 13,
                                                            fontWeight: 700,
                                                            color: param.durum !== 'Normal' ? '#fda4af' : '#6ee7b7',
                                                        }}
                                                    >
                                                        {param.sonuc} <span
                                                        style={{fontSize: 11, fontWeight: 400}}>{param.birim}</span>
                                                    </div>
                                                    <div style={{
                                                        fontSize: 11,
                                                        color: '#9ca3af'
                                                    }}>Ref: {param.referans}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div style={{padding: 24, textAlign: 'center', fontSize: 12, color: '#9ca3af'}}>
                                        Sonuçlar henüz sisteme aktarılmadı.
                                    </div>
                                )}
                            </>
                        ) : null}
                    </div>
                </div>
            </div>
        );
    }
}