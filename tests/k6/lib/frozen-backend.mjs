import { backendSource } from './backend-source.mjs';
export function frozenBackendArgs(record,qaSha){
    if(!record)return [];
    if(record.qaSha!==qaSha || !/^[a-f0-9]{40}$/.test(qaSha)) throw Error('Frozen environment belongs to another QA source');
    return ['--backend-sha',backendSource(null,record.backendSha,null)];
}
