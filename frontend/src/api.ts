export type Protokol = 'rest' | 'graphql' | 'grpc';
export type Senaryo = 'S1' | 'S2';

export const PROTOKOLLER: ReadonlyArray<{ id: Protokol; ad: string }> = [
    { id: 'rest', ad: 'REST' },
    { id: 'graphql', ad: 'GraphQL' },
    { id: 'grpc', ad: 'gRPC' },
];

export interface Hasta {
    id: number;
    tcNo: string;
    fullName: string;
    birthDate: string;
    bloodType: string;
}

export interface LabKalemi {
    id: number;
    testCode: string;
    testName: string;
    resultValue: number;
    unit: string;
    critical: boolean;
}

export interface LabRaporu {
    id: number;
    doctorName: string;
    sampleType: string;
    createdAt: string;
    items: LabKalemi[];
}

/** PatientService BFF cevabı: GET /api/bff/patients/{id}/lab?protocol=...&scenario=... */
export interface BffCevabi {
    protocol: Protokol;
    scenario: Senaryo;
    hopLatencyMs: number;
    payloadBytes: number;
    payloadMeasure: string;
    patient: Hasta;
    reports: LabRaporu[];
}

export interface BffSonucu {
    veri: BffCevabi;
    /** Tarayıcıdan ölçülen gidiş-dönüş süresi (ms): BFF + LabResultService + ağ + JSON çözme. */
    tarayiciMs: number;
    tarayiciTransferBytes?: number | null;
    /** S11: BFF'in döndürdüğü iz kimliği (X-Request-Id). */
    istekKimligi: string | null;
}

export class BffHatasi extends Error {
    readonly durum: number;

    constructor(durum: number, mesaj: string) {
        super(mesaj);
        this.name = 'BffHatasi';
        this.durum = durum;
    }
}

export async function labGetir(
    hastaId: number,
    protokol: Protokol,
    senaryo: Senaryo,
    signal?: AbortSignal,
): Promise<BffSonucu> {
    const adres = `/api/bff/patients/${hastaId}/lab?protocol=${protokol}&scenario=${senaryo}`;
    const baslangic = performance.now();
    const cevap = await fetch(adres, { signal, headers: { Accept: 'application/json' } });
    const govde: unknown = await cevap.json().catch(() => null);
    const tarayiciMs = performance.now() - baslangic;
    if (!cevap.ok) {
        const detay =
            typeof govde === 'object' && govde !== null && 'detail' in govde
                ? String((govde as { detail: unknown }).detail)
                : `HTTP ${cevap.status}`;
        throw new BffHatasi(cevap.status, detay);
    }
    const mutlakAdres = new URL(adres, window.location.origin).href;
    const kaynaklar = performance.getEntriesByName(mutlakAdres, 'resource') as PerformanceResourceTiming[];
    const eslesen = kaynaklar.filter(k => k.startTime >= baslangic && k.responseEnd <= performance.now());
    const transfer = eslesen.length === 1 ? eslesen[0].transferSize : null;
    const tarayiciTransferBytes = typeof transfer === 'number' && Number.isFinite(transfer) && transfer > 0
        ? transfer : null;

    return { veri: govde as BffCevabi, tarayiciMs, tarayiciTransferBytes, istekKimligi: cevap.headers.get('X-Request-Id') };
}

export function hataMetni(e: unknown): string {
    if (e instanceof BffHatasi) return `HTTP ${e.durum}: ${e.message}`;
    return e instanceof Error ? e.message : String(e);
}