/** Regole pure di precompilazione a partire dall'anteprima di importazione. */

/** Gli importi XML hanno il punto decimale; quelli letti da un PDF sono in formato italiano. */
export function numeroImporto(valore: string | undefined, daXml: boolean): number | null {
  if (!valore) return null;
  let v = valore.replace(/[^0-9.,-]/g, '');
  if (!daXml) {
    if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
    else if (!/^-?\d+\.\d{2}$/.test(v)) v = v.replace(/\./g, '');
  }
  const n = Number(v);
  return v && Number.isFinite(n) ? n : null;
}

/** Le date XML possono avere il fuso in coda (2026-12-01+01:00). */
export function dataIso(valore?: string): string {
  return /^\d{4}-\d{2}-\d{2}/.exec(valore ?? '')?.[0] ?? '';
}

export function primaScadenza(pagamenti: Record<string, string>[]): string {
  return pagamenti.map(p => dataIso(p['dataScadenza'])).filter(Boolean).sort()[0] ?? '';
}

/** Nelle vendite la controparte è il cessionario, negli altri documenti il cedente. */
export function soggettoControparte<T>(tipo: string, cedente: T, cessionario: T): T {
  return tipo === 'FATTURA_VENDITA' || tipo === 'ATTO_VENDITA' ? cessionario : cedente;
}

const identificativo = (v?: string) => (v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^IT(?=\d{11}$)/, '');

export function trovaAnagrafica<T extends { partitaIva?: string; codiceFiscale?: string }>(
  anagrafiche: T[], soggetto: Record<string, string>
): T | undefined {
  const piva = identificativo(soggetto['partitaIva']);
  const cf = identificativo(soggetto['codiceFiscale']);
  return anagrafiche.find(a => (!!piva && identificativo(a.partitaIva) === piva))
    ?? anagrafiche.find(a => (!!cf && identificativo(a.codiceFiscale) === cf));
}

export function nomeSoggetto(s: Record<string, string>): string {
  return s['denominazione'] || [s['nome'], s['cognome']].filter(Boolean).join(' ') || '—';
}
