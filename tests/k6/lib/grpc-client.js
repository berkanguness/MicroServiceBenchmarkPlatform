import { Client } from 'k6/net/grpc';

const client = new Client();
export function loadGrpcSchema() {
  client.load([__ENV.PROTO_DIR || '../../services/CommonProto/src/main/proto'], 'lab.proto');
}

let connectedAddress;

export function connectGrpc(address, timeout) {
  if (connectedAddress === address) return;
  client.connect(address, { plaintext: true, timeout });
  connectedAddress = address;
}

export function disconnectGrpc() {
  if (connectedAddress === undefined) return;
  client.close();
  connectedAddress = undefined;
}

export function requestGrpc(scenario, id, timeout) {
  const method = scenario === 'S1' ? 'GetPatientSummary' : 'GetPatientLabHistory';
  return client.invoke(`hospital.LabService/${method}`, { patientId: String(id) }, {
    timeout,
    tags: { protocol: 'grpc', workload: scenario, name: `gRPC ${scenario}` },
  });
}
