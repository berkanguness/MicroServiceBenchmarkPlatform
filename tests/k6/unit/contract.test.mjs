import test from 'node:test';
import assert from 'node:assert/strict';
import { decode, validate, expectedError, canonical, utf8Bytes, validateContentType, patientId } from '../lib/contract.mjs';
import { decodeGrpc, expectedGrpcError } from '../lib/grpc-contract.mjs';
import { config, k6Scenario } from '../lib/config.mjs';
import { operationScenario, parseMix } from '../lib/workload.mjs';
import { fixture } from './fixture.mjs';
import { validateProbe } from '../preflight.mjs';

test('valid S1/S2, empty patient and separate S2b are accepted', () => {
  assert.ok(validate(fixture('S1'), 'S1'));
  assert.ok(validate(fixture('S2'), 'S2'));
  assert.ok(validate(fixture('S1', '2'), 'S1', '2'));
  assert.ok(validate(fixture('S2', '2'), 'S2', '2'));
  assert.ok(validate(fixture('S2', '1', true), 'S2b'));
});
test('partial, duplicate, unsorted and wrong-patient responses are rejected', () => {
  let data = fixture('S2'); data.reports[0].items.pop(); assert.equal(validate(data, 'S2'), false);
  data = fixture('S2'); data.reports[1].items[0].id = data.reports[0].items[0].id; assert.equal(validate(data, 'S2'), false);
  data = fixture('S2'); data.reports.reverse(); assert.equal(validate(data, 'S2'), false);
  data = fixture('S1'); data.patient.id = 5; assert.equal(validate(data, 'S1'), false);
});
test('HTTP 200 with GraphQL errors, null root or malformed JSON is failure', () => {
  for (const body of ['{"errors":[{"message":"oops"}]}', '{"data":{"patientSummary":null}}', '<html>']) {
    assert.equal(decode('graphql', 200, body, 'S1').ok, false);
  }
  assert.equal(decode('rest', 503, '{}', 'S1').ok, false);
});
test('timeout, connection, redirects and non-200 2xx/3xx responses are anomalous', () => {
  for (const status of [0, 201, 204, 206, 301, 302, 307]) {
    assert.equal(decode('rest', status, '{}', 'S1').ok, false);
  }
  assert.equal(decode('rest', 0, '', 'S1').reason, 'timeout_or_connection_failure');
  assert.equal(validateContentType({ 'Content-Type': 'text/html' }, 'rest'), false);
  assert.equal(validateContentType({ 'content-type': 'application/json; charset=utf-8' }, 'rest'), true);
  assert.equal(validateContentType({ 'Content-Type': 'application/graphql-response+json' }, 'graphql'), true);
  assert.equal(validateContentType({ 'Content-Type': 'text/plain; application/json' }, 'rest'), false);
  assert.equal(validateContentType({ 'Content-Type': 'application/jsonp' }, 'rest'), false);
  assert.equal(validateContentType({ 'Content-Type': 'application/graphql-response+json' }, 'rest'), false);
});
test('preflight rejects malformed REST JSON, GraphQL errors, null roots and invalid contract shapes', () => {
  const restValid = JSON.stringify(fixture('S1'));
  assert.equal(validateProbe('rest', 200, 'application/json', restValid).ok, true);
  assert.equal(validateProbe('graphql', 200, 'application/graphql-response+json',
    JSON.stringify({ data: { patientSummary: fixture('S1') } })).ok, true);
  assert.equal(validateProbe('rest', 200, 'application/json', '<html>').ok, false);
  assert.equal(validateProbe('rest', 200, 'text/html', restValid).ok, false);
  assert.equal(validateProbe('graphql', 200, 'application/json', JSON.stringify({
    data: { patientSummary: fixture('S1') }, errors: [{ message: 'injected' }]
  })).ok, false);
  assert.equal(validateProbe('graphql', 200, 'application/json', JSON.stringify({
    data: { patientSummary: null }
  })).ok, false);
  assert.equal(validateProbe('graphql', 200, 'application/json', JSON.stringify({
    data: { patientSummary: { patient: { id: 3 } } }
  })).ok, false);
});
test('expected negative tests require correct status, root and error code', () => {
  assert.ok(expectedError('rest', 404, '{"status":404,"code":"PATIENT_NOT_FOUND"}', 'S1', 'PATIENT_NOT_FOUND', 404));
  const body = JSON.stringify({ data: { patientSummary: null }, errors: [{ extensions: { code: 'INVALID_ARGUMENT' } }] });
  assert.ok(expectedError('graphql', 200, body, 'S1', 'INVALID_ARGUMENT', 400));
  assert.equal(expectedError('graphql', 503, body, 'S1', 'INVALID_ARGUMENT', 400), false);
});
test('canonical normalization changes IDs but does not hide changed numeric results', () => {
  assert.deepEqual(canonical({ id: 3, resultValue: 0.5 }), canonical({ resultValue: 0.5, id: '3' }));
  assert.notDeepEqual(canonical({ id: 3, resultValue: 0.5 }), canonical({ id: '3', resultValue: 1 }));
});
test('gRPC responses normalize to the shared REST/GraphQL contract', () => {
  const s1 = fixture('S1');
  assert.ok(decodeGrpc({ status: { toJSON: () => 0 }, message: s1 }, 'S1').ok);
  assert.ok(expectedGrpcError({ status: { toJSON: () => 5 } }, 'PATIENT_NOT_FOUND'));
  const decodedS1 = decodeGrpc({ status: 0, message: s1 }, 'S1');
  assert.equal(decodedS1.ok, true);
  assert.ok(validate(decodedS1.value, 'S1'));
  const empty = fixture('S1', '2');
  const emptyGrpc = decodeGrpc({ status: 0, message: { patient: empty.patient } }, 'S1');
  assert.equal(emptyGrpc.value.latestReport, null);
  assert.ok(validate(emptyGrpc.value, 'S1', '2'));
  const history = fixture('S2');
  const decodedS2 = decodeGrpc({ status: 0, message: history }, 'S2');
  assert.ok(validate(decodedS2.value, 'S2'));
  assert.equal(expectedGrpcError({ status: 5 }, 'NOT_FOUND'), true);
  assert.equal(expectedGrpcError({ status: 3 }, 'INVALID_ARGUMENT'), true);
  assert.equal(decodeGrpc({ status: 14 }, 'S2').reason, 'grpc_status_14');
  assert.equal(decodeGrpc({ status: 0, message: {} }, 'S1').ok, false);
  assert.equal(decodeGrpc({ status: 0, message: history }, 'S2b').ok, false);
});
test('UTF-8 counts Turkish and supplementary characters as bytes', () => {
  for (const text of ['Ölçüm', 'ABC', '🧪']) assert.equal(utf8Bytes(text), Buffer.byteLength(text));
});
test('gRPC smoke application error names match server statuses and fail closed', () => {
  assert.equal(expectedGrpcError({ status: 5 }, 'PATIENT_NOT_FOUND'), true);
  assert.equal(expectedGrpcError({ status: 3 }, 'INVALID_ARGUMENT'), true);
  for (const response of [undefined, {}, { status: 0 }, { status: 14 }, { status: '5' }]) {
    assert.equal(expectedGrpcError(response, 'PATIENT_NOT_FOUND'), false);
  }
  for (const code of ['UNKNOWN', 'toString', '__proto__']) {
    assert.equal(expectedGrpcError({}, code), false);
    assert.equal(expectedGrpcError({ status: 5 }, code), false);
  }
});
test('measurement cannot silently invent metadata or warmup; S2b is GraphQL-only', () => {
  assert.throws(() => config({}));
  assert.throws(() => config({ PROFILE: 's1-200', WARMUP_SECONDS: '10' }));
  assert.equal(config({ PROTOCOL: 'grpc', WARMUP_SECONDS: '10', DURATION_SECONDS: '1' }).grpcUrl, '127.0.0.1:9091');
  assert.throws(() => config({ WORKLOAD: 'S2b', PROTOCOL: 'rest', WARMUP_SECONDS: '10' }));
  assert.throws(() => config({ WORKLOAD: 'S2b', PROTOCOL: 'grpc', WARMUP_SECONDS: '10' }));
});
test('direct k6 permits safe shakedown without evidence but rejects official evidence omission', () => {
  assert.doesNotThrow(() => config({ PROFILE: 'shakedown', WARMUP_SECONDS: '5', DURATION_SECONDS: '10' }));
  assert.throws(() => config({
    PROFILE: 'low', WARMUP_SECONDS: '5', DURATION_SECONDS: '10',
    RUN_ID: 'test', GIT_SHA: 'a'.repeat(40), DATASET_CHECKSUM: 'b'.repeat(64),
    READY_FOR_MEASUREMENT: 'yes'
  }));
});
test('S1 fixes 200 VU / 120 sec; spike duration validated', () => {
  const env = { PROFILE: 's1-200', WARMUP_SECONDS: '10', RUN_ID: 'test', GIT_SHA: 'a'.repeat(40), DATASET_CHECKSUM: 'b'.repeat(64), READY_FOR_MEASUREMENT: 'yes', EVIDENCE: 'backend' };
  const c = config(env); assert.equal(c.vus, 200); assert.equal(c.seconds, 120);
  assert.throws(() => config({ ...env, PROFILE: 'spike', DURATION_SECONDS: '10', SPIKE_STAGES: '[{"seconds":5,"target":500}]' }));
});
test('S3 alternates the same S1/S2 mix deterministically across protocols', () => {
  const scenarios = Array.from({ length: 6 }, (_, iteration) => operationScenario('S3', iteration));
  assert.deepEqual(scenarios, ['S1', 'S2', 'S1', 'S2', 'S1', 'S2']);
  assert.deepEqual(scenarios.map(patientId), ['3', '1', '3', '1', '3', '1']);
  assert.equal(operationScenario('S1', 0), 'S1');
  assert.throws(() => operationScenario('S3', -1));
  assert.doesNotThrow(() => config({ WORKLOAD: 'S3', PROTOCOL: 'grpc', PROFILE: 'shakedown',
    WARMUP_SECONDS: '5', DURATION_SECONDS: '10' }));
});
test('S5 applies an exact configurable S1/S2 ratio without changing S3', () => {
  const mix = parseMix('S2:20,S1:80');
  const selected = Array.from({ length: 100 }, (_, iteration) => operationScenario('S5', iteration, mix));
  assert.equal(selected.filter(scenario => scenario === 'S1').length, 80);
  assert.equal(selected.filter(scenario => scenario === 'S2').length, 20);
  assert.deepEqual(parseMix(), [{ scenario: 'S1', percent: 80 }, { scenario: 'S2', percent: 20 }]);
  for (const invalid of ['S1:50,S2:40', 'S1:100,S1:0', 'S1:99,S2:1,S1:1', 'S1:80,S2b:20']) {
    assert.throws(() => parseMix(invalid));
  }
  assert.throws(() => config({ WORKLOAD: 'S5', PROFILE: 'shakedown', WARMUP_SECONDS: '5',
    DURATION_SECONDS: '10', S5_MIX: 'S1:80,S2:10' }));
  const s5 = config({ WORKLOAD: 'S5', PROTOCOL: 'graphql', PROFILE: 'shakedown',
    WARMUP_SECONDS: '5', DURATION_SECONDS: '10', S5_MIX: 'S2:20,S1:80' });
  assert.equal(operationScenario('S5', 0, s5.mix), 'S1');
  assert.equal(operationScenario('S5', 80, s5.mix), 'S2');
});
test('S4 capacity profile is a metadata-gated bounded VU run', () => {
  const env = { PROFILE: 'capacity', WORKLOAD: 'S1', PROTOCOL: 'rest', WARMUP_SECONDS: '30',
    DURATION_SECONDS: '120', VUS: '100', RUN_ID: 'capacity-test', GIT_SHA: 'a'.repeat(40),
    DATASET_CHECKSUM: 'b'.repeat(64), READY_FOR_MEASUREMENT: 'yes', EVIDENCE: 'backend' };
  assert.equal(config(env).vus, 100);
  assert.equal(config(env).seconds, 120);
  assert.throws(() => config({ ...env, VUS: '500' }));
  assert.throws(() => config({ ...env, VUS: '0' }));
});
test('S9 uses a fixed open-model arrival rate and requires explicit bounded VU allocation', () => {
  const env = {
    WORKLOAD: 'S9', PROTOCOL: 'rest', PROFILE: 'arrival-rate', S9_OPERATION: 'S1',
    ARRIVAL_RATE: '12', PREALLOCATED_VUS: '12', MAX_VUS: '20',
    WARMUP_SECONDS: '30', DURATION_SECONDS: '120', THINK_TIME_SECONDS: '0',
    RUN_ID: 'arrival-rate-test', GIT_SHA: 'a'.repeat(40), DATASET_CHECKSUM: 'b'.repeat(64),
    READY_FOR_MEASUREMENT: 'yes', EVIDENCE: 'backend',
  };
  const result = config(env);
  assert.equal(result.arrivalRate, 12);
  assert.equal(result.operation, 'S1');
  assert.deepEqual(k6Scenario(result), {
    executor: 'ramping-arrival-rate', startRate: 1, timeUnit: '1s',
    stages: [{ duration: '10s', target: 12 }, { duration: '140s', target: 12 }],
    preAllocatedVUs: 12, maxVUs: 20, gracefulStop: '15s',
  });
  assert.throws(() => config({ ...env, MAX_VUS: '201' }));
  assert.throws(() => config({ ...env, PREALLOCATED_VUS: '21' }));
  assert.throws(() => config({ ...env, ARRIVAL_RATE: undefined }));
  assert.throws(() => config({ ...env, THINK_TIME_SECONDS: '1' }));
  assert.throws(() => config({ ...env, S9_OPERATION: 'S2b' }));
});
test('S10 isolates connection reuse modes and caps each connection campaign at 200 VUs', () => {
  const env = {
    WORKLOAD: 'S10', PROTOCOL: 'grpc', PROFILE: 'connection', CONNECTION_MODE: 'reuse',
    VUS: '50', WARMUP_SECONDS: '30', DURATION_SECONDS: '120', THINK_TIME_SECONDS: '0',
    RUN_ID: 'connection-reuse-test', GIT_SHA: 'a'.repeat(40), DATASET_CHECKSUM: 'b'.repeat(64),
    READY_FOR_MEASUREMENT: 'yes', EVIDENCE: 'backend',
  };
  assert.equal(config(env).connectionMode, 'reuse');
  assert.equal(config({ ...env, CONNECTION_MODE: 'fresh' }).connectionMode, 'fresh');
  assert.throws(() => config({ ...env, CONNECTION_MODE: 'per-request' }));
  assert.throws(() => config({ ...env, VUS: '201' }));
});
