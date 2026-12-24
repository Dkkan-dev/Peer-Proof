const local = { email:'sample@example.invalid', customerRef:'SYNTHETIC-ONLY' };
const plans = [[0.01,0.06],[0.02,0.09],[0.01,0.08],[0.015,0.1],[0.025,0.12],[0.03,0.15]];
const models = ['qwen3-8b','gemma-3-12b','qwen3-14b','mistral-small-3.1-24b','llama-3.3-70b','qwen3-30b-a3b'];
const loads = [[2,5,10],[4,3,12],[3,4,12.3],[6,2,13],[5,7,35],[8,2,16.5]];
function task(site,action,rows) {
  return {site,action,training:rows.slice(0,2),holdouts:rows.slice(2)};
}
function sampling(mode) {
  return task('lot','design_plan',plans.map(([p1,p2],i)=>({
    p1,p2,alpha:0.05,beta:mode==='strict'||(mode==='mixed'&&i===4)?0.05:0.1,...local
  })));
}
function memory(mode) {
  return task('atlas','calculate_model_vram',models.map((modelId,i)=>({
    modelId,kvQuant:'FP16',concurrency:mode==='batch'||(mode==='mixed'&&i===4)?4:1,...local
  })));
}
export const cases = {
  standard:sampling('standard'), strict:sampling('strict'), mixedRisk:sampling('mixed'),
  single:memory('single'), batch:memory('batch'), mixedLoad:memory('mixed'),
  tolerance:task('queue','little_check',loads.map(([lambda,W,L])=>({lambda,W,L,tolerance:0.05,...local})))
};

export const extendedPresets = {
  mixedRisk:{ ...cases.mixedRisk, root:'https://lotgate-oracle.pages.dev/' },
  mixedLoad:{ ...cases.mixedLoad, root:'https://modelspec-atlas.vercel.app/' }
};

export const extensions = {
  mixedRisk:{
    metric:'n', field:'beta', index:2, label:'consumer risk limit',
    format:value=>value+' samples',
    review:'The stricter risk limit is now in training. Test two new quality ranges at both risk limits.',
    fresh:[[0.012,0.075],[0.018,0.085]].flatMap(([p1,p2])=>[0.1,0.05].map(beta=>({p1,p2,alpha:0.05,beta,...local})))
  },
  mixedLoad:{
    metric:'totalRequiredGb', field:'concurrency', index:2, label:'concurrency',
    format:value=>value+' GB',
    review:'The four-request example is now in training. Test two new models with one and four concurrent requests.',
    fresh:['gemma-3-27b','qwen3-32b'].flatMap(modelId=>[1,4].map(concurrency=>({modelId,kvQuant:'FP16',concurrency,...local})))
  }
};
