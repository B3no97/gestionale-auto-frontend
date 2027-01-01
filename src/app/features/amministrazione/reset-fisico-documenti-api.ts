export const RESET_FISICO_DOCUMENTI_ROUTE = '/amministrazione/reset-fisico-documenti';

/** Uses the selected Angular environment: production and Pages staging remain independent. */
export function resetFisicoDocumentiBase(apiUrl: string): string {
  const base = apiUrl.replace(/\\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error('RESET_API_BASE_INVALID: base API non valida.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.pathname.replace(/\\/+$/, '').endsWith('/api')) {
    throw new Error('RESET_API_BASE_INVALID: la base API deve terminare con /api.');
  }
  return base + RESET_FISICO_DOCUMENTI_ROUTE;
}
