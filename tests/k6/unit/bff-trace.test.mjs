import test from 'node:test';
import assert from 'node:assert/strict';
import { bffTraceObservation } from '../lib/bff-trace.mjs';

const id = 'trace-test-123';

function headers(protocol, requestId = id, timing = '12.345') {
    return new Headers({
        'x-request-id': requestId,
        'server-timing': `hop;dur=${timing};desc="${protocol}"`
    });
}

for (const protocol of ['rest', 'graphql', 'grpc']) {
    test(`BFF trace accepts matching ${protocol} evidence`, () => {
        assert.equal(bffTraceObservation(
            id, protocol,
            { protocol, hopLatencyMs: 12.345 },
            headers(protocol)
        ).valid, true);
    });
}

test('BFF trace rejects mismatched request ID', () => {
    assert.equal(bffTraceObservation(
        id, 'rest',
        { protocol: 'rest', hopLatencyMs: 12.345 },
        headers('rest', 'wrong-id')
    ).valid, false);
});

test('BFF trace rejects mismatched protocol', () => {
    assert.equal(bffTraceObservation(
        id, 'rest',
        { protocol: 'rest', hopLatencyMs: 12.345 },
        headers('grpc')
    ).valid, false);
});

test('BFF trace rejects mismatched latency', () => {
    assert.equal(bffTraceObservation(
        id, 'rest',
        { protocol: 'rest', hopLatencyMs: 99 },
        headers('rest')
    ).valid, false);
});

test('BFF trace rejects missing or invalid evidence', () => {
    assert.equal(bffTraceObservation(
        id, 'rest', null, headers('rest')
    ).valid, false);

    assert.equal(bffTraceObservation(
        id, 'rest',
        { protocol: 'rest', hopLatencyMs: -1 },
        headers('rest')
    ).valid, false);

    assert.equal(bffTraceObservation(
        id, 'rest',
        { protocol: 'rest', hopLatencyMs: 12.345 },
        new Headers()
    ).valid, false);

    assert.equal(bffTraceObservation(
        id, 'rest',
        { protocol: 'grpc', hopLatencyMs: 12.345 },
        headers('rest')
    ).valid, false);
});
