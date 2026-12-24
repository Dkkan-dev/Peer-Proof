import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {ChromeSession} from '../../upstream-reference/conformance/chrome_session.mjs';
import {GuardProxy} from '../../upstream-reference/conformance/guard_proxy.mjs';

const roots = {
  atlas:'https://modelspec-atlas.vercel.app/',
  lot:'https://lotgate-oracle.pages.dev/',
  queue:'https://promise-math.pages.dev/',
  offgrid:'https://offgrid.mddatatools.com/',
  keycheck:'https://aidless.github.io/open-agentic-web-keycheck/',
  flight:'https://xianshishiyitouzhu-blip.github.io/flight-rights-desk/',
  mendwell:'https://mendwell-agentic.vercel.app/',
  conveyor:'https://conveyor-courier.pages.dev/'
};
import { cases, extensions } from '../workbench/extended-cases.js';
import { compare } from '../workbench/check-rule.mjs';
const monitor=process.argv.includes('--monitor');
const production=process.argv.includes('--production');
const host=production?'https://peerproof-dkkan.pages.dev':'http://127.0.0.1:8200';
const reuse=process.argv.includes('--reuse');
const catalog=process.argv.includes('--catalog');
const names=process.argv.slice(2).filter(a=>!a.startsWith('--'));
if (!names.length || names.some(n=>!Object.hasOwn(catalog?roots:cases,n))) throw Error('Choose a known site with --catalog or a named experiment.');
if (reuse && (catalog || names.some(n=>!Object.hasOwn(extensions,n)))) throw Error('Reuse requires mixedLoad or mixedRisk.');
const reference=monitor ? JSON.parse(await readFile(new URL('../evidence/caller-reuse-2026-12-24T07-59-18-835Z.json',import.meta.url))) : null;
if(monitor && (reuse || catalog || names.some(n=>!reference.results.some(r=>r.name===n)))) throw Error('Monitoring requires mixedRisk or mixedLoad.');
const proxy=new GuardProxy({localOrigins:production?[]:[host]});
const port=await proxy.start();
if(production) proxy.allow(new URL(host).hostname,443);
for(const name of names) proxy.allow(new URL(roots[catalog?name:cases[name].site]).hostname,443);
const chrome=new ChromeSession(ChromeSession.locate(),{proxyPort:port});
const results=[];
try {
  await chrome.start();
  const browser=chrome.pipe;
  const {targetId}=await browser.send('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await browser.send('Target.attachToTarget',{targetId,flatten:true});
  const send=(method,params)=>browser.send(method,params,sessionId);
  async function evaluate(expression){
    const res=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description??res.exceptionDetails.text);
    return res.result.value;
  }
  await send('Page.enable',{});
  await send('Page.navigate',{url:host});
  for(let i=0;i<60;i++){
    if(await evaluate('!!document.getElementById("discover")?.onclick'))break;
    await new Promise(resolve=>setTimeout(resolve,150));
  }
  assert.equal(await evaluate('location.origin'),host);
  async function run(name){
    const approved=reference?.results.find(r=>r.name===name)?.revised;
    const task=catalog?null:approved?{site:cases[name].site, action:approved.action,training:approved.training,holdouts:approved.holdouts,manifestHash:approved.manifestHash}:cases[name];
    const root=roots[catalog?name:task.site];
    if(reuse){
      const entry=await evaluate('('+exerciseCaller.toString()+')('+JSON.stringify(name)+','+JSON.stringify(root)+')');
      console.log(name,entry.initial.result.calls,entry.revised.result.calls,entry.revised.result.candidate,entry.deliveries.map(d=>d.match));
      return {name,root,...entry};
    }
    const res=await evaluate(`(async()=>{
      const {openReadOnlyPeer,compileLivePolicy}=await import('/core/live-policy.js');
      const task=${JSON.stringify(task)};
      let peer;
      try {
        peer=await openReadOnlyPeer(${JSON.stringify(root)});
        const metadata={manifestHash:peer.manifestHash,excluded:peer.excluded};
        if(!task)return {...metadata,actions:peer.actions.map(({name,inputSchema,description})=>({name,inputSchema,description}))};
        if(task.manifestHash && task.manifestHash!==peer.manifestHash)throw Error('Manifest changed. No action executed.');
        const action=peer.actions.find(a=>a.name===task.action);
        if(!action)throw Error('Action unavailable');
        const {training,holdouts}=task;
        const result=await compileLivePolicy(action,training,holdouts,args=>peer.call(action,args));
        return {...metadata,action,training,holdouts,result};
      } catch(error){ return {error:error.message}; }
      finally{ peer?.close(); }
    })()`);
    const entry={name,root,...res};
    if(approved && !entry.error){
      try {
        const {target,action,manifestHash,result}=approved;
        entry.matches=compare({target,action,manifestHash,fields:result.candidate},{...res,target:root,action:res.action.name});
        entry.status='unchanged';
      } catch(error) {entry.error=error.message;}
    }
    console.log(name, entry.error??(catalog?res.actions.map(a=>a.name+'('+Object.keys(a.inputSchema.properties).map(k=>(a.inputSchema.required?.includes(k)?'':'?')+k).join(',')+')').join(' '):JSON.stringify({verified:res.result.verified,fields:res.result.candidate,calls:res.result.calls,matches:res.result.pairs?.map(p=>p.match),reason:res.result.reason})),res.excluded?.length);
    return entry;
  }
  if (reuse) {
    for(const name of names) results.push(await run(name));
  } else {
    for(let i=0;i<names.length;i+=2)results.push(...await Promise.all(names.slice(i,i+2).map(run)));
  }
  const recordedAt=new Date().toISOString();
  const file=(catalog?'../dist/catalog-':reuse?'../evidence/caller-reuse-':monitor?'../evidence/monitor-':'../evidence/extended-')+recordedAt.replace(/[:.]/g,'-')+'.json';
  await writeFile(new URL(file,import.meta.url),JSON.stringify({recordedAt,host,catalog,monitor,results},null,2)+'\n');
  console.log(file);
  if(results.some(r=>r.error))process.exitCode=1;
} finally {await chrome.stop();await proxy.stop();}

// Executed in Chrome. Consent is scripted for these fixed fictional examples only.
async function exerciseCaller(name,root) {
  const {openReadOnlyPeer}=await import('/core/live-policy.js');
  const {dispatchToolCall}=await import('/runtime/runner.js');
  const {validateData}=await import('/runtime/actions.js');
  const el=id=>document.getElementById(id);
  const assertOk=(value,message)=>{ if(!value)throw Error(message); };
  const wait=async id=>{
    for(let i=0;i<220;i++){
      if(!el(id).disabled)return;
      await new Promise(r=>setTimeout(r,100));
    }
    throw Error('Timed out waiting for '+id);
  };
  window.confirm=message=>message.includes(new URL(root).origin);
  if(!el('stage-three').hidden)el('restart').click();
  el(name).click();
  assertOk(el('origin').value===root,'Wrong origin');
  el('discover').click();
  await wait('discover');
  assertOk(!el('run').disabled,el('status').textContent);
  const getReport=async()=>{
    el('run').click();
    await wait('run');
    assertOk(!el('report').hidden,el('status').textContent);
    let file;
    const create=URL.createObjectURL;
    const stop=event=>{if(event.target.download)event.preventDefault();};
    try{
      document.addEventListener('click',stop,true);
      URL.createObjectURL=blob=>{file=blob;return create.call(URL,blob);};
      el('export').click();
      return JSON.parse(await file.text());
    } finally {
      document.removeEventListener('click',stop,true);
      URL.createObjectURL=create;
    }
  };
  const initial=await getReport();
  assertOk(initial.result.policy===null && el('copy').disabled && !el('repair-panel').hidden && !el('repair').hidden,'Expected actionable refusal');
  el('repair').click();
  assertOk(!el('stage-two').hidden && !el('repair-review').hidden,'No revised review');
  const revised=await getReport();
  assertOk(revised.result.verified && revised.result.pairs.length===4 && revised.result.pairs.every(p=>p.match) &&
    JSON.stringify(initial)===JSON.stringify(revised.previousFailure),'Repair failed');
  const lot=name==='mixedRisk';
  const fields=lot?['p1','p2','beta']:['modelId','concurrency'];
  const callerSpec={name:lot?'quality_planner':'capacity_planner',...revised.result.policy};
  assertOk(JSON.stringify(callerSpec.allow.to_downstream.sly_data)===JSON.stringify(fields),'Rule changed');
  const fresh=lot?
    [0.1,0.05].map(beta=>({p1:0.022,p2:0.095,alpha:0.05,beta})):
    [1,4].map(concurrency=>({modelId:'deepseek-r1-distill-32b',kvQuant:'FP16',concurrency}));
  const deliveries=[];
  el('restart').click();
  const peer=await openReadOnlyPeer(root);
  try {
    const action=peer.actions.find(a=>a.name===revised.action);
    assertOk(action && peer.manifestHash===revised.manifestHash,'Changed site or missing action');
    for(const input of fresh){
      validateData(action.inputSchema,input);
      const expected=await peer.call(action,input);
      const record={...input,email:'sample@example.invalid',customerRef:'SYNTHETIC-ONLY'};
      let actual, sent;
      const ctx={
        baseOrigin:location.origin, slyData:record,
        requestConsent:async()=> 'approve',
        resolveRemote:async()=>({
          async invoke(request){
            // Local adapter receives the runtime-filtered private data. Only
            // the validated projection becomes live public action arguments.
            sent=request.sly_data;
            assertOk(Object.keys(sent).length===fields.length && fields.every(k=>sent[k]===input[k]),'Unexpected projected arguments');
            validateData(action.inputSchema,sent);
            actual=await peer.call(action,sent);
            return {result:'completed',slyData:{}};
          }
        })
      };
      await dispatchToolCall(ctx,{kind:'remote',url:root+revised.action,callerSpec},
        {request:'Calculate the requested estimate.'},null,[]);
      const match=expected?.ok!==false && actual?.ok!==false && JSON.stringify(expected)===JSON.stringify(actual);
      assertOk(match,'Independent response changed after handoff');
      deliveries.push({input,sent,expected,actual,match});
    }
  } finally {peer.close();}
  return {initial,revised,callerSpec,deliveries,scope:'Scripted caller in the local browser, reference remote dispatcher, local adapter, fresh independent HTTPS action bridge. No external developer or model.'};
}
