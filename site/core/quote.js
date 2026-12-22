// Synthetic tariff in Singapore cents. Missing inputs fail closed.
export function quote(data) {
  const { postal_code, weight_kg, declared_value } = data;
  if (!/^\d{6}$/.test(postal_code) || !Number.isFinite(weight_kg) || weight_kg <= 0) return null;
  const base = 350 + (Number(postal_code.slice(0, 2)) >= 60 ? 200 : 0) + Math.ceil(weight_kg) * 100;
  return { standard: base, insured: Number.isFinite(declared_value) && declared_value > 0
    ? base + Math.ceil(declared_value / 100) * 75 : null };
}
