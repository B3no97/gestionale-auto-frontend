export type StatoAutomazione = 'IN_ATTESA' | 'BOZZA_GENERATA' | 'CONTABILIZZATA' | 'DA_VERIFICARE';

/** Contratto allineato al DTO backend AutomazioneContabileView. */
export interface AutomazioneContabileView {
  stato: StatoAutomazione;
  motivazione: string | null;
  primaNotaId: number | null;
  causaleId: number | null;
  codiceCausale: string | null;
  autocontabilizzazioneRichiesta: boolean;
  autocontabilizzata: boolean;
  retryConsentito: boolean;
}

export function nomeStatoAutomazione(stato: StatoAutomazione): string {
  switch (stato) {
    case 'IN_ATTESA': return 'In attesa';
    case 'BOZZA_GENERATA': return 'Bozza generata';
    case 'CONTABILIZZATA': return 'Contabilizzato';
    case 'DA_VERIFICARE': return 'Da verificare';
  }
}

export function puoRiprovareAutomazione(view: Pick<AutomazioneContabileView, 'stato' | 'retryConsentito' | 'autocontabilizzata'>): boolean {
  return view.stato === 'DA_VERIFICARE' && view.retryConsentito && !view.autocontabilizzata;
}
