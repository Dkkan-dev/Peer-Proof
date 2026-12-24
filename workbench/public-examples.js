export function publicExamples() {
  return {
    name: 'Peerproof Live Sharing Policy Compiler',
    scope: 'Black-box testing of consenting, public read-only Open Agentic Web action bridges with synthetic inputs.',
    examples: [
      { site: 'https://lotgate-oracle.pages.dev/', action: 'design_plan', use: 'Check a sampling plan under two risk limits' },
      { site: 'https://modelspec-atlas.vercel.app/', action: 'calculate_model_vram', use: 'Check GPU memory for one and four requests' },
      { site: 'https://theolan-agentified.vercel.app/', action: 'estimate_price', use: 'Compare default and specified finishes' },
      { site: 'https://qinshihuangtheconqueror.github.io/guardrail-agentic-web/', action: 'calculate_regression_roi', use: 'Determine required ROI inputs' },
      { site: 'https://piaryyoon-ux.github.io/dalbit-express/', action: 'quote_delivery', use: 'Determine required synthetic parcel quote inputs' }
    ]
  };
}
export function exampleAction(bridge = false) {
  return { name: 'public_examples', effect: 'read', description: 'Return public examples and capability scope for the live policy compiler.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    ...(bridge && { availability: 'bridge', callerOrigins: ['*'] }), execute: publicExamples };
}
