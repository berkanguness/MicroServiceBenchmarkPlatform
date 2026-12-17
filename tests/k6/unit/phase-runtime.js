// Offline schema regression. No HTTP/RPC traffic or backend results.
import { Counter, Rate, Trend } from 'k6/metrics';
import { phaseThresholds, summarizeS8PhaseMetrics } from '../lib/s8-recovery.mjs';
const operations=new Counter('qa_operations'), successes=new Counter('qa_successes');
const failures=new Rate('qa_failure_rate'), errors=new Counter('qa_data_integrity_errors');
const delay=new Trend('qa_operation_ms'), bytes=new Trend('qa_http_response_body_bytes');
export const options={vus:1,iterations:1,thresholds:phaseThresholds('rest'),
  summaryTrendStats:['avg','med','p(90)','p(95)','p(99)']};
export default function(){
  for(let i=0;i<8;i++){
    const tags=i<2?{phase:i?'saturation':'baseline'}:{phase:'recovery',recovery_window:'w'+(i-1)};
    operations.add(1,tags);
    successes.add(1,tags);
    failures.add(false,tags);
    errors.add(0,tags);
    delay.add(i+1,tags);
    bytes.add(10,tags);
  }
}
export function handleSummary(data){
  const phases=summarizeS8PhaseMetrics(data.metrics,{baselineSeconds:60,saturationSeconds:60,recoverySeconds:180});
  const all=[phases.baseline,phases.saturation,...phases.recoveryWindows];
  if(all.length!==8 || !all.every((p,i)=>p.p95Ms===i+1 && p.operations===1 && p.successfulOperations===1 &&
    p.averageHttpResponseBodyBytes===10 && p.errorRate===0 && p.dataIntegrityErrors===0)) throw Error('Missing k6 tagged submetric');
  return {stdout:'PASS offline 8 phase summaries\n'};
}
