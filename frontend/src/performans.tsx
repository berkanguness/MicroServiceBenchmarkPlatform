import K6RunnerPanel from './K6RunnerPanel';
import { useRef, useState, type CSSProperties } from 'react';
import { labGetir, PROTOKOLLER, type Protokol, type Senaryo } from './api';
import { GecikmeZamanGrafigi, KarsilastirmaGrafigi, PROTOKOL_RENGI, type ZamanNoktasi } from './grafikler';

type SenaryoKodu = 'S1' | 'S2' | 'S3' | 'S5' | 'S9-S1' | 'S9-S2';

interface SenaryoTanimi {
    id: SenaryoKodu;
    ad: string;
    aciklama: string;
    /** Yalnız S9: sabit hızda gönderilecek işlem. */
    sabitHizIslemi?: Senaryo;
}

interface TestSonucu {
    protokol: Protokol;
    protokolAd: string;
    senaryoAd: string;
    sabitHiz: boolean;
    hedefHiz: number;
    basarili: number;
    hatali: number;
    kacirilan: number;
    s1Adet: number;
    s2Adet: number;
    gecenSn: number;
    rps: number;
    ortMs: number;
    p95Ms: number;
    minMs: number;
    maxMs: number;
    ortHopMs: number;
    ortBayt: number;
    olcu: string;
    zamanSerisi: ZamanNoktasi[];
}

/** QA k6 senaryolarıyla aynı tanımlar (tests/k6/lib/workload.mjs, docs/qa/DENEY-PLANI.md). */
const SENARYOLAR: SenaryoTanimi[] = [
    { id: 'S1', ad: 'S1 – Hasta özeti', aciklama: 'Hasta 3, son rapor (1 rapor, 10 kalem).' },
    { id: 'S2', ad: 'S2 – Tahlil geçmişi', aciklama: 'Hasta 1, tüm geçmiş (100 rapor, 1000 kalem).' },
    { id: 'S3', ad: 'S3 – Sıralı akış (S1 → S2)', aciklama: 'Her kullanıcı sırayla bir S1, bir S2 ister.' },
    { id: 'S5', ad: 'S5 – Karışık yük (%80 S1, %20 S2)', aciklama: 'Her 100 istekte 80 S1, 20 S2; k6 ile aynı dağılım.' },
    {
        id: 'S9-S1',
        ad: 'S9 – Sabit hız, S1',
        aciklama: 'Cevap beklenmeden saniyede sabit sayıda S1 gönderilir (açık model).',
        sabitHizIslemi: 'S1',
    },
    {
        id: 'S9-S2',
        ad: 'S9 – Sabit hız, S2',
        aciklama: 'Cevap beklenmeden saniyede sabit sayıda S2 gönderilir (açık model).',
        sabitHizIslemi: 'S2',
    },
];

/** QA smoke ile aynı hastalar. */
const HASTA: Record<Senaryo, number> = { S1: 3, S2: 1 };
const ISINMA_ISTEGI = 2;
const ISTEK_ZAMAN_ASIMI_MS = 10_000;
/** S9'da aynı anda bekleyen istek sınırı; aşılırsa istek gönderilmez, "kaçırılan" sayılır (k6 dropped_iterations gibi). */
const AZAMI_ESZAMANLI = 50;

/** S3 ve S5 için sıradaki işlem; k6 operationScenario ile aynı kural. */
function islemSec(senaryo: SenaryoKodu, sira: number): Senaryo {
    if (senaryo === 'S1' || senaryo === 'S2') return senaryo;
    if (senaryo === 'S3') return sira % 2 === 0 ? 'S1' : 'S2';
    // S5: 21 ile 100 aralarında asal; her 100'lük pencerede tam 80 S1 ve 20 S2, S2'ler dağınık.
    return ((sira % 100) * 21) % 100 < 80 ? 'S1' : 'S2';
}

function yuzdelik(sirali: number[], p: number): number {
    if (sirali.length === 0) return 0;
    const sira = Math.min(sirali.length - 1, Math.max(0, Math.ceil((p / 100) * sirali.length) - 1));
    return sirali[sira];
}

function ortalama(degerler: number[]): number {
    return degerler.length ? degerler.reduce((a, b) => a + b, 0) / degerler.length : 0;
}

const bekle = (ms: number) => new Promise<void>((tamam) => setTimeout(tamam, Math.max(0, ms)));

/**
 * Bir protokolü ölçer. Önce ısınma istekleri (sayılmaz). Sonra:
 * - S1/S2/S3/S5 (kapalı model): `vu` kullanıcı `sureSn` boyunca, her biri cevabı bekleyip sıradakini ister.
 * - S9 (açık model): cevap beklenmeden saniyede `hiz` istek gönderilir.
 * Süreler tarayıcıda ölçülür; resmi benchmark k6 ile yapılır.
 */
async function protokolOlc(
    protokol: Protokol,
    protokolAd: string,
    senaryo: SenaryoTanimi,
    vu: number,
    hiz: number,
    sureSn: number,
    iptal: AbortSignal,
): Promise<TestSonucu> {
    const ilkIslem = senaryo.sabitHizIslemi ?? islemSec(senaryo.id, 0);
    for (let i = 0; i < ISINMA_ISTEGI && !iptal.aborted; i++) {
        try {
            await labGetir(HASTA[ilkIslem], protokol, ilkIslem, iptal);
        } catch {
            // ısınma isteği sayılmaz
        }
    }

    const sureler: number[] = [];
    const hoplar: number[] = [];
    const baytlar: number[] = [];
    const adet: Record<Senaryo, number> = { S1: 0, S2: 0 };
    let hatali = 0;
    let kacirilan = 0;
    let olcu = '';
    // Saniye kovaları: her başarılı isteğin süresi bittiği saniyeye eklenir.
    const kovaToplam: number[] = [];
    const kovaAdet: number[] = [];
    const baslangic = performance.now();
    const bitis = baslangic + sureSn * 1000;

    const tekIstek = async (islem: Senaryo) => {
        try {
            const sinyal = AbortSignal.any([iptal, AbortSignal.timeout(ISTEK_ZAMAN_ASIMI_MS)]);
            const sonuc = await labGetir(HASTA[islem], protokol, islem, sinyal);
            sureler.push(sonuc.tarayiciMs);
            hoplar.push(sonuc.veri.hopLatencyMs);
            baytlar.push(sonuc.veri.payloadBytes);
            adet[islem]++;
            olcu = olcu && olcu !== sonuc.veri.payloadMeasure ? 'karışık' : sonuc.veri.payloadMeasure;
            const kova = Math.floor((performance.now() - baslangic) / 1000);
            kovaToplam[kova] = (kovaToplam[kova] ?? 0) + sonuc.tarayiciMs;
            kovaAdet[kova] = (kovaAdet[kova] ?? 0) + 1;
        } catch {
            if (!iptal.aborted) hatali++;
        }
    };

    if (senaryo.sabitHizIslemi) {
        const islem = senaryo.sabitHizIslemi;
        const aralikMs = 1000 / hiz;
        const ucusta = new Set<Promise<void>>();
        let sonraki = baslangic;
        while (performance.now() < bitis && !iptal.aborted) {
            if (ucusta.size >= AZAMI_ESZAMANLI) {
                kacirilan++;
            } else {
                const istek: Promise<void> = tekIstek(islem).finally(() => ucusta.delete(istek));
                ucusta.add(istek);
            }
            sonraki += aralikMs;
            await bekle(sonraki - performance.now());
        }
        await Promise.all(ucusta);
    } else {
        let sira = 0;
        const kullanici = async () => {
            while (performance.now() < bitis && !iptal.aborted) {
                await tekIstek(islemSec(senaryo.id, sira++));
            }
        };
        await Promise.all(Array.from({ length: vu }, () => kullanici()));
    }

    const gecenSn = (performance.now() - baslangic) / 1000;
    const sirali = [...sureler].sort((a, b) => a - b);
    const zamanSerisi: ZamanNoktasi[] = [];
    kovaAdet.forEach((n, sn) => {
        if (n) zamanSerisi.push({ sn, ortMs: kovaToplam[sn] / n, adet: n });
    });
    return {
        protokol,
        protokolAd,
        senaryoAd: senaryo.ad,
        sabitHiz: senaryo.sabitHizIslemi !== undefined,
        hedefHiz: hiz,
        basarili: sureler.length,
        hatali,
        kacirilan,
        s1Adet: adet.S1,
        s2Adet: adet.S2,
        gecenSn,
        rps: gecenSn > 0 ? sureler.length / gecenSn : 0,
        ortMs: ortalama(sureler),
        p95Ms: yuzdelik(sirali, 95),
        minMs: sirali[0] ?? 0,
        maxMs: sirali[sirali.length - 1] ?? 0,
        ortHopMs: ortalama(hoplar),
        ortBayt: ortalama(baytlar),
        olcu,
        zamanSerisi,
    };
}

const ms = (n: number) => n.toFixed(1);
const bayt = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} B`;

export default function PerformansTesti() {
    const [protokolSecimi, setProtokolSecimi] = useState<'hepsi' | Protokol>('hepsi');
    const [senaryoKodu, setSenaryoKodu] = useState<SenaryoKodu>('S1');
    const [vu, setVu] = useState(2);
    const [hiz, setHiz] = useState(5);
    const [sureSn, setSureSn] = useState(10);
    const [calisiyor, setCalisiyor] = useState(false);
    const [k6Active, setK6Active] = useState(false);
    const [ilerleme, setIlerleme] = useState('');
    const [sonuclar, setSonuclar] = useState<TestSonucu[]>([]);
    const iptalRef = useRef<AbortController | null>(null);

    const senaryo = SENARYOLAR.find((s) => s.id === senaryoKodu) ?? SENARYOLAR[0];
    const sabitHiz = senaryo.sabitHizIslemi !== undefined;

    const testiCalistir = async () => {
        if (k6Active) return;
        const iptal = new AbortController();
        iptalRef.current = iptal;
        setCalisiyor(true);
        setSonuclar([]);
        const protokoller =
            protokolSecimi === 'hepsi' ? PROTOKOLLER : PROTOKOLLER.filter((p) => p.id === protokolSecimi);
        const yeni: TestSonucu[] = [];
        // Protokoller aynı anda değil, sırayla ölçülür; birbirinin kaynağını paylaşmasın diye.
        for (const p of protokoller) {
            if (iptal.signal.aborted) break;
            setIlerleme(`${p.ad} ölçülüyor (${sureSn} sn, ${sabitHiz ? `${hiz} istek/sn` : `${vu} VU`})...`);
            yeni.push(await protokolOlc(p.id, p.ad, senaryo, vu, hiz, sureSn, iptal.signal));
            setSonuclar([...yeni]);
        }
        setIlerleme(iptal.signal.aborted ? 'Test durduruldu.' : '');
        setCalisiyor(false);
        iptalRef.current = null;
    };

    const durdur = () => iptalRef.current?.abort();

    const gecerli = sonuclar.filter((s) => s.basarili > 0);
    const enHizli = [...gecerli].sort((a, b) => a.ortMs - b.ortMs)[0] ?? null;
    const enKucuk = [...gecerli].sort((a, b) => a.ortBayt - b.ortBayt)[0] ?? null;
    const enBuyukOrt = Math.max(1, ...gecerli.map((s) => s.ortMs));

    return (
        <div style={{ padding: 24, color: '#f3f4f6', fontFamily: 'Inter, sans-serif' }}>
            <div style={{ marginBottom: 16 }}>
                <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>MİKROSERVİS PERFORMANS KARŞILAŞTIRMASI</h1>
                <p style={{ fontSize: 12, color: '#9ca3af', margin: '4px 0 0 0' }}>
                    REST, GraphQL ve gRPC'yi PatientService (BFF) üzerinden aynı veriyle karşılaştırın
                </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12, marginBottom: 8 }}>
                <label style={etiketStili}>
                    Protokol
                    <select
                        value={protokolSecimi}
                        onChange={(e) => setProtokolSecimi(e.target.value as 'hepsi' | Protokol)}
                        disabled={calisiyor}
                        style={kontrolStili}
                    >
                        <option value="hepsi">Üç protokol (sırayla)</option>
                        {PROTOKOLLER.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.ad}
                            </option>
                        ))}
                    </select>
                </label>

                <label style={etiketStili}>
                    Senaryo
                    <select
                        value={senaryoKodu}
                        onChange={(e) => setSenaryoKodu(e.target.value as SenaryoKodu)}
                        disabled={calisiyor}
                        style={kontrolStili}
                    >
                        {SENARYOLAR.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.ad}
                            </option>
                        ))}
                    </select>
                </label>

                {sabitHiz ? (
                    <label style={etiketStili}>
                        Hedef hız (istek/sn)
                        <input
                            type="number"
                            min={1}
                            max={50}
                            value={hiz}
                            onChange={(e) => setHiz(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
                            disabled={calisiyor}
                            style={{ ...kontrolStili, width: 90 }}
                        />
                    </label>
                ) : (
                    <label style={etiketStili}>
                        Sanal kullanıcı (VU)
                        <input
                            type="number"
                            min={1}
                            max={10}
                            value={vu}
                            onChange={(e) => setVu(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
                            disabled={calisiyor}
                            style={{ ...kontrolStili, width: 90 }}
                        />
                    </label>
                )}

                <label style={etiketStili}>
                    Süre (saniye)
                    <input
                        type="number"
                        min={3}
                        max={60}
                        value={sureSn}
                        onChange={(e) => setSureSn(Math.min(60, Math.max(3, Number(e.target.value) || 3)))}
                        disabled={calisiyor}
                        style={{ ...kontrolStili, width: 90 }}
                    />
                </label>

                <button
                    type="button"
                    onClick={calisiyor ? durdur : testiCalistir}
                    disabled={k6Active && !calisiyor}
                    style={{
                        backgroundColor: calisiyor ? '#b91c1c' : '#2563eb',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 8,
                        padding: '9px 16px',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                    }}
                >
                    {calisiyor ? 'Durdur' : 'Performans Testini Başlat'}
                </button>
                {ilerleme && <span style={{ fontSize: 12, color: '#93c5fd' }}>{ilerleme}</span>}
            </div>
            <p style={{ fontSize: 12, color: '#9ca3af', margin: '0 0 20px 0' }}>{senaryo.aciklama}</p>

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: 14,
                    marginBottom: 20,
                }}
            >
                <div style={ozetKartStili('#131b2e', '#1e3a8a')}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#93c5fd' }}>TEST EDİLEN PROTOKOL</div>
                    <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{sonuclar.length || '—'}</div>
                </div>
                <div style={ozetKartStili('#0f2420', '#065f46')}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#6ee7b7' }}>EN HIZLI (ORTALAMA)</div>
                    <div style={{ fontSize: 16, fontWeight: 700, marginTop: 6 }}>
                        {enHizli ? `${enHizli.protokolAd} (${ms(enHizli.ortMs)} ms)` : 'Başarılı sonuç yok'}
                    </div>
                </div>
                <div style={ozetKartStili('#232524', '#4a4d4b')}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af' }}>EN KÜÇÜK CEVAP (ORTALAMA)</div>
                    <div style={{ fontSize: 16, fontWeight: 700, marginTop: 6 }}>
                        {enKucuk ? `${enKucuk.protokolAd} (${bayt(enKucuk.ortBayt)})` : '—'}
                    </div>
                </div>
            </div>

            {gecerli.length > 0 && (
                <div
                    style={{ backgroundColor: '#232524', border: '1px solid #4a4d4b', borderRadius: 12, padding: 18, marginBottom: 20 }}
                >
                    <h2 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 14px 0' }}>Grafikler</h2>
                    <GecikmeZamanGrafigi
                        seriler={gecerli.map((s) => ({ protokol: s.protokol, ad: s.protokolAd, noktalar: s.zamanSerisi }))}
                    />
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                            gap: 12,
                            marginTop: 12,
                        }}
                    >
                        <KarsilastirmaGrafigi
                            baslik="Ortalama yanıt süresi (ms)"
                            degerler={gecerli.map((s) => ({ protokol: s.protokol, ad: s.protokolAd, deger: s.ortMs }))}
                            bicim={(d) => `${ms(d)} ms`}
                        />
                        <KarsilastirmaGrafigi
                            baslik="p95 yanıt süresi (ms)"
                            degerler={gecerli.map((s) => ({ protokol: s.protokol, ad: s.protokolAd, deger: s.p95Ms }))}
                            bicim={(d) => `${ms(d)} ms`}
                        />
                        <KarsilastirmaGrafigi
                            baslik="Saniyede başarılı istek"
                            degerler={gecerli.map((s) => ({ protokol: s.protokol, ad: s.protokolAd, deger: s.rps }))}
                            bicim={(d) => d.toFixed(1)}
                        />
                        <KarsilastirmaGrafigi
                            baslik="Ortalama cevap boyutu (bayt)"
                            degerler={gecerli.map((s) => ({ protokol: s.protokol, ad: s.protokolAd, deger: s.ortBayt }))}
                            bicim={bayt}
                        />
                    </div>
                    <p style={{ fontSize: 11, color: '#9ca3af', margin: '10px 0 0 0', lineHeight: 1.5 }}>
                        Cevap boyutu grafiğinde REST/GraphQL HTTP gövdesi, gRPC ise Protobuf mesaj boyutudur; birebir aynı ölçü
                        değildir. S3 ve S5'te boyut, S1 ve S2 cevaplarının ortalamasıdır. Protokoller sırayla ölçüldüğü için zaman
                        grafiğinde her biri kendi 1. saniyesinden başlar.
                    </p>
                </div>
            )}

            <div style={{ backgroundColor: '#232524', border: '1px solid #4a4d4b', borderRadius: 12, padding: 18 }}>
                <h2 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 14px 0' }}>Servis Bazlı Yanıt Süresi Karşılaştırması</h2>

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
                        {sonuclar.map((s) => {
                            const genislik = s.basarili ? Math.max(4, Math.round((s.ortMs / enBuyukOrt) * 100)) : 0;
                            return (
                                <div
                                    key={s.protokol}
                                    style={{ backgroundColor: '#2c2f2e', border: '1px solid #434644', borderRadius: 10, padding: '12px 14px' }}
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
                                            <strong style={{ fontSize: 13, color: '#ffffff' }}>
                                                {s.protokolAd} • {s.senaryoAd}
                                            </strong>
                                            <span style={{ marginLeft: 8, fontSize: 11, color: s.basarili ? '#6ee7b7' : '#fcd34d' }}>
                        ({s.basarili ? 'Canlı İstek' : 'Başarısız'})
                      </span>
                                        </div>
                                        <div style={{ fontSize: 12, color: '#d1d5db' }}>
                                            Ort: <strong style={{ color: '#60a5fa' }}>{ms(s.ortMs)} ms</strong> • p95: {ms(s.p95Ms)} ms • Min:{' '}
                                            {ms(s.minMs)} ms • Max: {ms(s.maxMs)} ms
                                        </div>
                                    </div>
                                    <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 8, lineHeight: 1.5 }}>
                                        {s.basarili} başarılı, {s.hatali} hatalı istek (S1: {s.s1Adet}, S2: {s.s2Adet}) •{' '}
                                        {s.rps.toFixed(1)} istek/sn
                                        {s.sabitHiz ? ` (hedef ${s.hedefHiz}, kaçırılan ${s.kacirilan})` : ''} • BFF→Lab ort.{' '}
                                        {ms(s.ortHopMs)} ms • ort. cevap {bayt(s.ortBayt)} ({s.olcu || '—'})
                                    </div>
                                    <div style={{ width: '100%', height: 8, backgroundColor: '#1b1d24', borderRadius: 999, overflow: 'hidden' }}>
                                        <div
                                            data-renk=""
                                            style={{
                                                width: `${genislik}%`,
                                                height: '100%',
                                                backgroundColor: PROTOKOL_RENGI[s.protokol],
                                            }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                <p style={{ fontSize: 11, color: '#9ca3af', margin: '14px 0 0 0', lineHeight: 1.5 }}>
                    Bu ekran tanıtım amaçlıdır: süreler tarayıcıda ölçülür ve BFF katmanını içerir. "BFF→Lab" yalnız
                    PatientService ile LabResultService arasındaki süredir. Tarayıcı aynı adrese en fazla 6 bağlantı açtığı için
                    yüksek VU ya da hız değerlerinde istekler sıraya girer. S2b, S10 ve yüksek yük senaryoları (S4, S8, spike,
                    soak) yalnız k6 ile koşulur. Resmi sonuçlar k6 ile ölçülür.
                </p>
            </div>
            <K6RunnerPanel demoActive={calisiyor} onActive={setK6Active} />
        </div>
    );
}

const etiketStili: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    fontSize: 11,
    fontWeight: 600,
    color: '#9ca3af',
};

const kontrolStili: CSSProperties = {
    backgroundColor: '#232524',
    color: '#f9fafb',
    border: '1px solid #4a4d4b',
    borderRadius: 8,
    padding: '8px 12px',
    fontSize: 12,
    fontWeight: 600,
};

const ozetKartStili = (bg: string, border: string): CSSProperties => ({
    backgroundColor: bg,
    border: `1px solid ${border}`,
    borderRadius: 12,
    padding: 16,
});