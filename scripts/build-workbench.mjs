import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
await mkdir(path.join(root,'dist'),{recursive:true});
const output=await mkdtemp(path.join(root,'dist','workbench-'));
await cp(path.join(root,'workbench'),output,{recursive:true});
await cp(path.join(root,'site','runtime'),path.join(output,'runtime'),{recursive:true});
await cp(path.join(root,'site','gate.js'),path.join(output,'gate.js'));
await mkdir(path.join(output,'core'));
for(const file of ['live-policy.js','peer-fetch.js']) await cp(path.join(root,'site','core',file),path.join(output,'core',file));
// Bundle reviewed synthetic reports only. Derive the comparison labels from the failed pairs.
const capture = JSON.parse(await readFile(path.join(root,'evidence','workbench-validation-2026-12-24T07-42-07-759Z.json'),'utf8'));
const repaired = capture.outcomes.find(run => run.id === 'repaired').report;
const reuse = JSON.parse(await readFile(path.join(root,'evidence','caller-reuse-2026-12-24T07-59-18-835Z.json'),'utf8'));
const records = [
  ['mixed-finish','The Olan','Railing finish',repaired,'estimate_kes',n=>'KES '+n.toLocaleString('en')],
  ['mixedRisk','LotGate Oracle','Sampling risk limit',reuse.results.find(r=>r.name==='mixedRisk').revised,'n',n=>n+' samples'],
  ['mixedLoad','ModelSpec Atlas','Concurrent requests',reuse.results.find(r=>r.name==='mixedLoad').revised,'totalRequiredGb',n=>n+' GB']
];
let html = await readFile(path.join(output,'index.html'),'utf8');
const buttons=[];
for (const [id,site,task,report,metric,format] of records) {
  const failures=report.previousFailure.result.pairs.filter(pair=>!pair.match);
  const pair=failures[0];
  if(failures.length!==1 || !pair.actual.ok || !report.result.verified ||
    report.result.pairs.length!==4 || !report.result.pairs.every(p=>p.match) ||
    ![pair.actual,pair.expected].every(item=>Number.isFinite(item.value[metric])))
    throw Error('Unexpected evidence for '+id);
  await writeFile(path.join(output,'recorded-'+id+'.json'), JSON.stringify(report));
  buttons.push(`<button class="example-result" data-record="${id}">
    <span><strong>${task}</strong><small>${site}</small></span>
    <span class="pair-values"><span><small>Full input</small>${format(pair.expected.value[metric])}</span>
    <span><small>Field omitted</small>${format(pair.actual.value[metric])}</span></span>
    <span class="play-label">Replay <span aria-hidden="true">&rarr;</span></span></button>`);
}
await writeFile(path.join(output,'index.html'),html.replace('<!-- reviewed-runs -->',buttons.join('\n')));
console.log(output);
