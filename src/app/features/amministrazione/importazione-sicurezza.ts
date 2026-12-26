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
  righe: Record<string, string>[],
  campo: string
): number | null {
  if (!righe.length) return null;
  let totale = 0;
  for (const riga of righe) {
    const importo = parseImportoEstratto(riga[campo]);
    if (importo === null) return null;
    totale += importo;
  }
  return totale;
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
