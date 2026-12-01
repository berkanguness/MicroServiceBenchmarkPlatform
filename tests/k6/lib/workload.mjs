export function operationScenario(scenario, iteration) {
  if (scenario !== 'S3') return scenario;
  if (!Number.isInteger(iteration) || iteration < 0) throw new Error('S3 requires a non-negative scenario iteration');
  return iteration % 2 === 0 ? 'S1' : 'S2';
}
