import { customScenario, example } from './core/scenarios.js';

export function mountBuilder(onEdit, onSubmit) {
  const el = id => document.getElementById(id);
  const draft = structuredClone(example);
  const grid = el('example-grid');
  let active = 0;
  function select(index) {
    active = Math.max(0, Math.min(index, draft.rows.length - 1));
    for (const row of grid.rows) {
      for (const cell of row.cells) cell.classList.toggle('current-case', cell.cellIndex === active + 1);
    }
    el('case-count').textContent = 'Example ' + (active + 1) + ' of ' + draft.rows.length;
    el('previous-case').disabled = active === 0;
    el('next-case').disabled = active === draft.rows.length - 1;
  }
  el('previous-case').onclick = () => select(active - 1);
  el('next-case').onclick = () => select(active + 1);
  el('task-name').value = draft.title;
  function invalidate() {
    el('builder-error').textContent = '';
    onEdit();
  }
  function input(value, name, change, maxLength = 60) {
    const control = document.createElement('input');
    control.value = value;
    control.maxLength = maxLength;
    control.setAttribute('aria-label', name);
    control.oninput = () => change(control.value);
    return control;
  }
  function remove(label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '×';
    button.setAttribute('aria-label', label);
    button.onclick = () => { action(); draw(); invalidate(); };
    return button;
  }
  function draw() {
    grid.replaceChildren();
    const { fields, rows } = draft;
    const header = grid.insertRow();
    header.insertCell().textContent = 'Field';
    rows.forEach((_,j) => {
      const cell = header.insertCell();
      cell.textContent = 'Example ' + (j+1);
      if (rows.length > 2) cell.append(remove('Remove example ' + (j+1), () => rows.splice(j,1)));
    });
    [...fields, 'Expected result'].forEach((name,i) => {
      const row = grid.insertRow();
      const first = row.insertCell();
      if (i === fields.length) first.textContent = name;
      else {
        first.append(input(name, 'Field ' + (i+1), v => fields[i] = v, 32));
        if (fields.length > 1) first.append(remove('Remove field ' + (i+1), () => {
          fields.splice(i,1);
          rows.forEach(r => r.splice(i,1));
        }));
      }
      rows.forEach((r,j) => row.insertCell().append(input(r[i],
        (i === fields.length ? 'Result' : 'Field ' + (i+1)) + ', example ' + (j+1), v => r[i] = v)));
    });
    el('add-field').disabled = fields.length >= 10;
    el('add-case').disabled = rows.length >= 12;
    select(active);
  }
  el('add-field').onclick = () => {
    draft.fields.push('');
    draft.rows.forEach(r => r.splice(-1,0,''));
    draw();
    invalidate();
    grid.rows[draft.fields.length].querySelector('input').focus();
  };
  el('add-case').onclick = () => {
    const source = matchMedia('(max-width:760px)').matches ? active : draft.rows.length - 1;
    draft.rows.push([...draft.rows[source]]);
    active = draft.rows.length - 1;
    draw();
    invalidate();
    grid.rows[1].lastChild.querySelector('input').focus();
  };
  el('builder').oninput = invalidate;
  el('builder').onsubmit = e => {
    e.preventDefault();
    try {
      const fields = draft.fields.map(k => k.trim().toLowerCase().replace(/\s+/g,'_'));
      const scenario = customScenario({ title: el('task-name').value.trim(), fields, rows: draft.rows });
      el('builder-error').textContent = '';
      onSubmit(scenario);
    } catch (err) { el('builder-error').textContent = err.message; }
  };
  draw();
  return value => {
    Object.assign(draft, structuredClone(value));
    el('task-name').value = draft.title;
    active = 0;
    draw();
    invalidate();
  };
}
