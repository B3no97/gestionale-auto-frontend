export type DirezioneImportazione = 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE' | 'ANOMALIA';

export interface SoggettiImportazione {
  cedentePrestatore: Record<string, string>;
  cessionarioCommittente: Record<string, string>;
}

/**
 * Converte solo importi completi e numericamente validi.
 * Un dato assente o malformato resta null: non viene mai sostituito con zero.
 */
export function parseImportoEstratto(value?: string | null): number | null {
  if (value == null || !value.trim()) return null;
  const raw = value.trim().replace(/\s/g, '').replace(/€/g, '');
  const normalized = raw.includes(',')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw;
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function sommaImportiEstratti(
  righe: Record<string, string>[] | null | undefined,
  campo: string
): number | null {
  if (!Array.isArray(righe) || !righe.length) return null;
  let totaleCentesimi = 0n;
  for (const riga of righe) {
    const valore = riga?.[campo];
    if (typeof valore !== 'string' || !valore.trim()) return null;
    const raw = valore.trim().replace(/\s/g, '').replace(/€/g, '');
    const normalizzato = raw.includes(',')
      ? raw.replace(/\./g, '').replace(',', '.')
      : raw;
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalizzato)) return null;
    const [interoConSegno, decimali = ''] = normalizzato.split('.');
    if (decimali.length > 2) return null;
    const negativo = interoConSegno.startsWith('-');
    const intero = interoConSegno.replace(/^[+-]/, '');
    const centesimi = BigInt(intero) * 100n + BigInt((decimali + '00').slice(0, 2));
    totaleCentesimi += negativo ? -centesimi : centesimi;
  }
  if (totaleCentesimi > BigInt(Number.MAX_SAFE_INTEGER)
    || totaleCentesimi < BigInt(Number.MIN_SAFE_INTEGER)) return null;
  return Number(totaleCentesimi) / 100;
}

/** Nessuna controparte è deducibile finché la direzione non è stata confermata. */
export function soggettoPerDirezione(
  preview: SoggettiImportazione,
  direzione: DirezioneImportazione
): Record<string, string> | null {
  if (direzione === 'ACQUISTO') return preview.cedentePrestatore;
  if (direzione === 'VENDITA') return preview.cessionarioCommittente;
  return null;
}
