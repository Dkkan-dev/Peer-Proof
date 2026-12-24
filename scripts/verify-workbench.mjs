import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { ChromeSession } from '../../upstream-reference/conformance/chrome_session.mjs';
import { GuardProxy } from '../../upstream-reference/conformance/guard_proxy.mjs';

const root=process.argv[2] ?? 'http://127.0.0.1:8090';
const local=new URL(root).hostname==='127.0.0.1';
const replay=process.argv.includes('--replay');
if(replay && (!local || !process.argv.includes('--screenshots'))) throw Error('Replay requires a local build and --screenshots.');
const proxy=new GuardProxy({localOrigins:local?[root]:[]});
const port=await proxy.start();
if(!local) proxy.allow(new URL(root).hostname,443);
if(!replay) for (const host of ['theolan-agentified.vercel.app','qinshihuangtheconqueror.github.io','piaryyoon-ux.github.io']) proxy.allow(host,443);
const chrome=new ChromeSession(ChromeSession.locate(),{proxyPort:port});
try {
  await chrome.start();
  const browser=chrome.pipe;
  const {targetId}=await browser.send('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await browser.send('Target.attachToTarget',{targetId,flatten:true});
  const send=(method,params)=>browser.send(method,params,sessionId);
  await send('Page.enable',{});
  await send('Network.enable',{});
  browser.onEvent(({method,params})=>{if(method==='Network.loadingFailed')console.warn(params.type,params.errorText);if(method==='Network.responseReceived' && params.response.status>=400)console.warn(params.response.status,params.response.url.split('?')[0]);});
  if(replay){
    const {outcomes}=JSON.parse(await readFile(new URL('../evidence/workbench-validation-2026-12-24T07-42-07-759Z.json',import.meta.url)));
    // Replay only recorded Olan inputs. Do not replace the compiler or rendering code.
    const entries=[];
    for(const index of [0,4,5]){
      const {training,holdouts,result}=outcomes[index].report;
      const rows=[...training,...holdouts];
      const add=(row,call)=>entries.push([JSON.stringify(Object.fromEntries(call.fields.map(key=>[key,row[key]]))),call.value]);
      rows.forEach((row,i)=>add(row,result.baseline[i]));
      result.attempts.forEach(trial=>trial.results?.forEach((call,i)=>add(training[i],call)));
      result.pairs.forEach((pair,i)=>add(holdouts[i],pair.actual));
    }
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`
      if(window===top) window.replayEntries=${JSON.stringify(entries)};
    `});
    await send('Fetch.enable',{patterns:[{urlPattern:new URL('/workbench.js',root).href,requestStage:'Request'}]});
    const source=await readFile(new URL('../workbench/workbench.js',import.meta.url),'utf8');
    const replaySource=source.replace('openReadOnlyPeer, compileLivePolicy','compileLivePolicy')+`
      async function openReadOnlyPeer(root) {
        if(root!=='https://theolan-agentified.vercel.app/')throw Error('Unexpected replay site');
        const inputSchema={type:'object',properties:{product_id:{type:'string'},width_m:{type:'number'},height_m:{type:'number'},finish:{type:'string'}},required:['product_id','width_m','height_m'],additionalProperties:false};
        return {root,origin:new URL(root).origin,brand:'The Olan',actions:[{name:'estimate_price',inputSchema,effect:'read',availability:'bridge'}],
          close(){},async call(action,args){
            const found=window.replayEntries.find(([key])=>key===JSON.stringify(args));
            if(!found)throw Error('Unrecorded input');
            return found[1];
          }};
      }
      document.querySelector('.status-label').textContent='Recorded Olan responses - Replay';
      document.querySelector('#verdict').before(Object.assign(document.createElement('small'),{textContent:'Replay of 24 December responses'}));
    `;
    browser.onEvent(event=>event.method==='Fetch.requestPaused' && send('Fetch.fulfillRequest',{requestId:event.params.requestId,responseCode:200,
      responseHeaders:[{name:'Content-Type',value:'text/javascript'}],body:Buffer.from(replaySource).toString('base64')}));
  }
  await send('Page.navigate',{url:root});
  const deadline=Date.now()+20000;
  for (;;) {
    const state=await send('Runtime.evaluate',{expression:'location.origin === '+JSON.stringify(new URL(root).origin)+' && document.readyState === "complete" && !!document.querySelector("#discover")?.onclick',returnByValue:true});
    if(state.result.value)break;
    if(Date.now()>deadline)throw Error('Workbench did not load.');
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  if(process.argv.includes('--library')){
    const evaluate=async expression=>{
      const res=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      assert.ok(!res.exceptionDetails,JSON.stringify(res.exceptionDetails));
      return res.result.value;
    };
    const shoot=async name=>{
      await new Promise(resolve=>setTimeout(resolve,350));
      const {data}=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(new URL('../dist/'+name+'.png',import.meta.url),Buffer.from(data,'base64'));
    };
    for (const [device,width,height] of [['desktop',1440,900],['mobile',390,844]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:device==='mobile'});
      await evaluate("window.confirm=()=>{throw Error('Unexpected consent')};document.querySelector('#examples').scrollIntoView({behavior:'instant'})");
      await shoot('evidence-'+device);
      assert.equal(await evaluate('document.querySelectorAll("[data-record]").length'),3);
      for (const id of ['mixed-finish','mixedRisk','mixedLoad']) {
        const observed=await evaluate(`(async()=>{
          const byId=id=>document.getElementById(id);
          await document.querySelector('[data-record="${id}"]').onclick();
          const before=JSON.parse(byId('evidence').textContent);
          if (!before.recordedReplay || before.result.policy!==null || byId('repair').hidden || !byId('copy').disabled || !byId('developer').hidden) throw Error('Unsafe replay');
          byId('repair').click();
          const after=JSON.parse(byId('evidence').textContent);
          return [after.recordedReplay,after.result.verified,after.result.pairs.filter(p=>p.match).length,byId('copy').disabled,byId('developer').hidden,document.documentElement.scrollWidth<=innerWidth,after.action];
        })()`);
        assert.deepEqual(observed,[true,true,4,true,true,true,{'mixed-finish':'estimate_price',mixedRisk:'design_plan',mixedLoad:'calculate_model_vram'}[id]]);
        await shoot('replay-'+id+'-'+device);
      }
      await evaluate("document.querySelector('#restart').click();document.querySelector('#theme').click();document.querySelector('#examples').scrollIntoView({behavior:'instant'})");
      await shoot('evidence-light-'+device);
      await evaluate("document.querySelector('#theme').click()");
    }
    console.log('All three recordings passed desktop and mobile checks on '+root);
  } else {
  if (process.argv.includes('--screenshots')) {
    for (const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:name==='mobile'});
      await new Promise(resolve=>setTimeout(resolve,300));
      const layout=await send('Runtime.evaluate',{expression:'({width:innerWidth,scroll:document.documentElement.scrollWidth,gate:document.querySelector("#gate-rings").children.length})',returnByValue:true});
      assert.ok(layout.result.value.scroll<=layout.result.value.width,JSON.stringify(layout.result.value));
      assert.ok(layout.result.value.gate>0,'Gate illustration loaded');
      const {data}=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(new URL(`../dist/workbench-${name}.png`,import.meta.url),Buffer.from(data,'base64'));
    }
    await send('Emulation.clearDeviceMetricsOverride',{});
  }
  if (process.argv.includes('--screenshots')) {
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    const evaluate=async expression => {
      const response=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
      assert.ok(!response.exceptionDetails,JSON.stringify(response.exceptionDetails));
      return response.result.value;
    };
    const capture=async (name,selector='#workspace') => {
      await evaluate(`document.querySelector('${selector}').scrollIntoView({behavior:'instant',block:'start'});`);
      await new Promise(resolve=>setTimeout(resolve,250));
      const {data}=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(new URL(`../dist/guided-${name}.png`,import.meta.url),Buffer.from(data,'base64'));
    };
    if (replay && process.argv.includes('--film')) {
      const folder = new URL('../dist/film-repair/',import.meta.url);
      await mkdir(folder,{recursive:true});
      const cuts=[];
      let frame=0;
      const take=async seconds=>{
        const name='shot-'+(++frame)+'.jpg';
        const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:95});
        await writeFile(new URL(name,folder),Buffer.from(data,'base64'));
        cuts.push("file '"+name+"'","duration "+seconds);
      };
      const move=async (selector,seconds)=>{
        const [from,to]=await evaluate(`[scrollY, Math.max(0,document.querySelector('${selector}').getBoundingClientRect().top+scrollY-90)]`);
        for(let i=1;i<=16;i++){
          const y=from+(to-from)*(1-Math.cos(Math.PI*i/16))/2;
          await evaluate(`window.scrollTo({top:${y},behavior:'instant'})`);
          await take(0.04);
        }
        await take(seconds-0.64);
      };
      const click=async selector=>evaluate(`document.querySelector('${selector}').click()`);
      await evaluate("window.confirm=()=>true;scrollTo({top:0,behavior:'instant'})");
      for(let i=0;i<48;i++) await take(0.08);
      await take(4.16);
      await click('#mixed-finish');
      await move('#workspace',8);
      await click('#discover');
      await capture('mixed-review');
      await take(10);
      await click('#run');
      await capture('film-failure');
      await take(9);
      await move('.result-columns',10);
      await click('#repair');
      await capture('film-revise');
      await take(6);
      await move('#all-examples',8);
      await click('#run');
      await capture('film-repaired');
      assert.equal(await evaluate("JSON.parse(document.querySelector('#evidence').textContent).result.verified"),true);
      await take(10);
      await move('.result-columns',11);
      await evaluate("document.querySelector('#developer').open=true");
      await move('#policy',10);
      cuts.push("file 'shot-"+frame+".jpg'");
      await writeFile(new URL('shots.txt',folder),cuts.join('\n'));
    }
    await evaluate(`(async()=>{window.confirm=()=>{throw Error('Unexpected replay consent')};await document.querySelector('#replay').onclick()})()`);
    assert.equal(await evaluate("JSON.parse(document.querySelector('#evidence').textContent).recordedReplay && !document.querySelector('#repair').hidden"),true);
    await evaluate("document.querySelector('#repair').click()");
    assert.equal(await evaluate("document.querySelector('#copy').disabled && document.querySelector('#developer').hidden && JSON.parse(document.querySelector('#evidence').textContent).result.verified"),true);
    await evaluate("window.confirm=()=>true; document.getElementById('quick-run').click();");
    await capture('choose');
    await evaluate(`(async()=>{document.getElementById('discover').click();for(let i=0;i<300;i++){if(!document.getElementById('discover').disabled)return;await new Promise(r=>setTimeout(r,100))}throw Error('Discovery timed out')})()`);
    assert.equal(await evaluate("!document.querySelector('#run').disabled || document.querySelector('#status').textContent"),true);
    await capture('review');
    await evaluate(`(async()=>{document.getElementById('run').click();for(let i=0;i<600;i++){if(!document.getElementById('run').disabled)return;await new Promise(r=>setTimeout(r,100))}throw Error('Experiment timed out')})()`);
    await capture('result');
    await capture('rule','.result-columns');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await capture('result-mobile');
    const layout=await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth})');
    assert.ok(layout.scroll<=layout.width,JSON.stringify(layout));
    const key = async (key,code) => {
      for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,code:key,text:type==='keyDown' && key==='Enter'?'\r':'',windowsVirtualKeyCode:code});
    };
    await evaluate("document.querySelector('#restart').focus()");
    await key('Enter',13);
    await key('Tab',9);
    assert.equal(await evaluate('document.activeElement.id'),'default-finish');
    await evaluate("document.querySelector('#mixed-finish').click();document.querySelector('#discover').focus()");
    await key('Enter',13);
    const idle=async id=>evaluate(`(async()=>{for(let i=0;i<300;i++){
      if(!document.getElementById('${id}').disabled)return true;
      await new Promise(r=>setTimeout(r,100))
    }throw Error('Control still disabled')})()`);
    await idle('discover');
    assert.equal(await evaluate("document.activeElement.closest('.guide-stage')?.id"),'stage-two');
    await evaluate("document.querySelector('#run').click();document.querySelector('#cancel').click()");
    await idle('discover');
    assert.equal(await evaluate("!document.querySelector('#stage-one').hidden && document.querySelector('#status').textContent.includes('cancelled') && document.querySelector('#export').disabled"),true);
    await evaluate("document.querySelector('#discover').click()");
    await idle('discover');
    await evaluate("document.querySelector('#run').focus()");
    await key('Enter',13);
    await idle('run');
    assert.equal(await evaluate("document.activeElement.id"),'result-heading');
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
    await capture('failed-mobile');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await capture('failed');
    await capture('withheld','.result-columns');
    {
      await evaluate("document.querySelector('#repair').click()");
      await capture('repair-review');
      await evaluate("document.querySelector('#run').click()");
      await idle('run');
      assert.equal(await evaluate("!document.querySelector('#developer').hidden"),true);
      await capture('repaired');
      await evaluate("document.querySelector('#developer').open=true");
      await capture('integration','#policy');
      await evaluate("document.querySelector('#developer').open=false");
      await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
      await capture('repaired-mobile');
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
    }
    await send('Emulation.clearDeviceMetricsOverride',{});
  }
  if(replay){ console.log('Recorded-response UI replay passed. No live evidence written.'); }
  else {
  const result=await send('Runtime.evaluate',{
    expression:`(async()=>{
      const wait=async(predicate,limit=30000)=>{
        const end=Date.now()+limit;
        while(!predicate()){if(Date.now()>end)throw Error(document.querySelector('#status').textContent);await new Promise(r=>setTimeout(r,100))}
      };
      window.confirm=()=>true;
      const outcomes=[];
      const byId=id=>document.getElementById(id);
      let download;
      const create=URL.createObjectURL.bind(URL);
      URL.createObjectURL=blob=>{ download=blob; return create(blob); };
      document.addEventListener('click',event=>{if(event.target.download)event.preventDefault()},true);
      byId('default-finish').click();
      window.confirm=()=>false;
      byId('discover').click();
      if(!byId('stage-two').hidden || byId('discover').disabled)throw Error('Consent refusal failed');
      window.confirm=()=>true;
      for(const id of ['default-finish','custom-finish','ci','dalbit','mixed-finish']){
        if(outcomes.length)byId('restart').click();
        byId(id).click();
        document.getElementById('discover').click();
        await wait(()=>!document.getElementById('discover').disabled);
        if(document.getElementById('stage-two').hidden)throw Error('Review step did not open: '+byId('status').textContent);
        if(document.getElementById('run').disabled)throw Error(document.getElementById('status').textContent);
        if(id==='default-finish'){
          const saved=byId('training').value;
          byId('training').value='[';
          byId('run').click();
          if(!byId('status').textContent.includes('JSON'))throw Error('Invalid input accepted');
          byId('training').value=saved;
        }
        document.getElementById('run').click();
        await wait(()=>!document.getElementById('run').disabled,60000);
        if(document.getElementById('stage-three').hidden || document.getElementById('report').hidden)throw Error('Result step did not open');
        download=null;
        byId('export').click();
        const json=await download.text();
        if(json!==byId('evidence').textContent)throw Error('Export mismatch');
        const report=JSON.parse(json);
        const displayed=byId('policy').textContent;
        if(report.result.verified ? byId('copy').disabled || displayed!==JSON.stringify(report.result.policy,null,2)
          : !byId('copy').disabled || displayed!=='No validated policy.') throw Error('Incorrect rule state');
        outcomes.push({id,copyDisabled:byId('copy').disabled,displayed,report});
      }
      if(byId('repair-panel').hidden || byId('repair').hidden || !byId('developer').hidden)throw Error('Incorrect failed state');
      byId('repair').click();
      if(byId('stage-two').hidden || byId('repair-review').hidden)throw Error('No revised review');
      byId('run').click();
      await wait(()=>!byId('run').disabled,60000);
      if(byId('report').hidden || byId('developer').hidden || byId('copy').disabled)throw Error('Repair failed');
      byId('export').click();
      const report=JSON.parse(await download.text());
      byId('baseline').click();
      const baseline=JSON.parse(await download.text());
      outcomes.push({id:'repaired',report,baseline});
      return outcomes;
    })()`,awaitPromise:true,returnByValue:true
  });
  assert.ok(!result.exceptionDetails,JSON.stringify(result.exceptionDetails));
  const outcomes=result.result.value;
  assert.equal(outcomes.length,6);
  const repair=outcomes[5];
  assert.deepEqual(repair.report.previousFailure,outcomes[4].report);
  assert.deepEqual(repair.report.training[2],outcomes[4].report.holdouts[1]);
  assert.deepEqual(repair.baseline,{target:repair.report.target,action:repair.report.action,manifestHash:repair.report.manifestHash,fields:['product_id','width_m','height_m','finish']});
  for(const row of repair.report.holdouts){
    assert.ok(![...repair.report.training,...repair.report.previousFailure.holdouts].some(old=>old.width_m===row.width_m && old.height_m===row.height_m));
  }
  for(const [i,{id,report:{result:r,excludedActions}}] of outcomes.entries()){
    console.log(id,r.calls,r.candidate,r.pairs?.map(pair=>pair.match),r.reason,excludedActions?.length);
    assert.deepEqual(r.localFields,['name','email','phone']);
    assert.equal(r.verified,i!==4);
    assert.deepEqual(r.pairs.map(pair=>pair.match),i===4?[true,false]:[true,true,true,true]);
    assert.equal(r.candidate.length,[3,4,3,5,3,4][i]);
    if(i===4){
      assert.equal(r.policy,null);
      assert.ok(r.pairs[1].actual.ok);
      assert.notDeepEqual(r.pairs[1].actual.value,r.pairs[1].expected.value);
    }
  }
  const recordedAt=new Date().toISOString();
  const evidence={recordedAt,scope:'Browser UI, scripted consent, synthetic examples, independent read-only action bridges. Counts are compiler execution attempts, excluding discovery and screenshot setup. No model.',origin:root,outcomes};
  await writeFile(new URL('../evidence/workbench-validation-'+recordedAt.replace(/[:.]/g,'-')+'.json',import.meta.url),JSON.stringify(evidence,null,2)+'\n');
  }
  }
}finally{await chrome.stop();await proxy.stop();}
