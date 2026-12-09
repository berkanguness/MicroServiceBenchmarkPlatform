const grpcStatusCodes = { INVALID_ARGUMENT: 3, NOT_FOUND: 5, PATIENT_NOT_FOUND: 5 };

const mapPatient = value => value && ({
  id: value.id,
  tcNo: value.tcNo,
  fullName: value.fullName,
  birthDate: value.birthDate,
  bloodType: value.bloodType,
});

const mapItem = value => ({
  id: value.id,
  testCode: value.testCode,
  testName: value.testName,
  resultValue: value.resultValue,
  unit: value.unit,
  isCritical: value.isCritical,
});

const mapReport = value => value && ({
  id: value.id,
  doctorName: value.doctorName,
  sampleType: value.sampleType,
  createdAt: value.createdAt,
  items: Array.isArray(value.items) ? value.items.map(mapItem) : [],
});

export function decodeGrpc(response, scenario) {
  if (!response || !Number.isInteger(response.status)) return { ok: false, reason: 'grpc_missing_status' };
  if (response.status !== 0) return { ok: false, reason: `grpc_status_${response.status}` };
  if (!response.message || typeof response.message !== 'object') return { ok: false, reason: 'grpc_missing_message' };
  if (!response.message.patient || typeof response.message.patient !== 'object') return { ok: false, reason: 'grpc_missing_patient' };
  if (scenario === 'S1') {
    return {
      ok: true,
      value: {
        patient: mapPatient(response.message.patient),
        latestReport: mapReport(response.message.latestReport) || null,
      },
    };
  }
  if (scenario === 'S2') {
    return {
      ok: true,
      value: {
        patient: mapPatient(response.message.patient),
        reports: Array.isArray(response.message.reports) ? response.message.reports.map(mapReport) : [],
      },
    };
  }
  return { ok: false, reason: 'unsupported_grpc_scenario' };
}

export function expectedGrpcError(response, code) {
  return Object.hasOwn(grpcStatusCodes, code) && Number.isInteger(response?.status)
    && response.status === grpcStatusCodes[code];
}
