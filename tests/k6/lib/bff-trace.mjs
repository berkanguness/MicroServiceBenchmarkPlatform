import { validHop } from '../verify-deployment.mjs';

export function bffTraceObservation(id, protocol, body, headers) {
    const valid = Boolean(
        typeof id === 'string' &&
        /^[A-Za-z0-9._-]{1,64}$/.test(id) &&
        ['rest', 'graphql', 'grpc'].includes(protocol) &&
        body?.protocol === protocol &&
        headers &&
        typeof headers.get === 'function' &&
        validHop(headers, id, protocol, body.hopLatencyMs)
    );

    return { valid };
}
