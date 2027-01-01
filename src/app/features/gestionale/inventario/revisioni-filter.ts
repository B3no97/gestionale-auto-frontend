export type FiltroRevisione = 'scadute' | 'in-scadenza';

export interface FiltroRevisioneUrl {
  revisione: FiltroRevisione | null;
  entroGiorni: number;
}

/** Legge il filtro di revisione dalla query string; finestra predefinita coerente con la Panoramica. */
export function leggiFiltroRevisione(queryParamMap: { get(name: string): string | null }): FiltroRevisioneUrl {
  const valore = queryParamMap.get('revisione');
  const revisione = valore === 'scadute' || valore === 'in-scadenza' ? valore : null;
  const giorni = Number(queryParamMap.get('entroGiorni'));
  const entroGiorni = Number.isInteger(giorni) && giorni >= 1 && giorni <= 365 ? giorni : 30;
  return { revisione, entroGiorni };
}

/** Rimuove entrambi i parametri del filtro, preservando gli altri parametri della pagina. */
export function parametriRimozioneFiltroRevisione(): { revisione: null; entroGiorni: null } {
  return { revisione: null, entroGiorni: null };
}
