// Unofficial DB-outage resilience probe (not a benchmark row). Light constant load per protocol; the
// orchestrator stops lab-postgres at ~30 s and starts it at ~50 s. Every request is written to --out json.
import http from 'k6/http';
import { Counter } from 'k6/metrics';
import grpc from 'k6/net/grpc';
const client = new grpc.Client();
client.load(['C:/Users/Merve/AppData/Local/YM491/S9-fix/services/CommonProto/src/main/proto'], 'lab.proto');
const okC = new Counter('probe_ok'), errC = new Counter('probe_err');
const sc = p => ({ executor: 'constant-arrival-rate', rate: 5, timeUnit: '1s', duration: '120s', preAllocatedVUs: 5, maxVUs: 40, exec: p, gracefulStop: '10s' });
export const options = { scenarios: { rest: sc('rest'), graphql: sc('graphql'), grpc: sc('grpcCall') }, summaryTrendStats: ['avg','p(95)','max'] };
const B = 'http://127.0.0.1:8080';
function mark(protocol, ok, detail) { (ok ? okC : errC).add(1, { protocol, detail: ok ? 'ok' : String(detail).slice(0, 60) }); }
export function rest() {
  const r = http.get(B + '/api/v1/patients/3/summary', { timeout: '5s', tags: { protocol: 'rest' } });
  let ok = r.status === 200; try { ok = ok && String(JSON.parse(r.body).patient?.id ?? JSON.parse(r.body).patient?.patientId ?? '') !== ''; } catch { ok = false; }
  mark('rest', ok, r.status || r.error_code);
}
export function graphql() {
  const q = 'query S1($id: ID!) { patientSummary(patientId: $id) { patient { id } } }';
  const r = http.post(B + '/graphql', JSON.stringify({ query: q, operationName: 'S1', variables: { id: '3' } }), { timeout: '5s', headers: { 'Content-Type': 'application/json' }, tags: { protocol: 'graphql' } });
  let ok = r.status === 200, d = r.status || r.error_code; try { const j = JSON.parse(r.body); if (j.errors?.length || !j.data?.patientSummary?.patient) { ok = false; d = 'gql:' + (j.errors?.[0]?.message || 'no data'); } } catch { ok = false; }
  mark('graphql', ok, d);
}
let connected = false;
export function grpcCall() {
  try { if (!connected) { client.connect('127.0.0.1:9091', { plaintext: true, timeout: '5s' }); connected = true; }
    const r = client.invoke('hospital.LabService/GetPatientSummary', { patientId: '3' }, { timeout: '5s', tags: { protocol: 'grpc' } });
    mark('grpc', r && r.status === grpc.StatusOK && !!r.message?.patient, r ? 'status' + r.status : 'null');
  } catch (e) { connected = false; mark('grpc', false, 'exc:' + e); }
}
