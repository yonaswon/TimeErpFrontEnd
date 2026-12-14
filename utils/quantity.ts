export function isPieceMaterial(type?: string | null): boolean {
  return type === 'P';
}

export function quantityStep(type?: string | null): string {
  // step "any" so a plain 10 is valid. min 0.001 + step 0.01 rejects 10
  // and asks for 9.991 or 10.001.
  return isPieceMaterial(type) ? '1' : 'any';
}

export function quantityMin(type?: string | null): string {
  return isPieceMaterial(type) ? '1' : '0.001';
}

export function isWholeNumber(value: string | number): boolean {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) && Math.floor(n) === n;
}

export function formatQuantity(value: string | number | null | undefined, type?: string | null): string {
  if (value === null || value === undefined || value === '') return isPieceMaterial(type) ? '0 pcs' : '0';
  const n = typeof value === 'number' ? value : parseFloat(value);
  if (!Number.isFinite(n)) return isPieceMaterial(type) ? '0 pcs' : '0';
  if (isPieceMaterial(type)) return `${Math.round(n)} pcs`;
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export function formatDateShort(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
