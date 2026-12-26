import { documentoEsplicitamenteTest, IvaRevisioneComponent, periodoAnnualeCompleto, periodoTrimestraleCompleto, trattamentoDaNaturaXml } from './iva-revisione';
import { PeriodoFiscaleService } from '../fiscale/periodo-fiscale.service';

describe('classificazione IVA XML', () => {
  it('propone il registro margine soltanto per Natura N5', () => {
    expect(trattamentoDaNaturaXml('N5')).toBe('REGIME_MARGINE');
    expect(trattamentoDaNaturaXml(' n5 ')).toBe('REGIME_MARGINE');
  });

  it('non deduce automaticamente il trattamento da aliquote o Nature non-N5', () => {
    for (const natura of ['N1', 'N2.1', 'N2.2', 'N3.1', 'N3.2', 'N4', 'N6.1', 'N6.9', 'N7', 'ALTRO']) {
      expect(trattamentoDaNaturaXml(natura)).toBe('DA_VERIFICARE');
    }
    expect(trattamentoDaNaturaXml(null)).toBe('DA_VERIFICARE');
    expect(trattamentoDaNaturaXml('')).toBe('DA_VERIFICARE');
  });
});


describe('periodi revisione IVA', () => {
  it('accetta soltanto trimestri solari completi per le simulazioni', () => {
    expect(periodoTrimestraleCompleto('2026-07-01', '2026-09-30')).toBeTrue();
    expect(periodoTrimestraleCompleto('2026-10-01', '2026-12-31')).toBeTrue();
    expect(periodoTrimestraleCompleto('2026-07-02', '2026-09-30')).toBeFalse();
    expect(periodoTrimestraleCompleto('2026-07-01', '2026-10-01')).toBeFalse();
  });

  it('riconosce l’anno intero come sola revisione informativa', () => {
    expect(periodoAnnualeCompleto('2026-01-01', '2026-12-31')).toBeTrue();
    expect(periodoAnnualeCompleto('2026-01-01', '2026-09-30')).toBeFalse();
  });
});

describe('pulizia documenti sintetici', () => {
  it('consente l’azione soltanto per identificativi esplicitamente TEST-', () => {
    expect(documentoEsplicitamenteTest('TEST-IVA-20261226-V1')).toBeTrue();
    expect(documentoEsplicitamenteTest('FT-2026-001')).toBeFalse();
    expect(documentoEsplicitamenteTest(null)).toBeFalse();
  });
});


describe('workspace fiscale trimestrale', () => {
  it('conserva il trimestre selezionato e calcola le date solari corrette', () => {
    const servizio = new PeriodoFiscaleService();
    servizio.imposta('2026-T3');
    expect(servizio.periodo()).toBe('2026-T3');
    expect(servizio.intervallo()).toEqual({
      anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30'
    });
    expect(servizio.etichetta).toBe('T3 2026');
  });

  it('filtra e pagina la coda di revisione senza alterare l’insieme originale', () => {
    const componente = Object.create(IvaRevisioneComponent.prototype) as IvaRevisioneComponent;
    componente.documenti = [
      { documentoId: 1, tipo: 'FATTURA_ACQUISTO', numeroDocumento: 'A-1', dataDocumento: '2026-07-10',
        direzioneSuggerita: 'ACQUISTO', statoRevisione: 'DA_CONFERMARE', ammessaAlMargineDocumentata: false,
        totaleDocumento: 120, totaleImpostaXml: 22, totaleImpostaAttesa: 22, righe: [] },
      { documentoId: 2, tipo: 'FATTURA_VENDITA', numeroDocumento: 'V-2', dataDocumento: '2026-08-10',
        direzioneSuggerita: 'VENDITA', statoRevisione: 'CONFERMATA_STAGING', ammessaAlMargineDocumentata: false,
        totaleDocumento: 240, totaleImpostaXml: 44, totaleImpostaAttesa: 44, righe: [] },
      { documentoId: 3, tipo: 'FATTURA_ACQUISTO', numeroDocumento: 'A-3', dataDocumento: '2026-09-10',
        direzioneSuggerita: 'ACQUISTO', statoRevisione: 'DA_CONFERMARE', ammessaAlMargineDocumentata: false,
        totaleDocumento: 60, totaleImpostaXml: 11, totaleImpostaAttesa: 11, righe: [] }
    ];
    componente.ricerca = '';
    componente.filtroDirezione = 'ACQUISTO';
    componente.filtroStato = 'DA_CONFERMARE';
    componente.pagina = 0;
    componente.dimensionePagina = 1;
    expect(componente.documentiFiltrati.map(d => d.documentoId)).toEqual([3, 1]);
    expect(componente.documentiPaginati.map(d => d.documentoId)).toEqual([3]);
    expect(componente.numeroPagine).toBe(2);
    expect(componente.documenti.length).toBe(3);
  });
});
