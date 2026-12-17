import { execFileSync } from 'node:child_process';

export const services=['lab-result-service','patient-service','lab-postgres','lab-prometheus','lab-cadvisor','lab-grafana','lab-frontend'];
const digest=/^sha256:[a-f0-9]{64}$/;
export function inspectServices() {
  const inventory={};
  const format=['.Image','.HostConfig.Memory','.HostConfig.NanoCpus','.State.Status','.State.OOMKilled','.RestartCount']
    .map(key=>'{{'+key+'}}').join('|')+'|{{with index .State "Health"}}{{.Status}}{{else}}none{{end}}';
  for(const name of services){
    try {
      const raw=execFileSync('docker',['inspect','--type','container','--format',format,name],
        {encoding:'utf8',timeout:6000,stdio:['ignore','pipe','pipe']}).trim();
      const [image,memory,nanoCpus,status,oom,restarts,health]=raw.split('|');
      inventory[name]={image,memory:Number(memory),nanoCpus:Number(nanoCpus),status,oom:oom!=='false',restarts:Number(restarts),health};
    } catch { inventory[name]=null; }
  }
  return inventory;
}

export function inventoryIssues(inventory,approved) {
  const issues=[];
  for(const name of services){
    const item=inventory[name];
    if(!item || !digest.test(item.image) || item.status!=='running' || item.oom ||
      !Number.isSafeInteger(item.restarts) || item.restarts<0 ||
      !(name==='lab-postgres'||name==='lab-frontend'||name.endsWith('service') ? ['healthy']:['healthy','none']).includes(item.health)){
      issues.push(name+'-container');
      continue;
    }
    if(approved){
      if(approved.imageDigests?.[name]!==item.image) issues.push(name+'-image');
      const limits=approved.resourceLimits?.[name];
      if(!limits || !['memory','nanoCpus'].every(k=>Number.isSafeInteger(item[k]) && item[k]>=0 && item[k]===limits[k]))
        issues.push(name+'-limits');
    }
  }
  return issues;
}

export function telemetryIssues(metrics,now=Date.now()){
  return ['hikaricp_connections_active','hikaricp_connections_pending','jvm_memory_used_bytes','container_cpu_usage_seconds_total','container_memory_working_set_bytes','container_network_receive_bytes_total','container_network_transmit_bytes_total']
    .filter(name=>!metrics?.data?.result?.some(({metric,value})=>{
      const age=now-Number(value?.[0])*1000;
      const scoped=name.startsWith('container_') ? metric?.name==='lab-result-service' ||
        metric?.container_label_com_docker_compose_service==='lab-result-service' : metric?.job==='lab-result-service';
      return scoped && metric.__name__===name && Number.isFinite(Number(value?.[1])) && age>=-5000 && age<=60000;
    }));
}
