import { parseMix } from './workload.mjs';

export function config(env) {
  const scenario = env.WORKLOAD || 'S1';
  const protocol = env.PROTOCOL || 'rest';
  const profile = env.PROFILE || 'shakedown';
  if (!['S1', 'S2', 'S2b', 'S3', 'S5'].includes(scenario)) throw new Error('WORKLOAD: S1/S2/S2b/S3/S5');
  if (!['rest', 'graphql', 'grpc'].includes(protocol)) throw new Error('PROTOCOL: rest/graphql/grpc');
  if (scenario === 'S2b' && protocol !== 'graphql') throw new Error('S2b yalnız GraphQL');
  if (!['shakedown', 's1-200', 'low', 'high', 'spike', 'capacity'].includes(profile)) throw new Error('Bilinmeyen PROFILE');
  const positive = (v, label) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new Error(`${label} pozitif tam sayı olmalı`); return n; };
  const warmup = positive(env.WARMUP_SECONDS, 'WARMUP_SECONDS');
  const official = profile !== 'shakedown';
  if (official && (!env.RUN_ID || !env.GIT_SHA || !env.DATASET_CHECKSUM || env.READY_FOR_MEASUREMENT !== 'yes')) {
    throw new Error('Ölçüm için RUN_ID/GIT_SHA/DATASET_CHECKSUM ve READY_FOR_MEASUREMENT=yes gerekli');
  }
  if (official && env.EVIDENCE !== 'backend') throw new Error('Resmi ölçüm sadece evidence=backend olabilir');
  if (official && !/^[0-9a-f]{7,40}$/i.test(env.GIT_SHA)) throw new Error('GIT_SHA git SHA biçiminde olmalı');
  if (official && !/^[0-9a-f]{64}$/i.test(env.DATASET_CHECKSUM)) throw new Error('DATASET_CHECKSUM 64 karakterlik SHA-256 olmalı');
  let vus, seconds, stages;
  if (profile === 's1-200') {
    if (scenario !== 'S1') throw new Error('s1-200 yalnız S1');
    vus = 200; seconds = 120;
  } else if (profile === 'capacity') {
    vus = positive(env.VUS, 'VUS');
    if (vus > 200) throw new Error('capacity profili 200 VU ile sınırlıdır; daha yüksek kapasite için güvenlik ve ekip onayı gerekir');
    seconds = positive(env.DURATION_SECONDS, 'DURATION_SECONDS');
  } else {
    vus = profile === 'low' ? 50 : profile === 'high' ? 500 : positive(env.VUS || 1, 'VUS');
    seconds = positive(env.DURATION_SECONDS, 'DURATION_SECONDS');
    if (profile === 'spike') {
      if (!env.SPIKE_STAGES) throw new Error('SPIKE_STAGES JSON açıkça belirlenmeli');
      stages = JSON.parse(env.SPIKE_STAGES);
      if (!Array.isArray(stages) || !stages.length || stages.some(s => !Number.isInteger(s.seconds) || s.seconds <= 0 || !Number.isInteger(s.target) || s.target < 0)) throw new Error('Spike: [{seconds:pozitif,target:>=0}]');
      if (stages.reduce((a, s) => a + s.seconds, 0) !== seconds) throw new Error('DURATION_SECONDS stage toplamı olmalı');
    }
  }
  const pause = Number(env.THINK_TIME_SECONDS || 0);
  if (!Number.isFinite(pause) || pause < 0) throw new Error('THINK_TIME_SECONDS >=0');
  const mix = scenario === 'S5' ? parseMix(env.S5_MIX || 'S1:80,S2:20') : null;
  if (scenario !== 'S5' && env.S5_MIX) throw new Error('S5_MIX yalnız WORKLOAD=S5 ile kullanılabilir');
  return { scenario, protocol, profile, warmup, vus, seconds, stages, pause, mix, official,
    baseUrl: (env.BASE_URL || 'http://127.0.0.1:8080').replace(/\/$/, ''),
    grpcUrl: env.GRPC_URL || '127.0.0.1:9091', timeout: env.REQUEST_TIMEOUT || '10s' };
}
