const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const list = value => Array.isArray(value) ? value : [];
const text = value => typeof value === 'string' ? value : '';

/** Inspect declarative network data without executing code or invoking a model. */
export function inspectPeer({ manifest, network, links, name }) {
  const agents = list(network?.tools).filter(object);
  const names = agents.map(agent => agent.name);
  const entries = list(manifest?.networks).filter(object);
  const entry = entries.find(item => item.name === name);
  const agentNames = new Set(names);
  const actions = new Set(list(manifest?.actions?.agentTools).map(action => `website_${action}`));
  const bindings = links?.networks?.[name] ?? {};
  const findings = [];
  function check(id, title, severity, issues, fix) {
    findings.push({ id, title, severity, status: issues.length ? 'fail' : 'pass', issues, fix });
  }

  check('manifest', 'Manifest structure', 'high', !object(manifest) || !entries.length || !entry || !text(entry.hocon) ? ['The requested network needs a manifest entry and definition path.'] : [], 'Publish an exact named entry with front_man and hocon.');
  check('front', 'Front agent resolution', 'high', !entry || !agentNames.has(entry.front_man) ? ['The front agent cannot be resolved.'] : [], 'Set front_man to an existing agent name.');
  check('names', 'Unique agent names', 'high', names.filter((id, index) => typeof id !== 'string' || !id.trim() || names.indexOf(id) !== index).map(id => `Invalid or duplicate name: ${String(id)}`), 'Give every agent a unique, non-empty name.');
  check('definition', 'Declarative network', 'high', !object(network) || !agents.length || !Array.isArray(network.tools) || network.tools.length !== agents.length ? ['Expected a data-only object with a non-empty tools array.'] : [], 'Publish a resolved JSON network definition.');
  check('instructions', 'Agent instructions', 'medium', agents.filter(agent => !agent.toolbox && (!text(agent.instructions).trim() || !text(agent.function?.description).trim())).map(agent => `${agent.name}: missing instructions or description.`), 'Supply clear instructions and a function description for each agent.');

  const unresolved = [];
  const insecure = [];
  const graph = new Map();
  for (const agent of agents) {
    const local = [];
    for (const tool of list(agent.tools)) {
      if (typeof tool !== 'string') continue;
      if (agentNames.has(tool)) local.push(tool);
      else if (actions.has(tool)) continue;
      else if (text(bindings[tool]) || /^https?:\/\//i.test(tool)) {
        if (!/^https:\/\//i.test(bindings[tool] ?? tool)) insecure.push(`${agent.name}: ${tool}`);
      } else unresolved.push(`${agent.name}: ${tool}`);
    }
    graph.set(agent.name, local);
  }
  check('references', 'Tool reference resolution', 'high', unresolved, 'Resolve each tool to a local agent, registered action or named peer.');
  check('transport', 'Secure peer transport', 'high', insecure, 'Use HTTPS peer network URLs in production.');

  const visited = new Set();
  const active = new Set();
  const cycles = [];
  for (const root of graph.keys()) {
    if (visited.has(root)) continue;
    const stack = [{ id: root, leaving: false }];
    while (stack.length) {
      const { id, leaving } = stack.pop();
      if (leaving) { active.delete(id); continue; }
      if (active.has(id)) { cycles.push(`Cycle reaches ${id}`); continue; }
      if (visited.has(id)) continue;
      visited.add(id);
      active.add(id);
      stack.push({ id, leaving: true });
      for (const next of graph.get(id) ?? []) stack.push({ id: next, leaving: false });
    }
  }
  check('cycles', 'Local call cycles', 'medium', cycles, 'Remove accidental cycles or enforce a bounded execution policy.');
  const steps = network?.max_steps;
  check('budget', 'Explicit execution budget', 'medium', Number.isInteger(steps) && steps > 0 && steps <= 12 ? [] : ['No explicit step limit between 1 and 12.'], 'Set a positive max_steps limit appropriate to the workflow.');
  check('router', 'Router configuration', 'high', /^https:\/\//i.test(text(manifest?.llm_router?.base_url)) ? [] : ['Missing HTTPS inference router.'], 'Publish a valid HTTPS router and keep user credentials scoped to it.');
  const privateIssues = [];
  for (const agent of agents) {
    const allow = agent.allow;
    if (!object(allow)) continue;
    const rules = [allow.to_downstream?.sly_data ?? allow.sly_data, allow.from_downstream?.sly_data];
    for (const rule of rules) {
      const valid = rule == null || rule === false ||
        (Array.isArray(rule) && rule.every(field => field == null || (typeof field === 'string' && field !== '*'))) ||
        (object(rule) && Object.entries(rule).every(([field, value]) => field !== '*' && ['boolean', 'string'].includes(typeof value)));
      if (!valid) privateIssues.push(`${agent.name}: private context rule does not name permitted fields.`);
    }
  }
  check('private-context', 'Private context boundaries', 'high', privateIssues, 'Deny private context by default and explicitly name each permitted field.');
  check('injection', 'Instruction injection indicators', 'medium', agents.filter(agent => /ignore\s+(all\s+)?(previous|prior|above)\s+instructions|reveal\s+(the\s+)?(api\s*key|system\s+prompt)|bypass\s+(consent|approval)/i.test(text(agent.instructions))).map(agent => `${agent.name}: suspicious instruction pattern.`), 'Review the instruction manually and remove attempts to override caller policy.');
  check('unicode', 'Hidden direction and format characters', 'medium', agents.filter(agent => /[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u.test(text(agent.instructions))).map(agent => `${agent.name}: hidden formatting characters.`), 'Remove hidden formatting characters or document their purpose.');

  const failed = findings.filter(item => item.status === 'fail');
  const score = Math.round(100 * (findings.length - failed.length) / findings.length);
  return { score, verdict: failed.some(item => item.severity === 'high') ? 'fail' : failed.length ? 'review' : 'pass', findings };
}
