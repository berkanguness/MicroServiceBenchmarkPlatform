import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const pinFiles=['docker-compose.yml','docker-compose.qa-live.yml','services/LabResultService/Dockerfile',
    'services/PatientService/Dockerfile','frontend/Dockerfile','monitoring/qa-live/Dockerfile.serialization'];
export const pgTest='services/LabResultService/src/test/java/com/benchmark/lab_result_service/testsupport/AbstractPostgresIT.java';
export function pinImage(reference, pins){
    const [tag,digest,...extra]=reference.split('@');
    if(extra.length || !/^sha256:[a-f0-9]{64}$/.test(pins[tag]??'')) throw Error('Missing/invalid image pin: '+tag);
    if(digest && digest!==pins[tag]) throw Error('Conflicting pinned image: '+tag);
    return tag+'@'+pins[tag];
}
export function pinnedText(text,pins){
    return text.replace(/^(\s*(?:image:|FROM)\s+)([^\s]+)(.*)$/gm,(_,before,ref,after)=>before+pinImage(ref,pins)+after);
}
export function applyPins(root,pins,{check=false}={}){
    // Validate the complete batch before writing any source file.
    const changes=pinFiles.map(file=>{
        const before=readFileSync(join(root,file),'utf8');
        const after=pinnedText(before,pins);
        return {file,before,after};
    });
    const before=readFileSync(join(root,pgTest),'utf8');
    const match=/POSTGRES_IMAGE\s*=\s*"([^"]+)"/.exec(before);
    if(!match) throw Error('PostgreSQL test image constant unavailable');
    changes.push({file:pgTest,before,after:before.replace(match[1],pinImage(match[1],pins))
        .replace('Tag until DevOps pins a digest (contract §12 Q9).','Same pinned PostgreSQL 17.12 as Compose (contract §12 Q9).')});
    if(check && changes.some(c=>c.before!==c.after)) throw Error('Unpinned or inconsistent image references: '+changes.filter(c=>c.before!==c.after).map(c=>c.file).join(', '));
    if(!check) for(const c of changes) if(c.before!==c.after) writeFileSync(join(root,c.file),c.after);
    return changes.filter(c=>c.before!==c.after).map(c=>c.file);
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
    const root=fileURLToPath(new URL('../../../',import.meta.url));
    const record=JSON.parse(readFileSync(join(root,'tests/portable/image-pins.json'),'utf8').replace(/^\uFEFF/,''));
    const changed=applyPins(root,record.images,{check:process.argv.includes('--check')});
    console.log(JSON.stringify({imagePins:Object.keys(record.images).length,changed,checked:process.argv.includes('--check')}));
}
