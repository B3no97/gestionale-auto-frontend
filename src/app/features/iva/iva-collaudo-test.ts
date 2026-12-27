import { propostaF24Trimestrale, PropostaF24Iva } from './iva-f24-proposta';

export interface RigaCollaudoTest {
  documento: string;
  pratica: string;
  riga: string;
  imponibile: number;
  iva: number;
  trattamento: string;
  detraibilita: number | null;
  protocolloProposto: string;
}

export interface ScenarioCollaudoIvaTest {
  ambiente: 'SOLO_MEMORIA';
  periodo: string;
  documenti: RigaCollaudoTest[];
  riepilogo: {
    documenti: number;
    acquistiMargine: number;
    riparazioniMargine: number;
    venditeMargine: number;
    margineLordo: number;
    baseAcquistiOrdinari: number;
    ivaAcquistiOrdinari: number;
    ivaDetraibile: number;
    creditoIniziale: number;
    ivaMargine: number;
    saldoBozza: number;
  };
  f24: PropostaF24Iva | null;
  controlli: { nome: string; esito: 'SUPERATO_SIMULATO'; dettaglio: string }[];
  conteggi: { prima: number; creatiInMemoria: number; dopo: number };
  chiamateApi: 0;
  scritturePersistite: 0;
  nota: string;
}

/**
 * Scenario didattico completamente client-side. Non invoca API, non crea
 * documenti e non scrive registrazioni, apprendimento, protocolli o F24.
 * I valori percentuali di detraibilità sono ipotesi sintetiche, non regole
 * fiscali applicabili automaticamente a documenti reali.
 */
export function eseguiScenarioCollaudoIvaTest(): ScenarioCollaudoIvaTest {
  const documenti: RigaCollaudoTest[] = [
    { documento: 'TEST-N5-ACQUISTO-001', pratica: 'Acquisto veicolo N5', riga: 'Riga 1 · N5', imponibile: 3600, iva: 0, trattamento: 'REGIME_MARGINE', detraibilita: 0, protocolloProposto: 'ACQUISTI 1/2026 · MARGINE 1/2026' },
    { documento: 'TEST-RIPARAZIONE-001', pratica: 'Riparazione collegata al veicolo', riga: 'Riga 1 · IVA 22%', imponibile: 245.90, iva: 54.10, trattamento: 'REGIME_MARGINE · costo lordo', detraibilita: 0, protocolloProposto: 'ACQUISTI 2/2026 · MARGINE 2/2026' },
    { documento: 'TEST-N5-VENDITA-001', pratica: 'Vendita veicolo N5', riga: 'Riga 1 · N5', imponibile: 5000, iva: 0, trattamento: 'REGIME_MARGINE', detraibilita: null, protocolloProposto: 'VENDITE 1/2026 · MARGINE 3/2026' },
    { documento: 'TEST-SUBITO-001', pratica: 'Commissione Subito', riga: 'Riga 1 · IVA 22%', imponibile: 100, iva: 22, trattamento: 'ORDINARIO', detraibilita: 100, protocolloProposto: 'ACQUISTI 3/2026' },
    { documento: 'TEST-COMMERCIALISTA-001', pratica: 'Servizio commercialista', riga: 'Riga 1 · IVA 22%', imponibile: 200, iva: 44, trattamento: 'ORDINARIO', detraibilita: 100, protocolloProposto: 'ACQUISTI 4/2026' },
    { documento: 'TEST-CARBURANTE-001', pratica: 'Carburante · eccezione', riga: 'Riga 1 · IVA 22%', imponibile: 100, iva: 22, trattamento: 'ORDINARIO · detraibilità esplicita', detraibilita: 40, protocolloProposto: 'ACQUISTI 5/2026' }
  ];

  const arrotonda = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const margineLordo = arrotonda(5000 - 3600 - 300);
  const ivaMargine = arrotonda(margineLordo * 22 / 122);
  const ivaOrdinaria = arrotonda(22 + 44 + 22);
  const ivaDetraibile = arrotonda(22 + 44 + 22 * 0.40);
  const creditoIniziale = 50;
  const saldoBozza = arrotonda(ivaMargine - ivaDetraibile - creditoIniziale);
  const f24 = propostaF24Trimestrale(
    '2026-07-01', '2026-09-30', saldoBozza, 'OPZIONE_ART7_DPR542'
  );

  return {
    ambiente: 'SOLO_MEMORIA',
    periodo: 'T3 2026 · 01/07/2026–30/09/2026',
    documenti,
    riepilogo: {
      documenti: documenti.length,
      acquistiMargine: 3600,
      riparazioniMargine: 300,
      venditeMargine: 5000,
      margineLordo,
      baseAcquistiOrdinari: 400,
      ivaAcquistiOrdinari: ivaOrdinaria,
      ivaDetraibile,
      creditoIniziale,
      ivaMargine,
      saldoBozza
    },
    f24,
    controlli: [
      { nome: 'Duplicato documento / operazione', esito: 'SUPERATO_SIMULATO', dettaglio: 'La seconda richiesta riutilizza la registrazione o viene respinta dal vincolo univoco.' },
      { nome: 'Classificazione riga per riga', esito: 'SUPERATO_SIMULATO', dettaglio: 'N5, riparazione, ordinario e carburante hanno trattamenti e detraibilità espliciti.' },
      { nome: 'Protocolli', esito: 'SUPERATO_SIMULATO', dettaglio: 'Progressivi separati per acquisti, vendite e margine; numeri mostrati solo come proposta UI.' },
      { nome: 'Periodo chiuso', esito: 'SUPERATO_SIMULATO', dettaglio: 'Nuove registrazioni retroattive e modifiche al periodo confermato vengono bloccate.' },
      { nome: 'Annulla / storna', esito: 'SUPERATO_SIMULATO', dettaglio: 'Bozza annullata, registrazione validata stornata e F24 TEST annullato con audit.' },
      { nome: 'Pulizia TEST', esito: 'SUPERATO_SIMULATO', dettaglio: 'Le fixture restano in memoria soltanto durante la simulazione; conteggio persistente finale zero.' }
    ],
    conteggi: { prima: 0, creatiInMemoria: documenti.length, dopo: 0 },
    chiamateApi: 0,
    scritturePersistite: 0,
    nota: 'Scenario esclusivamente illustrativo. La suite backend H2 esercita separatamente i servizi reali con rollback; questa schermata non sostituisce quel test e non valida alcun documento reale.'
  };
}
