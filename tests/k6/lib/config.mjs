import { parseMix } from './workload.mjs';
import { getS8Phase } from './s8-recovery.mjs';

export function config(env) {
  const scenario = env.WORKLOAD || 'S1';
  const protocol = env.PROTOCOL || 'rest';
  const profile = env.PROFILE || 'shakedown';
  if (!['S1', 'S2', 'S2b', 'S3', 'S5', 'S8', 'S9', 'S10'].includes(scenario)) throw new Error('WORKLOAD: S1/S2/S2b/S3/S5/S8/S9/S10');
  if (!['rest', 'graphql', 'grpc'].includes(protocol)) throw new Error('PROTOCOL: rest/graphql/grpc');
  if (scenario === 'S2b' && protocol !== 'graphql') throw new Error('S2b yalnız GraphQL');
  if (!['shakedown', 's1-200', 'low', 'high', 'spike', 'capacity', 's8', 'arrival-rate', 'connection'].includes(profile)) throw new Error('Bilinmeyen PROFILE');
  if ((scenario === 'S9') !== (profile === 'arrival-rate')) throw new Error('S9 yalnız arrival-rate profiliyle, arrival-rate profili yalnız S9 ile kullanılabilir');
  if ((scenario === 'S10') !== (profile === 'connection')) throw new Error('S10 yalnız connection profiliyle, connection profili yalnız S10 ile kullanılabilir');
  if ((scenario === 'S8') !== (profile === 's8')) throw new Error('S8 requires the s8 profile');
  const positive = (v, label) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new Error(`${label} pozitif tam sayı olmalı`); return n; };
  const warmup = positive(env.WARMUP_SECONDS, 'WARMUP_SECONDS');
  const pilot = env.QA_PILOT === 'yes';
  if (pilot && (!['arrival-rate','connection'].includes(profile) || env.READY_FOR_MEASUREMENT === 'yes')) throw new Error('Invalid pilot profile');
  const official = !pilot && profile !== 'shakedown';
  if (official && (!env.RUN_ID || !env.GIT_SHA || !env.DATASET_CHECKSUM || env.READY_FOR_MEASUREMENT !== 'yes')) {
    throw new Error('Ölçüm için RUN_ID/GIT_SHA/DATASET_CHECKSUM ve READY_FOR_MEASUREMENT=yes gerekli');
  }
  if (official && env.EVIDENCE !== 'backend') throw new Error('Resmi ölçüm sadece evidence=backend olabilir');
  if (official && !/^[0-9a-f]{7,40}$/i.test(env.GIT_SHA)) throw new Error('GIT_SHA git SHA biçiminde olmalı');
  if (official && !/^[0-9a-f]{64}$/i.test(env.DATASET_CHECKSUM)) throw new Error('DATASET_CHECKSUM 64 karakterlik SHA-256 olmalı');
  let vus, seconds, stages, s8, arrivalRate, preAllocatedVUs, maxVUs, operation, connectionMode;
  if (profile === 's1-200') {
    if (scenario !== 'S1') throw new Error('s1-200 yalnız S1');
    vus = 200; seconds = 120;
  } else if (profile === 'arrival-rate') {
    arrivalRate = positive(env.ARRIVAL_RATE, 'ARRIVAL_RATE');
    preAllocatedVUs = positive(env.PREALLOCATED_VUS, 'PREALLOCATED_VUS');
    maxVUs = positive(env.MAX_VUS, 'MAX_VUS');
    operation = env.S9_OPERATION;
    if (!['S1', 'S2'].includes(operation)) throw new Error('S9_OPERATION S1 veya S2 olmalı');
    if (preAllocatedVUs > maxVUs || maxVUs > 200) throw new Error('S9 VU allocation 1..200 aralığında ve preAllocatedVUs <= maxVUs olmalı');
    if (Number(env.THINK_TIME_SECONDS || 0) !== 0) throw new Error('S9 arrival-rate profilinde think-time sıfır olmalı');
    vus = preAllocatedVUs;
    seconds = positive(env.DURATION_SECONDS, 'DURATION_SECONDS');
  } else if (profile === 'connection') {
    vus = positive(env.VUS, 'VUS');
    if (vus > 200) throw new Error('S10 connection profili en fazla 200 VU destekler');
    seconds = positive(env.DURATION_SECONDS, 'DURATION_SECONDS');
    connectionMode = env.CONNECTION_MODE;
    if (!['reuse', 'fresh'].includes(connectionMode)) throw new Error('CONNECTION_MODE reuse veya fresh olmalı');
    if (Number(env.THINK_TIME_SECONDS || 0) !== 0) throw new Error('S10 connection profilinde think-time sıfır olmalı');
  } else if (profile === 's8') {
    if (scenario !== 'S8') throw new Error('s8 profili yalnız WORKLOAD=S8 ile kullanılabilir');
    const baselineVus = positive(env.S8_BASELINE_VUS, 'S8_BASELINE_VUS');
    const saturationVus = positive(env.S8_SATURATION_VUS, 'S8_SATURATION_VUS');
    if (baselineVus >= saturationVus || saturationVus > 200) throw new Error('S8 saturation VU baseline değerinden büyük ve en fazla 200 olmalı');
    s8 = {
      baselineVus, saturationVus,
      baselineSeconds: positive(env.S8_BASELINE_SECONDS, 'S8_BASELINE_SECONDS'),
      rampUpSeconds: positive(env.S8_RAMP_UP_SECONDS, 'S8_RAMP_UP_SECONDS'),
      saturationSeconds: positive(env.S8_SATURATION_SECONDS, 'S8_SATURATION_SECONDS'),
      rampDownSeconds: positive(env.S8_RAMP_DOWN_SECONDS, 'S8_RAMP_DOWN_SECONDS'),
      recoverySeconds: positive(env.S8_RECOVERY_SECONDS, 'S8_RECOVERY_SECONDS'),
    };
    if (s8.recoverySeconds !== 180 || s8.recoverySeconds % 30 !== 0) throw new Error('S8 recovery observation must cover six 30-second windows (180 seconds).');
    vus = baselineVus;
    seconds = s8.baselineSeconds + s8.saturationSeconds + s8.recoverySeconds;
    stages = [
      { seconds: s8.baselineSeconds, target: baselineVus, phase: 'baseline' },
      { seconds: s8.rampUpSeconds, target: saturationVus, phase: 'ramp-up' },
      { seconds: s8.saturationSeconds, target: saturationVus, phase: 'saturation' },
      { seconds: s8.rampDownSeconds, target: baselineVus, phase: 'ramp-down' },
      { seconds: s8.recoverySeconds, target: baselineVus, phase: 'recovery' },
    ];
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
  if (profile==='shakedown' && (vus>10 || seconds>60 || warmup>30)) throw new Error('Use an approved campaign for higher or longer loads');
  const pause = Number(env.THINK_TIME_SECONDS || 0);
  if (!Number.isFinite(pause) || pause < 0) throw new Error('THINK_TIME_SECONDS >=0');
  const mix = scenario === 'S5' ? parseMix(env.S5_MIX || 'S1:80,S2:20') : null;
  if (scenario !== 'S5' && env.S5_MIX) throw new Error('S5_MIX yalnız WORKLOAD=S5 ile kullanılabilir');
  if (scenario !== 'S9' && env.S9_OPERATION) throw new Error('S9_OPERATION yalnız WORKLOAD=S9 ile kullanılabilir');
  if (scenario !== 'S10' && env.CONNECTION_MODE) throw new Error('CONNECTION_MODE yalnız WORKLOAD=S10 ile kullanılabilir');
  if (pilot && (seconds > 15 || warmup > 5 || vus > 1 || maxVUs > 2 || arrivalRate > 5)) throw new Error('Pilot cap exceeded');
  return { pilot, scenario, protocol, profile, warmup, vus, seconds, stages, s8, pause, mix, official,
    arrivalRate, preAllocatedVUs, maxVUs, operation, connectionMode,
    baseUrl: (env.BASE_URL || 'http://127.0.0.1:8080').replace(/\/$/, ''),
    grpcUrl: env.GRPC_URL || '127.0.0.1:9091', timeout: env.REQUEST_TIMEOUT || '10s' };
}

export function k6Scenario(c) {
  if (c.profile === 'arrival-rate') {
    // The rate climbs from 1/s to the target during the first part of the warmup, then stays constant through the
    // whole measurement window. Starting at the full rate made every VU run its first, cold response inspection at
    // once; k6 stalled ~2 s and dropped 50 warmup iterations (run 68a6da71).
    const ramp = Math.min(10, c.warmup);
    return {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      stages: [
        ...(ramp > 0 ? [{ duration: `${ramp}s`, target: c.arrivalRate }] : []),
        { duration: `${c.warmup - ramp + c.seconds}s`, target: c.arrivalRate },
      ],
      preAllocatedVUs: c.preAllocatedVUs,
      maxVUs: c.maxVUs,
      gracefulStop: '15s',
    };
  }
  const stages = [{ duration: `${c.warmup}s`, target: c.vus }, ...(c.stages
    ? c.stages.map(stage => ({ duration: `${stage.seconds}s`, target: stage.target }))
    : [{ duration: `${c.seconds}s`, target: c.vus }])];
  // Stages that lower the VU target (spike) must let in-flight requests finish: with 0s, k6 cut 450 VUs mid-iteration
  // at 500->50 and 9 measured operations stayed incomplete (run 5fa46528). 30s equals the request timeout.
  return { executor: 'ramping-vus', startVUs: c.vus, stages, gracefulRampDown: c.stages ? '30s' : '0s', gracefulStop: '15s' };
}

export { getS8Phase };
