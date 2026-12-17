import { useState, type CSSProperties, type MouseEvent } from 'react';
import type { Protokol } from './api';

/** Protokol renkleri: her protokol her grafikte aynı renkte (renk sırayla değil, protokole göre). */
export const PROTOKOL_RENGI: Record<Protokol, string> = {
    rest: '#338ced',
    graphql: '#e76624',
    grpc: '#00a888',
};

const YAZI = '#e5e7eb';
const IKINCIL_YAZI = '#9ca3af';
const IZGARA = '#3a3d3c';
const YUZEY = '#232524';

export interface ZamanNoktasi {
    /** Ölçüm başından itibaren kaçıncı saniye (0'dan başlar). */
    sn: number;
    ortMs: number;
    adet: number;
}

export interface ZamanSerisi {
    protokol: Protokol;
    ad: string;
    noktalar: ZamanNoktasi[];
}

export interface CubukDegeri {
    protokol: Protokol;
    ad: string;
    deger: number;
}

/** Eksen üst sınırı için okunur bir sayı: 1, 2, 5 × 10^n. */
function guzelUstSinir(deger: number): number {
    if (deger <= 0) return 1;
    const us = 10 ** Math.floor(Math.log10(deger));
    for (const carpan of [1, 2, 2.5, 5, 10]) {
        if (carpan * us >= deger) return carpan * us;
    }
    return 10 * us;
}

function Lejant({ ogeler }: { ogeler: { protokol: Protokol; ad: string }[] }) {
    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 11, color: IKINCIL_YAZI }}>
            {ogeler.map((o) => (
                <span key={o.protokol} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 3, borderRadius: 2, backgroundColor: PROTOKOL_RENGI[o.protokol] }} />
                    {o.ad}
        </span>
            ))}
        </div>
    );
}

const GEN = 640;
const YUK = 240;
const SOL = 48;
const SAG = 70;
const UST = 12;
const ALT = 30;

/** Saniye saniye ortalama yanıt süresi; protokoller aynı anda değil sırayla koştuğu için her biri kendi 0. saniyesinden başlar. */
export function GecikmeZamanGrafigi({ seriler }: { seriler: ZamanSerisi[] }) {
    const [hoverSn, setHoverSn] = useState<number | null>(null);
    const dolu = seriler.filter((s) => s.noktalar.length > 0);
    if (dolu.length === 0) return null;

    const sonSn = Math.max(1, ...dolu.flatMap((s) => s.noktalar.map((n) => n.sn)));
    const ustMs = guzelUstSinir(Math.max(...dolu.flatMap((s) => s.noktalar.map((n) => n.ortMs))));
    const x = (sn: number) => SOL + (sn / sonSn) * (GEN - SOL - SAG);
    const y = (ms: number) => UST + (1 - ms / ustMs) * (YUK - UST - ALT);
    const yTikleri = [0, 0.25, 0.5, 0.75, 1].map((t) => t * ustMs);
    const xAdim = Math.max(1, Math.ceil(sonSn / 6));
    const xTikleri = Array.from({ length: Math.floor(sonSn / xAdim) + 1 }, (_, i) => i * xAdim);

    // Serinin sonundaki doğrudan etiketler üst üste binmesin diye en az 14 px aralıkla dizilir.
    const sonEtiketler = dolu
        .map((s) => {
            const son = s.noktalar[s.noktalar.length - 1];
            return { s, son, etiketY: y(son.ortMs) };
        })
        .sort((a, b) => a.etiketY - b.etiketY);
    for (let i = 1; i < sonEtiketler.length; i++) {
        sonEtiketler[i].etiketY = Math.max(sonEtiketler[i].etiketY, sonEtiketler[i - 1].etiketY + 14);
    }

    const fareHareketi = (e: MouseEvent<SVGRectElement>) => {
        const kutu = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
        if (!kutu) return;
        const svgX = ((e.clientX - kutu.left) / kutu.width) * GEN;
        const sn = Math.round(((svgX - SOL) / (GEN - SOL - SAG)) * sonSn);
        setHoverSn(Math.min(sonSn, Math.max(0, sn)));
    };

    const hoverDegerleri =
        hoverSn === null
            ? []
            : dolu
                .map((s) => ({ s, n: s.noktalar.find((n) => n.sn === hoverSn) }))
                .filter((d): d is { s: ZamanSerisi; n: ZamanNoktasi } => d.n !== undefined);

    return (
        <div style={grafikKutusu}>
            <div style={grafikBaslik}>Yanıt süresi, saniye saniye (ortalama, ms)</div>
            <Lejant ogeler={dolu} />
            <div style={{ position: 'relative', marginTop: 8 }}>
                <svg viewBox={`0 0 ${GEN} ${YUK}`} width="100%" role="img" aria-label="Protokollere göre saniyelik ortalama yanıt süresi">
                    {yTikleri.map((t) => (
                        <g key={t}>
                            <line x1={SOL} x2={GEN - SAG} y1={y(t)} y2={y(t)} stroke={IZGARA} strokeWidth={1} />
                            <text x={SOL - 6} y={y(t) + 3} fontSize={10} fill={IKINCIL_YAZI} textAnchor="end">
                                {Math.round(t)}
                            </text>
                        </g>
                    ))}
                    {xTikleri.map((t) => (
                        <text key={t} x={x(t)} y={YUK - ALT + 16} fontSize={10} fill={IKINCIL_YAZI} textAnchor="middle">
                            {t + 1}. sn
                        </text>
                    ))}

                    {dolu.map((s) => (
                        <polyline
                            key={s.protokol}
                            points={s.noktalar.map((n) => `${x(n.sn)},${y(n.ortMs)}`).join(' ')}
                            fill="none"
                            stroke={PROTOKOL_RENGI[s.protokol]}
                            strokeWidth={2}
                            strokeLinejoin="round"
                            strokeLinecap="round"
                        />
                    ))}

                    {sonEtiketler.map(({ s, son, etiketY }) => (
                        <text key={s.protokol} x={x(son.sn) + 8} y={etiketY + 4} fontSize={11} fontWeight={600} fill={YAZI}>
                            {s.ad}
                        </text>
                    ))}

                    {hoverSn !== null && (
                        <g>
                            <line x1={x(hoverSn)} x2={x(hoverSn)} y1={UST} y2={YUK - ALT} stroke={IKINCIL_YAZI} strokeWidth={1} strokeDasharray="3 3" />
                            {hoverDegerleri.map(({ s, n }) => (
                                <circle key={s.protokol} cx={x(n.sn)} cy={y(n.ortMs)} r={4.5} fill={PROTOKOL_RENGI[s.protokol]} stroke={YUZEY} strokeWidth={2} />
                            ))}
                        </g>
                    )}

                    <rect
                        x={SOL}
                        y={UST}
                        width={GEN - SOL - SAG}
                        height={YUK - UST - ALT}
                        fill="transparent"
                        onMouseMove={fareHareketi}
                        onMouseLeave={() => setHoverSn(null)}
                    />
                </svg>

                {hoverSn !== null && hoverDegerleri.length > 0 && (
                    <div
                        style={{
                            ...ipucuStili,
                            left: `${(x(hoverSn) / GEN) * 100}%`,
                            transform: x(hoverSn) > GEN / 2 ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)',
                        }}
                    >
                        <div style={{ fontWeight: 700, marginBottom: 4 }}>{hoverSn + 1}. saniye</div>
                        {hoverDegerleri.map(({ s, n }) => (
                            <div key={s.protokol} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: PROTOKOL_RENGI[s.protokol] }} />
                                {s.ad}: {n.ortMs.toFixed(1)} ms ({n.adet} istek)
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

const SATIR = 30;
const CUBUK = 16;
const ETIKET = 72;

/** Tek bir ölçüyü (tek birim) protokollere göre yatay çubuklarla gösterir. */
export function KarsilastirmaGrafigi({
                                         baslik,
                                         degerler,
                                         bicim,
                                     }: {
    baslik: string;
    degerler: CubukDegeri[];
    bicim: (deger: number) => string;
}) {
    const [hover, setHover] = useState<Protokol | null>(null);
    if (degerler.length === 0) return null;
    const genislik = 320;
    const yukseklik = degerler.length * SATIR + 6;
    const enBuyuk = Math.max(...degerler.map((d) => d.deger), 0) || 1;
    const cubukAlani = genislik - ETIKET - 80;

    return (
        <div style={grafikKutusu}>
            <div style={grafikBaslik}>{baslik}</div>
            <svg viewBox={`0 0 ${genislik} ${yukseklik}`} width="100%" role="img" aria-label={baslik}>
                {degerler.map((d, i) => {
                    const ust = i * SATIR + (SATIR - CUBUK) / 2;
                    const w = Math.max(4, (d.deger / enBuyuk) * cubukAlani);
                    const r = Math.min(4, w / 2);
                    const x0 = ETIKET;
                    // Sol ucu eksene yaslı, sağ (veri) ucu 4 px yuvarlatılmış çubuk.
                    const yol = `M ${x0} ${ust} h ${w - r} a ${r} ${r} 0 0 1 ${r} ${r} v ${CUBUK - 2 * r} a ${r} ${r} 0 0 1 ${-r} ${r} h ${-(w - r)} z`;
                    const soluk = hover !== null && hover !== d.protokol;
                    return (
                        <g
                            key={d.protokol}
                            onMouseEnter={() => setHover(d.protokol)}
                            onMouseLeave={() => setHover(null)}
                            style={{ cursor: 'default' }}
                        >
                            <rect x={0} y={i * SATIR} width={genislik} height={SATIR} fill="transparent" />
                            <text x={ETIKET - 8} y={ust + CUBUK / 2 + 4} fontSize={11} fill={YAZI} textAnchor="end">
                                {d.ad}
                            </text>
                            <path d={yol} fill={PROTOKOL_RENGI[d.protokol]} opacity={soluk ? 0.35 : 1} />
                            <text x={x0 + w + 6} y={ust + CUBUK / 2 + 4} fontSize={11} fontWeight={600} fill={YAZI}>
                                {bicim(d.deger)}
                            </text>
                            <title>{`${d.ad}: ${bicim(d.deger)}`}</title>
                        </g>
                    );
                })}
                <line x1={ETIKET} x2={ETIKET} y1={0} y2={yukseklik} stroke={IZGARA} strokeWidth={1} />
            </svg>
        </div>
    );
}

const grafikKutusu: CSSProperties = {
    backgroundColor: '#2c2f2e',
    border: '1px solid #434644',
    borderRadius: 10,
    padding: '12px 14px',
};

const grafikBaslik: CSSProperties = { fontSize: 12, fontWeight: 700, color: YAZI, marginBottom: 6 };

const ipucuStili: CSSProperties = {
    position: 'absolute',
    top: 8,
    pointerEvents: 'none',
    backgroundColor: '#111312',
    border: '1px solid #4a4d4b',
    borderRadius: 8,
    padding: '8px 10px',
    fontSize: 11,
    color: YAZI,
    whiteSpace: 'nowrap',
    boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
};