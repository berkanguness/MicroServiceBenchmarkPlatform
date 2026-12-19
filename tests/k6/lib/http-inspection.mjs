import { decode, validate, utf8Bytes } from './contract.mjs';

export function createHttpInspector() {
  let previous = null;
  return (protocol, status, body, workload) => {
    if (status === 200 && typeof body === 'string' && previous
        && previous.protocol === protocol
        && previous.workload === workload
        && previous.body === body) return previous.inspection;

    const decoded = decode(protocol, status, body, workload);
    const contentValid = decoded.ok && validate(decoded.value, workload);
    const inspection = {
      result: { ok: decoded.ok, reason: decoded.reason },
      contentValid,
      bodyBytes: contentValid ? utf8Bytes(body) : null,
    };
    previous = contentValid && typeof body === 'string'
      ? { protocol, workload, body, inspection } : null;
    return inspection;
  };
}