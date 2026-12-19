import { decodeGrpc, grpcStatus } from './grpc-contract.mjs';
import { validate } from './contract.mjs';

export function createGrpcInspector() {
  let previous = null;
  return (response, workload) => {
    const status = grpcStatus(response);
    const serialized = status === 0 && response.message
      && typeof response.message === 'object'
      ? JSON.stringify(response.message) : null;

    if (serialized !== null && previous
        && previous.workload === workload
        && previous.serialized === serialized) {
      return previous.inspection;
    }

    const decoded = decodeGrpc(response, workload);
    const contentValid = decoded.ok && validate(decoded.value, workload);
    const inspection = {
      result: { ok: decoded.ok, reason: decoded.reason },
      contentValid,
    };

    previous = contentValid && serialized !== null
      ? { workload, serialized, inspection } : null;
    return inspection;
  };
}