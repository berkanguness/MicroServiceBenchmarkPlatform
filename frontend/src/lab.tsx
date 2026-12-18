import { useEffect, useState, type CSSProperties } from 'react';
import {
    hataMetni,
    labGetir,
    PROTOKOLLER,
    type BffSonucu,
    type Hasta,
    type LabRaporu,
    type Protokol,
} from './api';

type GenelDurum = 'Tamamlandı' | 'Kritik Değer' | 'Rapor Yok';

interface LabSatiri {
    hasta: Hasta;
    rapor: LabRaporu | null;
    durum: GenelDurum;
    olcum: BffSonucu;
}

/** Listede gösterilen hastalar: veri kümesindeki ilk 12 hasta (id 1-12), her biri için S1 (son rapor). */
const LISTE_HASTA_IDLERI = Array.from({ length: 12 }, (_, i) => i + 1);
const DURUM_FILTRELERI = ['Tümü', 'Tamamlandı', 'Kritik Değer', 'Rapor Yok'];

function genelDurum(rapor: LabRaporu | null): GenelDurum {
    if (!rapor) return 'Rapor Yok';
    return rapor.items.some((k) => k.critical) ? 'Kritik Değer' : 'Tamamlandı';
}

function tarihSaat(iso: string): string {
    const tarih = new Date(iso);
    return Number.isNaN(tarih.getTime())
        ? iso
        : tarih.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}

function protokolAdi(id: string): string {
    return PROTOKOLLER.find((p) => p.id === id)?.ad ?? id;
}

function durumRozetStili(durum: GenelDurum): CSSProperties {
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
}

function OlcumBilgisi({ olcum }: { olcum: BffSonucu }) {
    const v = olcum.veri;
    return (
        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 8, lineHeight: 1.5 }}>
            {protokolAdi(v.protocol)} • {v.scenario} • BFF→Lab {v.hopLatencyMs.toFixed(1)} ms • tarayıcı{' '}
            {olcum.tarayiciMs.toFixed(1)} ms • Protokol yanıt yükü: {(v.payloadBytes / 1000).toFixed(3)} KB ({v.payloadMeasure})
            {' • Tarayıcı HTTP transferi: '}
            {olcum.tarayiciTransferBytes != null
                ? `${(olcum.tarayiciTransferBytes / 1000).toFixed(3)} KB`
                : 'Ölçüm mevcut değil'}
            {' • BFF–Lab ağ trafiği bu değere dahil değildir.'}
            {olcum.istekKimligi ? ` • iz: ${olcum.istekKimligi.slice(0, 8)}` : ''}
        </div>
    );
}

export default function LaboratuvarSonuclari({ hastaTc }: { hastaTc?: string }) {
    const [protokol, setProtokol] = useState<Protokol>('rest');
    const [satirlar, setSatirlar] = useState<LabSatiri[]>([]);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [hata, setHata] = useState<string | null>(null);
    const [arama, setArama] = useState('');
    const [durumFiltresi, setDurumFiltresi] = useState('Tümü');
    const [seciliId, setSeciliId] = useState<number | null>(null);
    const [gecmis, setGecmis] = useState<BffSonucu | null>(null);
    const [gecmisYukleniyor, setGecmisYukleniyor] = useState(false);
    const [gecmisHata, setGecmisHata] = useState<string | null>(null);

    useEffect(() => {
        const iptal = new AbortController();
        setYukleniyor(true);
        setHata(null);
        setGecmis(null);
        setGecmisHata(null);
        Promise.all(LISTE_HASTA_IDLERI.map((id) => labGetir(id, protokol, 'S1', iptal.signal)))
            .then((sonuclar) => {
                const yeni = sonuclar.map((s) => {
                    const rapor = s.veri.reports[0] ?? null;
                    return { hasta: s.veri.patient, rapor, durum: genelDurum(rapor), olcum: s };
                });
                setSatirlar(yeni);
                const eslesen = hastaTc ? yeni.find((s) => s.hasta.tcNo === hastaTc) : undefined;
                if (eslesen) setSeciliId(eslesen.hasta.id);
            })
            .catch((e: unknown) => {
                if (!iptal.signal.aborted) {
                    setSatirlar([]);
                    setHata(hataMetni(e));
                }
            })
            .finally(() => {
                if (!iptal.signal.aborted) setYukleniyor(false);
            });
        return () => iptal.abort();
    }, [protokol, hastaTc]);

    const aranan = arama.trim().toLocaleLowerCase('tr-TR');
    const filtrelenmis = satirlar.filter((s) => {
        const aramaEslesmesi =
            !aranan || s.hasta.fullName.toLocaleLowerCase('tr-TR').includes(aranan) || s.hasta.tcNo.includes(aranan);
        const durumEslesmesi = durumFiltresi === 'Tümü' || s.durum === durumFiltresi;
        return aramaEslesmesi && durumEslesmesi;
    });
    // Arama ya da filtre değişince seçili hasta listede kalmadıysa ilk eşleşen gösterilir (T03).
    const secili = filtrelenmis.find((s) => s.hasta.id === seciliId) ?? filtrelenmis[0] ?? null;
    const gosterilenGecmis = gecmis && secili && gecmis.veri.patient.id === secili.hasta.id ? gecmis : null;

    const gecmisGetir = async () => {
        if (!secili) return;
        setGecmisYukleniyor(true);
        setGecmisHata(null);
        try {
            setGecmis(await labGetir(secili.hasta.id, protokol, 'S2'));
        } catch (e: unknown) {
            setGecmisHata(hataMetni(e));
        } finally {
            setGecmisYukleniyor(false);
        }
    };

    return (
        <main style={{ padding: 24, color: '#f3f4f6', fontFamily: 'Inter, sans-serif' }}>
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
                    <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>LABORATUVAR &amp; TAHLİL SONUÇLARI</h1>
                    <p style={{ fontSize: 12, color: '#9ca3af', margin: '4px 0 0 0' }}>
                        Hasta tahlil geçmişi, PatientService (BFF) üzerinden seçilen protokolle
                    </p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9ca3af' }}>
                        Veri kaynağı
                        <select
                            value={protokol}
                            onChange={(e) => setProtokol(e.target.value as Protokol)}
                            style={kontrolStili}
                        >
                            {PROTOKOLLER.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.ad}
                                </option>
                            ))}
                        </select>
                    </label>
                    <input
                        type="text"
                        placeholder="Hasta adı veya T.C. ara..."
                        aria-label="Hasta adı veya T.C. ara"
                        value={arama}
                        onChange={(e) => setArama(e.target.value)}
                        style={{ ...kontrolStili, borderRadius: 999, padding: '8px 14px', width: 210 }}
                    />
                </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {DURUM_FILTRELERI.map((durum) => {
                    const aktif = durumFiltresi === durum;
                    return (
                        <button
                            key={durum}
                            type="button"
                            onClick={() => setDurumFiltresi(durum)}
                            aria-pressed={aktif}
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

            {hata && (
                <div style={{ ...kutuStili, borderColor: 'rgba(244, 63, 94, 0.45)', color: '#fda4af', marginBottom: 16 }}>
                    Laboratuvar verisi alınamadı ({hata}). LabResultService ve PatientService çalışıyor mu?
                </div>
            )}

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: 16,
                    alignItems: 'start',
                }}
            >
                <div style={{ ...kutuStili, padding: 0, overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                        <tr style={{ backgroundColor: '#1c1e1d', borderBottom: '1px solid #4a4d4b' }}>
                            <th style={baslikHucreStili}>Hasta</th>
                            <th style={baslikHucreStili}>Son Tahlil</th>
                            <th style={baslikHucreStili}>Durum</th>
                        </tr>
                        </thead>
                        <tbody>
                        {filtrelenmis.map((satir) => {
                            const seciliMi = secili?.hasta.id === satir.hasta.id;
                            return (
                                <tr
                                    key={satir.hasta.id}
                                    onClick={() => setSeciliId(satir.hasta.id)}
                                    aria-selected={seciliMi}
                                    style={{
                                        backgroundColor: seciliMi ? 'rgba(29, 99, 255, 0.16)' : 'transparent',
                                        borderBottom: '1px solid #383b3a',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <td style={{ padding: '10px 12px' }}>
                                        <div style={{ fontWeight: 600, fontSize: 13 }}>{satir.hasta.fullName}</div>
                                        <div style={{ fontSize: 11, color: '#9ca3af' }}>{satir.hasta.tcNo}</div>
                                    </td>
                                    <td style={{ padding: '10px 12px', fontSize: 12 }}>
                                        {satir.rapor ? (
                                            <>
                                                <div>{satir.rapor.sampleType}</div>
                                                <div style={{ fontSize: 11, color: '#9ca3af' }}>{tarihSaat(satir.rapor.createdAt)}</div>
                                            </>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                    <td style={{ padding: '10px 12px' }}>
                      <span
                          style={{
                              ...durumRozetStili(satir.durum),
                              display: 'inline-block',
                              padding: '3px 8px',
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 600,
                          }}
                      >
                        {satir.durum}
                      </span>
                                    </td>
                                </tr>
                            );
                        })}
                        </tbody>
                    </table>
                    {yukleniyor && (
                        <div style={{ padding: 16, fontSize: 12, color: '#9ca3af' }}>Kayıtlar yükleniyor...</div>
                    )}
                    {!yukleniyor && !hata && filtrelenmis.length === 0 && (
                        <div style={{ padding: 16, fontSize: 12, color: '#9ca3af' }}>Eşleşen kayıt yok.</div>
                    )}
                </div>

                <div style={kutuStili}>
                    {secili ? (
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
                                    <div style={{ fontSize: 11, color: '#60a5fa', fontWeight: 700 }}>HASTA-{secili.hasta.id}</div>
                                    <h2 style={{ fontSize: 16, fontWeight: 700, margin: '2px 0 0 0' }}>{secili.hasta.fullName}</h2>
                                    <div style={{ fontSize: 12, color: '#9ca3af' }}>
                                        T.C. {secili.hasta.tcNo} • {secili.hasta.birthDate} • {secili.hasta.bloodType}
                                    </div>
                                </div>
                                <span
                                    style={{
                                        ...durumRozetStili(secili.durum),
                                        padding: '3px 8px',
                                        borderRadius: 999,
                                        fontSize: 11,
                                        fontWeight: 600,
                                    }}
                                >
                  {secili.durum}
                </span>
                            </div>

                            {secili.rapor ? (
                                <>
                                    <div style={{ fontSize: 12, color: '#d1d5db', marginBottom: 8 }}>
                                        Rapor #{secili.rapor.id} • {secili.rapor.doctorName} • {secili.rapor.sampleType} •{' '}
                                        {tarihSaat(secili.rapor.createdAt)}
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                        {secili.rapor.items.map((kalem) => (
                                            <div
                                                key={kalem.id}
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
                        <span style={{ fontSize: 12, fontWeight: 600 }}>
                          {kalem.testName} <span style={{ color: '#9ca3af', fontWeight: 400 }}>({kalem.testCode})</span>
                        </span>
                                                <div style={{ textAlign: 'right' }}>
                                                    <div style={{ fontSize: 13, fontWeight: 700, color: kalem.critical ? '#fda4af' : '#6ee7b7' }}>
                                                        {kalem.resultValue} <span style={{ fontSize: 11, fontWeight: 400 }}>{kalem.unit}</span>
                                                    </div>
                                                    <div style={{ fontSize: 11, color: '#9ca3af' }}>{kalem.critical ? 'Kritik' : 'Normal'}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: '#9ca3af' }}>
                                    Bu hastanın kayıtlı tahlil raporu yok.
                                </div>
                            )}

                            <OlcumBilgisi olcum={secili.olcum} />

                            <button
                                type="button"
                                onClick={gecmisGetir}
                                disabled={gecmisYukleniyor}
                                style={{
                                    marginTop: 14,
                                    backgroundColor: gecmisYukleniyor ? '#4b5563' : '#2563eb',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: 8,
                                    padding: '8px 14px',
                                    fontSize: 12,
                                    fontWeight: 600,
                                    cursor: gecmisYukleniyor ? 'not-allowed' : 'pointer',
                                }}
                            >
                                {gecmisYukleniyor ? 'Getiriliyor...' : 'Tüm tahlil geçmişini getir (S2)'}
                            </button>
                            {gecmisHata && <div style={{ fontSize: 12, color: '#fda4af', marginTop: 8 }}>{gecmisHata}</div>}

                            {gosterilenGecmis && (
                                <div style={{ marginTop: 14 }}>
                                    <div style={{ fontSize: 12, fontWeight: 700 }}>
                                        {gosterilenGecmis.veri.reports.length} rapor •{' '}
                                        {gosterilenGecmis.veri.reports.reduce((t, r) => t + r.items.length, 0)} kalem •{' '}
                                        {gosterilenGecmis.veri.reports.reduce((t, r) => t + r.items.filter((k) => k.critical).length, 0)}{' '}
                                        kritik değer
                                    </div>
                                    <OlcumBilgisi olcum={gosterilenGecmis} />
                                    <div style={{ maxHeight: 260, overflowY: 'auto', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                        {gosterilenGecmis.veri.reports.map((rapor) => {
                                            const kritik = rapor.items.filter((k) => k.critical).length;
                                            return (
                                                <div
                                                    key={rapor.id}
                                                    style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        fontSize: 11,
                                                        backgroundColor: '#2c2f2e',
                                                        border: '1px solid #434644',
                                                        borderRadius: 6,
                                                        padding: '6px 10px',
                                                    }}
                                                >
                          <span>
                            #{rapor.id} • {tarihSaat(rapor.createdAt)} • {rapor.sampleType} • {rapor.doctorName}
                          </span>
                                                    <span style={{ color: kritik ? '#fda4af' : '#6ee7b7' }}>
                            {kritik ? `${kritik} kritik` : 'normal'}
                          </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: '#9ca3af' }}>
                            {yukleniyor ? 'Yükleniyor...' : 'Gösterilecek hasta yok.'}
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}

const kontrolStili: CSSProperties = {
    backgroundColor: '#343736',
    color: '#f9fafb',
    border: '1px solid #525654',
    borderRadius: 8,
    padding: '7px 10px',
    fontSize: 12,
    outline: 'none',
};

const kutuStili: CSSProperties = {
    backgroundColor: '#232524',
    border: '1px solid #4a4d4b',
    borderRadius: 12,
    padding: 16,
};

const baslikHucreStili: CSSProperties = { padding: '10px 12px', fontSize: 11, color: '#9ca3af' };