// A frozen, explicitly approved integration SHA can be measured without changing main.
export function backendSource(mainSha, explicitSha, approval) {
    const selected=explicitSha||approval?.backendSha||mainSha;
    if(!/^[a-f0-9]{40}$/.test(selected))throw Error('Full backend SHA required');
    if(explicitSha&&approval&&explicitSha!==approval.backendSha)throw Error('Backend SHA differs from approval');
    return selected;
}
