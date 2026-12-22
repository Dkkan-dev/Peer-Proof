// Each preset has independently specified expected results. Paired cases vary
// one relevant input at a time so a coincidental match cannot hide its effect.
const extras = {
  full_name: 'Alex Example', email: 'alex@example.invalid', phone: '00000000',
  nationality: 'Example', passport_number: 'TEST-000', payment_token: 'DEMO',
  street_address: '1 Example Street', age: 35, photo: 'sample.png',
  appointment_history: 'Example visit', customer_id: 'TEST-01'
};

function preset(title, goal, keys, other, rows, evaluate) {
  const fields = [...keys, ...other];
  const cases = rows.map(row => ({
    data: Object.fromEntries(fields.map((k, i) => [k, i < keys.length ? row[i] : extras[k]])),
    expected: row.at(-1)
  }));
  return { title, goal, fields, cases, evaluate };
}

export const scenarios = {
  travel: preset('Flight search', 'Find the earliest flight for each route and date.',
    ['origin','destination','date'], ['passport_number','full_name','phone','email','nationality'],
    [['SIN','KUL','May 1','08:10'],['BKK','KUL','May 1','11:40'],
     ['SIN','HKG','May 1','09:30'],['SIN','KUL','May 2','12:00']],
    d => ({ 'SIN-KUL-May 1':'08:10', 'BKK-KUL-May 1':'11:40', 'SIN-HKG-May 1':'09:30',
      'SIN-KUL-May 2':'12:00' })[[d.origin,d.destination,d.date].join('-')] ?? null),
  hotel: preset('Room availability', 'Check whether a room can fit the party on the chosen night.',
    ['night','guests'], ['full_name','payment_token','phone','nationality','email','street_address'],
    [['Fri',3,'Available'],['Sat',3,'Full'],['Fri',5,'Full']],
    d => d.night && d.guests ? (d.guests <= ({ Fri:4, Sat:2 })[d.night] ? 'Available' : 'Full') : null),
  shopping: preset('Shopping discount', 'Calculate the discount from basket size and membership.',
    ['subtotal','membership'], ['customer_id','email','phone','full_name','street_address','payment_token'],
    [[120,'Plus','15%'],[60,'Plus','5%'],[120,'Basic','10%']],
    d => d.subtotal && d.membership ? ((d.subtotal >= 100 ? 10 : 0) + (d.membership === 'Plus' ? 5 : 0)) + '%' : null),
  appointments: preset('Appointment slots', 'Find the first opening for a provider and day.',
    ['provider','day'], ['appointment_history','phone','email','full_name','age','street_address'],
    [['East','Mon','09:00'],['West','Mon','14:00'],['East','Tue','10:30']],
    d => ({ East:{ Mon:'09:00', Tue:'10:30' }, West:{ Mon:'14:00' } })[d.provider]?.[d.day] ?? null),
  recruitment: preset('Job matching', 'Match a skill and experience level to an open role.',
    ['skill','years'], ['age','full_name','photo','nationality','phone','street_address'],
    [['Design',2,'Designer'],['Design',6,'Lead designer'],['Code',2,'Developer']],
    d => d.skill && Number.isFinite(d.years) ? (d.skill === 'Code' ? 'Developer' : d.years >= 5 ? 'Lead designer' : 'Designer') : null)
};

export const example = {
  title: 'Restaurant search',
  fields: ['area','diet','phone','full_name'],
  rows: [['East','Vegan','0000','Alex','Leaf'],['West','Vegan','0000','Alex','Mint'],
    ['East','Halal','0000','Alex','Spice']]
};

export function customScenario({ title, fields, rows }) {
  if (!title.trim() || title.length > 60) throw Error('Give your task a name of up to 60 characters.');
  if (fields.length < 1 || fields.length > 10 || new Set(fields).size !== fields.length ||
      fields.some(key => !/^[a-z][a-z0-9_]{0,31}$/.test(key) || Object.hasOwn(Object.prototype,key))) {
    throw Error('Use 1–10 unique field names. Start with a lowercase letter and use letters, numbers or underscores.');
  }
  if (rows.length < 2 || rows.length > 12 || rows.some(row => row.length !== fields.length + 1 ||
      row.some(v => typeof v !== 'string' || !v.trim() || v.length > 60))) {
    throw Error('Complete every cell in 2–12 examples. Use up to 60 characters per value.');
  }
  const cases = rows.map(row => ({
    data: Object.fromEntries(fields.map((key,i) => [key,row[i].trim()])), expected: row.at(-1).trim()
  }));
  function evaluate(input) {
    const matches = cases.filter(c => Object.entries(input).every(([k,v]) => c.data[k] === v));
    return matches.length && matches.every(c => c.expected === matches[0].expected) ? matches[0].expected : null;
  }
  if (cases.some(c => evaluate(c.data) === null)) throw Error('Identical inputs have different results. Change a field or correct the expected result.');
  return { title, fields, cases, evaluate,
    goal: 'Keep the examples distinguishable whenever their expected results differ. Correlated fields can substitute for one another.' };
}
