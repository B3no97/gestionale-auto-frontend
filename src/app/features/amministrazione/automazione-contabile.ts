export type StatoAutomazione = 'IN_ATTESA' | 'BOZZA_GENERATA' | 'CONTABILIZZATA' | 'DA_VERIFICARE';

export function nomeStatoAutomazione(stato: StatoAutomazione): string {
  switch (stato) {
    case 'IN_ATTESA': return 'In attesa';
    case 'BOZZA_GENERATA': return 'Bozza generata';
    case 'CONTABILIZZATA': return 'Contabilizzato';
    case 'DA_VERIFICARE': return 'Da verificare';
  }
}

export function puoRiprovareAutomazione(stato: StatoAutomazione, retryConsentito: boolean): boolean {
  return stato === 'DA_VERIFICARE' && retryConsentito;
}
