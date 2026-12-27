export type RegimeVersamentoTrimestrale = 'DA_CONFERMARE' | 'OPZIONE_ART7_DPR542' | 'SPECIALE_ART74_COMMA4';

export interface PropostaF24Iva {
  disponibile: boolean;
  trimestre: number;
  anno: number;
  codiceTributo: string | null;
  scadenza: string | null;
  importoBase: number;
  interesseTrimestrale: number;
  totaleProposto: number;
  regime: RegimeVersamentoTrimestrale;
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
 * Predisposizione non vincolante F24. Non crea movimenti, non valida versamenti
 * e non sostituisce la verifica del regime trimestrale e del calendario annuale.
 */
export function propostaF24Trimestrale(
  dal: string, al: string, importoDaVersare: number | null | undefined,
  regime: RegimeVersamentoTrimestrale, debitoDifferitoPrecedente = 0
): PropostaF24Iva | null {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(dal) || !/^\\d{4}-\\d{2}-\\d{2}$/.test(al)) return null;
  const start = new Date(dal + 'T12:00:00');
  const end = new Date(al + 'T12:00:00');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const year = start.getFullYear();
  const quarter = Math.floor(start.getMonth() / 3) + 1;
  const firstMonth = (quarter - 1) * 3;
  const expectedStart = new Date(year, firstMonth, 1, 12);
  const expectedEnd = new Date(year, firstMonth + 3, 0, 12);
  if (start.getTime() !== expectedStart.getTime() || end.getTime() !== expectedEnd.getTime()) return null;

  const currentAmount = importoDaVersare == null || !Number.isFinite(importoDaVersare)
    ? 0 : arrotondaEuro(Math.max(0, importoDaVersare));
  const carried = Number.isFinite(debitoDifferitoPrecedente) ? arrotondaEuro(Math.max(0, debitoDifferitoPrecedente)) : 0;
  const amount = arrotondaEuro(currentAmount + carried);
  if (regime === 'DA_CONFERMARE') return {
    disponibile: false, trimestre: quarter, anno: year, codiceTributo: null, scadenza: null,
    importoBase: amount, interesseTrimestrale: 0, totaleProposto: amount, regime,
    nota: 'Prima di proporre codice e scadenza, il commercialista deve confermare se la periodicità trimestrale deriva dall’opzione ex art. 7 DPR 542/1999 o da un regime speciale ex art. 74, comma 4, DPR 633/1972.'
  };
  if (regime === 'OPZIONE_ART7_DPR542' && quarter <= 2 && amount > 0 && amount <= 100) return {
    disponibile: false, trimestre: quarter, anno: year, codiceTributo: null, scadenza: null,
    importoBase: amount, interesseTrimestrale: 0, totaleProposto: amount, regime,
    nota: 'Debito non superiore a 100 euro: il versamento è differito al trimestre successivo e comunque entro il 16 novembre. Il prospetto non emette F24; riportare questo importo nel campo debito differito del trimestre successivo.'
  };
  if (amount <= 0) return {
    disponibile: false, trimestre: quarter, anno: year, codiceTributo: null, scadenza: null,
    importoBase: 0, interesseTrimestrale: 0, totaleProposto: 0, regime,
    nota: 'Nessun debito IVA positivo: non è proposto un versamento F24.'
  };

  let code: string;
  let due: Date;
  let interestRate = 0;
  let note: string;
  if (regime === 'OPZIONE_ART7_DPR542' && quarter === 4) {
    code = '6099';
    due = prossimoGiornoLavorativo(new Date(year + 1, 2, 16, 12));
    note = 'Il quarto trimestre confluisce nel saldo IVA annuale: il codice 6099 e il termine annuale vanno verificati con dichiarazione IVA e calendario dell’anno. Eventuali interessi di rateazione/ritardo non sono calcolati qui.';
  } else {
    code = quarter === 1 ? '6031' : quarter === 2 ? '6032' : quarter === 3 ? '6033' : '6034';
    const dueMonth = quarter === 1 ? 4 : quarter === 2 ? 7 : quarter === 3 ? 10 : 1;
    const dueYear = quarter === 4 ? year + 1 : year;
    const dueDay = quarter === 2 ? 20 : quarter === 4 ? 16 : 16;
    due = prossimoGiornoLavorativo(new Date(dueYear, dueMonth, dueDay, 12));
    if (regime === 'OPZIONE_ART7_DPR542' && quarter <= 3) {
      interestRate = 0.01;
      note = 'Importo maggiorato dell’1% per la liquidazione trimestrale per opzione ex art. 7 DPR 542/1999. Verificare requisiti, opzione esercitata e calendario ufficiale.';
    } else {
      note = 'Codice/scadenza riferiti al regime speciale trimestrale ex art. 74, comma 4, DPR 633/1972. Non applicare automaticamente al commerciante di veicoli usati: verificare l’effettiva appartenenza alla fattispecie speciale.';
    }
  }
  const interest = arrotondaEuro(amount * interestRate);
  return {
    disponibile: true, trimestre: quarter, anno: year, codiceTributo: code, scadenza: iso(due),
    importoBase: amount, interesseTrimestrale: interest, totaleProposto: arrotondaEuro(amount + interest),
    regime, nota: note
  };
}
