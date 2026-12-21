import { useEffect, useState } from 'react';

type Job = {
    id: string; state: string; mode: string; message?: string; runs?: {
        id: string; state: string; total?: number; successful?: number; p95Ms?: number | null; rps?: number | null;
    }[];
};
type Status = { token: string; official: boolean; labels: string[]; job: Job | null };


function K6MetricCharts({ job }: { job: Job }) {
    const runs = (job.runs ?? []).filter(r =>
        r.state === 'pilot verified; non-official' || r.state === 'verified'
    );

    if (!runs.length) return null;

    const metrics = [
        { key: 'p95Ms' as const, title: 'k6 p95 Yanıt Süresi (ms)', color: '#338ced' },
        { key: 'rps' as const, title: 'k6 Saniyede Başarılı İstek Sayısı', color: '#00a888' }
    ];

    return <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 12,
        marginTop: 16
    }}>
        {metrics.map(metric => {
            const rows = runs.filter(r =>
                typeof r[metric.key] === 'number' &&
                Number.isFinite(r[metric.key]) &&
                Number(r[metric.key]) >= 0
            );

            if (!rows.length) return null;

            const max = Math.max(1, ...rows.map(r => Number(r[metric.key])));

            return <div key={metric.key} style={{
                border: '1px solid #525654',
                borderRadius: 10,
                padding: 12
            }}>
                <h3>{metric.title}</h3>
                <div role="img" aria-label={metric.title}>
                    {rows.map(r => {
                        const value = Number(r[metric.key]);
                        return <div key={r.id} style={{ marginBottom: 10 }}>
                            <div>Koşu {r.id.slice(0, 8)}: {value.toFixed(2)}</div>
                            <div style={{
                                width: `${100 * value / max}%`,
                                height: 16,
                                backgroundColor: metric.color,
                                borderRadius: 4
                            }} />
                        </div>;
                    })}
                </div>
            </div>;
        })}
    </div>;
}
export default function K6RunnerPanel({ demoActive, onActive }: {
    demoActive: boolean; onActive: (active: boolean) => void;
}) {
    const [status, setStatus] = useState<Status | null>(null);
    const [protocol, setProtocol] = useState('rest');
    const [concurrency, setConcurrency] = useState(1);
    const [durationSeconds, setDurationSeconds] = useState(30);
    const [tier, setTier] = useState('core');
    const [label, setLabel] = useState('S1');
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    useEffect(() => {
        // Normal deployed UI remains demo-only; do not poll an absent API.
        if (window.location.origin !== 'http://127.0.0.1:5180') return;
        let mounted = true;
        const refresh = async () => {
            try {
                const r = await fetch('/api/qa-runner/status', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
                if (!r.ok || !r.headers.get('content-type')?.includes('application/json')) throw Error();
                const value: Status = await r.json();
                if (mounted) { setStatus(value); onActive(value.job?.state === 'running'); }
            } catch {
                if (mounted) { setStatus(null); }
            }
        };
        void refresh();
        const timer = window.setInterval(refresh, 2000);
        return () => { mounted = false; window.clearInterval(timer); };
    }, [onActive]);

    const start = async (body: object, confirmText: string) => {
        if (!status || demoActive || sending || status.job?.state === 'running' || !window.confirm(confirmText)) return;
        setSending(true); setError('');
        try {
            const r = await fetch('/api/qa-runner/start', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'X-QA-Token': status.token },
                body: JSON.stringify(body),
            });
            const reply = await r.json();
            if (!r.ok) throw Error(reply.error || 'Koşu başlatılamadı.');
            setStatus({ ...status, job: reply.job }); onActive(true);
        } catch (e) { setError(e instanceof Error ? e.message : 'Koşu başlatılamadı.'); }
        finally { setSending(false); }
    };

    const busy = sending || demoActive || !status || status.job?.state === 'running';
    return <section aria-labelledby="k6-runner-heading" style={{ minWidth: 0, maxWidth: '100%', marginTop: 20, padding: 16, border: '1px solid #525654', borderRadius: 12 }}>
        <h2 id="k6-runner-heading">Gerçek k6 deneyleri</h2>
        <p>Tarayıcı demosundan ayrıdır. Pilot sonuçları resmî karşılaştırma değildir.</p>
        {!status && <p role="status">Yerel k6 koşucusu bağlı değil (127.0.0.1:5180).</p>}
        <fieldset disabled={busy} style={{ minWidth: 0 }}>
            <legend>Güvenli S1 pilotu</legend>
            <label> Protokol <select value={protocol} onChange={e => setProtocol(e.target.value)}>
                <option value="rest">REST</option><option value="graphql">GraphQL</option><option value="grpc">gRPC</option>
            </select></label>{' '}
            <label> Eşzamanlılık <select value={concurrency} onChange={e => setConcurrency(Number(e.target.value))}>
                {[1, 5, 10].map(n => <option key={n} value={n}>{n}</option>)}
            </select></label>{' '}
            <label> Test süresi (sn) <select aria-label="Test süresi (sn)" value={durationSeconds} onChange={e => setDurationSeconds(Number(e.target.value))}>
                {[30, 45, 60].map(n => <option key={n} value={n}>{n}</option>)}
            </select></label>{' '}
            <button onClick={() => void start({ mode: 'pilot', protocol, concurrency, durationSeconds }, `${durationSeconds} saniyelik güvenli S1 pilotu başlatılsın mı?`)}>k6 pilotunu başlat</button>
        </fieldset>
        {status?.official && <fieldset disabled={busy} style={{ minWidth: 0 }}>
            <legend>Onaylı resmî kampanya</legend>
            <label> Kapsam <select value={tier} onChange={e => setTier(e.target.value)}>
                <option value="core">Zorunlu</option><option value="recommended">Önerilen</option><option value="full">Tam</option>
            </select></label>{' '}
            <label> Senaryo etiketi <select value={label} onChange={e => setLabel(e.target.value)}>
                {status.labels.map(l => <option key={l} value={l}>{l}</option>)}
            </select></label>{' '}
            <button onClick={() => void start({ mode: 'prepare', tier }, 'Onay kaydıyla smoke ve hazırlık koşuları başlatılsın mı?')}>Resmî hazırlık</button>{' '}
            <button onClick={() => void start({ mode: 'official', tier, label }, label + ' resmî deneyleri başlatılsın mı?')}>Onaylı etiketi çalıştır</button>
        </fieldset>}
        <p role="status">{status?.job ? `${status.job.state === 'running' ? 'Çalışıyor' : status.job.state === 'completed' ? 'Tamamlandı' : 'Başarısız / incele'} — ${status.job.message || status.job.mode}` : 'Beklemede'}</p>
        {error && <p role="alert">{error}</p>}
        {status?.job && <K6MetricCharts job={status.job} />}
        {!!status?.job?.runs?.length && <div role="region" aria-label="k6 koşu sonuçları" tabIndex={0} style={{ overflowX: 'auto', maxWidth: '100%' }}><table><thead><tr><th>Koşu ID</th><th>Durum</th><th>Başarılı/toplam</th><th>p95 (ms)</th><th>Başarılı istek/sn</th></tr></thead>
            <tbody>{status.job.runs.map(r => <tr key={r.id}><td>{r.id}</td><td>{r.state}</td><td>{r.successful ?? '—'}/{r.total ?? '—'}</td><td>{r.p95Ms?.toFixed(2) ?? '—'}</td><td>{r.rps?.toFixed(2) ?? '—'}</td></tr>)}</tbody></table></div>}
        <p>Kanıtlar tests/k6/results altında saklanır. Haricî senaryolar ayrı kanıt ister.</p>
    </section>;
}
