// Client-cancellation probe (İlerleme Raporu §6). Not a benchmark row; see PROTOKOL.md.
// PHASE=baseline: S2 at 5 req/s for 10 s with a normal timeout -> median latency.
// PHASE=cancel:   S2 at 20 req/s for 30 s with TIMEOUT_MS (client gives up mid-request), then from 40 s
//                 normal S2 at 5 req/s for 20 s that must all succeed.
import http from 'k6/http';
import grpc from 'k6/net/grpc';
import { Counter, Trend } from 'k6/metrics';
const P = __ENV.PROTOCOL, PHASE = __ENV.PHASE, T = `${__ENV.TIMEOUT_MS || 10000}ms`;
const BASE = __ENV.BASE_URL || 'http://127.0.0.1:8080', GRPC = __ENV.GRPC_URL || '127.0.0.1:9091';
const client = new grpc.Client();
client.load([__ENV.PROTO_DIR], 'lab.proto');
const c = { cancelOk: new Counter('cancel_ok'), cancelTimeout: new Counter('cancel_timeout'), cancelOther: new Counter('cancel_other'),
  afterOk: new Counter('after_ok'), afterErr: new Counter('after_err'), baseOk: new Counter('baseline_ok'), baseErr: new Counter('baseline_err') };
const lat = new Trend('baseline_ms', true);
const rate = (r, start, d, exec) => ({ executor: 'constant-arrival-rate', rate: r, timeUnit: '1s', duration: d, startTime: start,
  preAllocatedVUs: 20, maxVUs: 100, exec, gracefulStop: '15s' });
export const options = PHASE === 'baseline'
  ? { scenarios: { baseline: rate(5, '0s', '10s', 'baseline') }, summaryTrendStats: ['min', 'med', 'p(95)', 'max'] }
  : { scenarios: { cancel: rate(20, '0s', '30s', 'cancel'), after: rate(5, '40s', '20s', 'after') }, summaryTrendStats: ['med', 'max'] };
const Q = 'query S2($id: ID!) { patientLabHistory(patientId: $id) { patient { id } reports { id items { id testName resultValue } } } }';
let connected = false;
function call(timeout) {
  const t0 = Date.now();
  if (P === 'grpc') {
    try {
      if (!connected) { client.connect(GRPC, { plaintext: true, timeout: '5s' }); connected = true; }
      const r = client.invoke('hospital.LabService/GetPatientLabHistory', { patientId: '1' }, { timeout });
      if (r.status === grpc.StatusOK) return { ok: true, ms: Date.now() - t0 };
      return { ok: false, timeout: r.status === grpc.StatusDeadlineExceeded, ms: Date.now() - t0 };
    } catch (e) { connected = false; return { ok: false, timeout: /deadline/i.test(String(e)), ms: Date.now() - t0 }; }
  }
  const r = P === 'rest'
    ? http.get(`${BASE}/api/v1/patients/1/lab-history`, { timeout })
    : http.post(`${BASE}/graphql`, JSON.stringify({ query: Q, operationName: 'S2', variables: { id: '1' } }), { timeout, headers: { 'Content-Type': 'application/json' } });
  if (r.error_code === 1050) return { ok: false, timeout: true, ms: Date.now() - t0 };
  let ok = r.status === 200;
  if (ok && P === 'graphql') { try { const j = JSON.parse(r.body); ok = !j.errors && !!j.data?.patientLabHistory; } catch { ok = false; } }
  return { ok, timeout: false, ms: r.timings.duration };
}
export function baseline() { const r = call('10s'); (r.ok ? c.baseOk : c.baseErr).add(1); if (r.ok) lat.add(r.ms); }
export function cancel() { const r = call(T); (r.ok ? c.cancelOk : r.timeout ? c.cancelTimeout : c.cancelOther).add(1); }
export function after() { const r = call('10s'); (r.ok ? c.afterOk : c.afterErr).add(1); }
