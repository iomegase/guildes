/** « 19252 B 141 », « B 141 », « 0B 0141 » : recherche de parcelle (code INSEE facultatif si la commune est connue). */
export function parseParcelQuery(q: string): { insee?: string; section: string; numero: string } | undefined {
  const m = q.trim().toUpperCase().match(/^(?:(\d[0-9AB]\d{3})\s+)?([0-9A-Z]{1,2})\s*[- ]?\s*(\d{1,4})$/);
  if (!m || !/[A-Z]/.test(m[2])) return undefined;
  return { insee: m[1], section: m[2].replace(/^0+/, ''), numero: m[3].replace(/^0+/, '') };
}
