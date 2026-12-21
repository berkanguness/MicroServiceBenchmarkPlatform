import { check } from 'k6';
import { Counter } from 'k6/metrics';
import { request } from './lib/client.mjs';
import { decode, validate, expectedError, canonical, validateContentType, patientId } from './lib/contract.mjs';
import { decodeGrpc, expectedGrpcError } from './lib/grpc-contract.mjs';
import { connectGrpc, loadGrpcSchema, requestGrpc } from './lib/grpc-client.js';

const completed = new Counter('qa_smoke_completed');
const base = (__ENV.BASE_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
const grpcAddress = __ENV.GRPC_URL || '127.0.0.1:9091';
const mode = __ENV.PROTOCOL || 'rest';
if (!['rest', 'graphql', 'grpc', 'both', 'all'].includes(mode)) throw new Error('PROTOCOL: rest, graphql, grpc, both veya all');
if (mode === 'grpc' || mode === 'all') loadGrpcSchema();
export const options = { vus: 1, iterations: 1, thresholds: { checks: ['rate==1'], qa_smoke_completed: ['count==1'] }, discardResponseBodies: false };

export default function () {
  completed.add(0); // An exception before the first check must fail the run.
  const protocols = mode === 'both' ? ['rest', 'graphql'] : mode === 'all' ? ['rest', 'graphql', 'grpc'] : [mode];
  if (protocols.includes('grpc')) connectGrpc(grpcAddress, __ENV.REQUEST_TIMEOUT || '10s');
  const responses = {};
  for (const protocol of protocols) {
    responses[protocol] = {};
    const cases = __ENV.PREFLIGHT_ONLY === 'yes' ? [['S1', patientId('S1')]]
      : [['S1', '3'], ['S2', '1'], ['S1', '2'], ['S2', '2']];
    for (const [scenario, id] of cases) {
      const res = protocol === 'grpc'
        ? requestGrpc(scenario, id, __ENV.REQUEST_TIMEOUT || '10s')
        : request(protocol, scenario, id, base, __ENV.REQUEST_TIMEOUT || '10s');
      const data = protocol === 'grpc'
        ? decodeGrpc(res, scenario)
        : decode(protocol, res.status, res.body, scenario);
      const contentTypeOK = protocol === 'grpc' || validateContentType(res.headers, protocol);
      const valid = data.ok && contentTypeOK && validate(data.value, scenario, id);
      check(valid, { [`${protocol} ${scenario} patient=${id} shape/count/order`]: v => v });
      if (valid) responses[protocol][`${scenario}-${id}`] = data.value;
    }
    if (__ENV.PREFLIGHT_ONLY === 'yes') continue;
    for (const scenario of ['S1', 'S2']) {
      const invalid = protocol === 'grpc'
        ? [['1001', 'PATIENT_NOT_FOUND', 5], ['0', 'INVALID_ARGUMENT', 3], ['-1', 'INVALID_ARGUMENT', 3]]
        : [['1001', 'PATIENT_NOT_FOUND', 404], ['0', 'INVALID_ARGUMENT', 400], ['-1', 'INVALID_ARGUMENT', 400], ['abc', 'INVALID_ARGUMENT', 400], ['9223372036854775808', 'INVALID_ARGUMENT', 400]];
      for (const [id, code, status] of invalid) {
        const res = protocol === 'grpc'
          ? requestGrpc(scenario, id, __ENV.REQUEST_TIMEOUT || '10s')
          : request(protocol, scenario, id, base, __ENV.REQUEST_TIMEOUT || '10s');
        check(res, { [`${protocol} ${scenario} invalid=${id}`]: r => protocol === 'grpc'
          ? expectedGrpcError(r, code)
          : expectedError(protocol, r.status, r.body, scenario, code, status) });
      }
    }
    if (protocol === 'graphql') {
      const res = request(protocol, 'S2b', '1', base);
      const data = decode(protocol, res.status, res.body, 'S2b');
      const valid = data.ok && validateContentType(res.headers, 'graphql') && validate(data.value, 'S2b');
      check(valid, { 'GraphQL S2b 1000 selected items': v => v });
      const full = responses.graphql['S2-1'];
      const projection = full?.reports.map(r => ({ items: r.items.map(i => ({ testName: i.testName, resultValue: i.resultValue })) }));
      check(valid && !!full && JSON.stringify(canonical(data.value)) === JSON.stringify(canonical({ reports: projection })), {
        'GraphQL S2b equals S2 projection': v => v,
      });
    }
  }
  if (mode === 'both' || mode === 'all') {
    for (const key of ['S1-3', 'S2-1', 'S1-2', 'S2-2']) {
      const values = mode === 'all' ? [responses.rest[key], responses.graphql[key], responses.grpc[key]]
        : [responses.rest[key], responses.graphql[key]];
      const same = values.every(Boolean) && values.slice(1).every(v =>
        JSON.stringify(canonical(values[0])) === JSON.stringify(canonical(v)));
      check(same, { [`${mode === 'all' ? 'REST/GraphQL/gRPC' : 'REST/GraphQL'} equivalent ${key}`]: v => v });
    }
  }
  completed.add(1);
}

export function handleSummary(data) {
  return { [__ENV.SUMMARY_PATH || 'smoke-summary.json']: JSON.stringify({ kind: 'protocol-smoke', evidence: __ENV.EVIDENCE || 'backend', baseUrl: base, grpcUrl: grpcAddress, protocol: mode, data }, null, 2),
    stdout: `Smoke tamamlandı. checks=${JSON.stringify(data.metrics.checks?.values)}. Bu test performans sonucu değildir.\n` };
}
