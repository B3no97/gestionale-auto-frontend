export type RegimeVersamentoTrimestrale = 'OPZIONE_ART7_DPR542' | 'SPECIALE_ART74_COMMA4';

export interface PropostaF24Iva {
  disponibile: boolean;
  trimestre: number;
  anno: number;
  codiceTributo: string | null;
  scadenza: string | null;
  importoBase: number;
  interesseTrimestrale: number;
  totaleProposto: number;
  accontoScomputato: number;
  creditoAccontoEccedente: number;
  regime: RegimeVersamentoTrimestrale;
  tipoVersamento: 'PERIODICO' | 'SALDO_ANNUALE' | 'DIFFERITO' | 'NESSUN_DEBITO';
  nota: string;
}

function arrotondaEuro(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function prossimoGiornoLavorativo(date: Date): Date {
  const result = new Date(date.getTime());
  while (result.getDay() === 0 || result.getDay() === 6) result.setDate(result.getDate() + 1);
  return result;
}

function iso(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

/**
 * Prospetto non vincolante. importoDaVersare è il debito IVA del periodo già
 * al netto del credito IVA precedente e degli scomputi fiscali interni ammessi.
 * Il debito differito viene sommato al periodo in cui viene effettivamente pagato.
 * Per T4 serve il saldo annuale netto prima dell'acconto; l'acconto viene poi
 * sottratto senza applicare interessi su di esso.
 */
export function propostaF24Trimestrale(
  dal: string,
  al: string,
  importoDaVersare: number | null | undefined,
  regime: RegimeVersamentoTrimestrale,
  debitoDifferitoPrecedente = 0,
  saldoAnnualeNettoPrimaAcconto?: number | null,
  accontoVersato = 0
): PropostaF24Iva | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dal) || !/^\d{4}-\d{2}-\d{2}$/.test(al)) return null;
  const start = new Date(dal + 'T12:00:00');
  const end = new Date(al + 'T12:00:00');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const year = start.getFullYear();
  const quarter = Math.floor(start.getMonth() / 3) + 1;
  const firstMonth = (quarter - 1) * 3;
  const expectedStart = new Date(year, firstMonth, 1, 12);
  const expectedEnd = new Date(year, firstMonth + 3, 0, 12);
  if (start.getTime() !== expectedStart.getTime() || end.getTime() !== expectedEnd.getTime()) return null;

  const money = (value: number | null | undefined): number =>
    value == null || !Number.isFinite(value) ? 0 : arrotondaEuro(Math.max(0, value));
  const corrente = money(importoDaVersare);
  const differito = money(debitoDifferitoPrecedente);
  const acconto = money(accontoVersato);

  const saldoAnnuale = saldoAnnualeNettoPrimaAcconto == null || !Number.isFinite(saldoAnnualeNettoPrimaAcconto)
    ? null : money(saldoAnnualeNettoPrimaAcconto);
  const base = regime === 'OPZIONE_ART7_DPR542' && quarter === 4
    ? (saldoAnnuale == null ? null : arrotondaEuro(Math.max(0, saldoAnnuale - acconto)))
    : arrotondaEuro(corrente + differito);
  const accontoScomputato = regime === 'OPZIONE_ART7_DPR542' && quarter === 4 && saldoAnnuale != null
    ? Math.min(acconto, saldoAnnuale) : 0;
  const creditoAccontoEccedente = regime === 'OPZIONE_ART7_DPR542' && quarter === 4 && saldoAnnuale != null
    ? arrotondaEuro(Math.max(0, acconto - saldoAnnuale)) : 0;

  if (regime === 'OPZIONE_ART7_DPR542' && quarter === 4 && base == null) {
    return {
      disponibile: false, trimestre: quarter, anno: year, codiceTributo: null, scadenza: null,
      importoBase: 0, interesseTrimestrale: 0, totaleProposto: 0, accontoScomputato: 0,
      creditoAccontoEccedente: 0, regime, tipoVersamento: 'SALDO_ANNUALE',
      nota: 'Per T4 occorre inserire il saldo IVA annuale netto prima dell’acconto, già riconciliato con i crediti annuali e periodici. Non è corretto usare la sola anteprima del quarto trimestre.'
    };
  }

  const importoBase = base ?? 0;
  if (importoBase <= 0) {
    return {
      disponibile: false, trimestre: quarter, anno: year, codiceTributo: null, scadenza: null,
      importoBase, interesseTrimestrale: 0, totaleProposto: 0,
      accontoScomputato, creditoAccontoEccedente,
      regime, tipoVersamento: 'NESSUN_DEBITO',
      nota: 'Dopo crediti, riporti e acconto non residua IVA a debito: nessun versamento proposto.'
    };
  }

  if (regime === 'OPZIONE_ART7_DPR542' && quarter <= 2 && importoBase <= 100) {
    return {
      disponibile: false, trimestre: quarter, anno: year, codiceTributo: null, scadenza: null,
      importoBase, interesseTrimestrale: 0, totaleProposto: 0, accontoScomputato: 0,
      creditoAccontoEccedente: 0, regime, tipoVersamento: 'DIFFERITO',
      nota: 'Debito non superiore a 100 euro: differito al trimestre successivo. Si cumula al debito del periodo successivo e l’1% si calcola una sola volta sull’importo complessivo effettivamente dovuto quando viene versato; in ogni caso il debito deve essere versato entro il 16 novembre.'
    };
  }

  let codiceTributo: string;
  let scadenza: Date;
  let interesse = 0;
  let tipoVersamento: PropostaF24Iva['tipoVersamento'] = 'PERIODICO';
  let nota: string;

  if (regime === 'OPZIONE_ART7_DPR542' && quarter === 4) {
    codiceTributo = '6099';
    scadenza = prossimoGiornoLavorativo(new Date(year + 1, 2, 16, 12));
    interesse = arrotondaEuro(importoBase * 0.01);
    tipoVersamento = 'SALDO_ANNUALE';
    nota = 'Saldo IVA annuale: il debito annuale è già al netto dei crediti e dell’acconto versato. L’1% si applica al saldo IVA effettivamente ancora dovuto, non all’acconto; codice 6099. Non usare 6034 per il trimestrale per opzione.';
  } else {
    codiceTributo = quarter === 1 ? '6031' : quarter === 2 ? '6032' : quarter === 3 ? '6033' : '6034';
    const dueMonth = quarter === 1 ? 4 : quarter === 2 ? 7 : quarter === 3 ? 10 : 1;
    const dueYear = quarter === 4 ? year + 1 : year;
    const dueDay = quarter === 2 ? 20 : 16;
    scadenza = prossimoGiornoLavorativo(new Date(dueYear, dueMonth, dueDay, 12));
    if (regime === 'OPZIONE_ART7_DPR542') {
      interesse = arrotondaEuro(importoBase * 0.01);
      nota = 'IVA periodica netta del trimestre, già al netto del credito precedente e degli scomputi interni ammessi, più eventuale debito differito: maggiorazione 1% calcolata sulla base netta. Interesse incorporato nella stessa riga F24 e nel codice del trimestre.';
    } else {
      nota = 'Regime speciale ex art. 74, comma 4: nessuna maggiorazione dell’1%. Verificare che l’attività rientri effettivamente nella fattispecie speciale.';
    }
  }

  return {
    disponibile: true, trimestre: quarter, anno: year, codiceTributo, scadenza: iso(scadenza),
    importoBase, interesseTrimestrale: interesse, totaleProposto: arrotondaEuro(importoBase + interesse),
    accontoScomputato, creditoAccontoEccedente,
    regime, tipoVersamento, nota
  };
}

export interface PropostaAccontoIva {
  disponibile: boolean;
  codiceTributo: '6035';
  scadenza: string;
  importoBase: number;
  interesseTrimestrale: 0;
  totaleProposto: number;
  nota: string;
}

/** Acconto trimestrale: codice 6035, soglia minima 103,29 euro, senza 1%. */
export function propostaAccontoIva(importo: number, anno: number): PropostaAccontoIva | null {
  if (!Number.isInteger(anno) || anno < 2000 || anno > 2100 || !Number.isFinite(importo) || importo < 0) return null;
  const amount = arrotondaEuro(importo);
  const due = prossimoGiornoLavorativo(new Date(anno, 11, 27, 12));
  return {
    disponibile: amount >= 103.29,
    codiceTributo: '6035',
    scadenza: iso(due),
    importoBase: amount,
    interesseTrimestrale: 0,
    totaleProposto: amount >= 103.29 ? amount : 0,
    nota: amount >= 103.29
      ? 'Acconto IVA trimestrale codice 6035, senza maggiorazione dell’1%. Sarà scomputato dal saldo annuale.'
      : 'Acconto inferiore a 103,29 euro: il versamento non è dovuto.'
  };
}
