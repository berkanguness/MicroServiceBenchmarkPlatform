export function parseMix(value = 'S1:80,S2:20') {
  const entries = value.split(',').map(part => {
    const match = /^(S1|S2):([1-9][0-9]*)$/.exec(part.trim());
    if (!match) throw new Error('S5_MIX biçimi S1:80,S2:20 olmalı; yalnız S1 ve S2 kullanılır');
    return { scenario: match[1], percent: Number(match[2]) };
  });
  if (entries.length !== 2 || new Set(entries.map(entry => entry.scenario)).size !== 2
      || entries.reduce((total, entry) => total + entry.percent, 0) !== 100) {
    throw new Error('S5_MIX S1 ve S2 oranlarını birer kez içermeli ve toplamı 100 olmalı');
  }
  return entries.sort((a, b) => a.scenario.localeCompare(b.scenario));
}

export function operationScenario(scenario, iteration, mix) {
  if (scenario !== 'S3' && scenario !== 'S5') return scenario;
  if (!Number.isInteger(iteration) || iteration < 0) throw new Error(`${scenario} requires a non-negative scenario iteration`);
  if (scenario === 'S3') return iteration % 2 === 0 ? 'S1' : 'S2';
  if (!Array.isArray(mix) || mix.length !== 2) throw new Error('S5 requires a validated S1/S2 mix');
  // Coprime stride visits each slot exactly once, spreading S2 across short windows.
  const position = ((iteration % 100) * 21) % 100;
  return position < mix[0].percent ? mix[0].scenario : mix[1].scenario;
}
