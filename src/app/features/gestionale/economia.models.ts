/** Risultati di /api/economia: le formule stanno solo nel backend. null = non calcolabile. */
export interface VeicoloEconomia {
  veicoloId: number;
  targa: string;
  venduto: boolean;
  inStock: boolean;
  giorni: number;
  costoAcquisto: number;
  costiAccessori: number;
  costoTotale: number;
  totaleRicavi: number;
  altriRicavi: number;
  prezzoVendita: number | null;
  dataVendita: string | null;
  margineRealizzato: number | null;
  marginalita: number | null;
  roi: number | null;
  prezzoVetrina: number | null;
  margineAtteso: number | null;
  marginalitaAttesa: number | null;
  roiAtteso: number | null;
  costoImmobilizzo: number | null;
}

export interface Periodo {
  vendute: number;
  venditeSenzaMargine: number;
  ricavi: number;
  costi: number;
  margine: number;
  marginalita: number | null;
}

export interface Anomalia { veicoloId: number; targa: string | null; codice: string; messaggio: string; }

export interface RiepilogoEconomico {
  veicoli: VeicoloEconomia[];
  totali: {
    veicoliInStock: number;
    capitaleImmobilizzato: number;
    margineAtteso: number;
    autoConPrezzoAtteso: number;
    realizzato: Periodo;
  };
  mesi: Record<string, Periodo>;
  trimestri: Record<string, Periodo>;
  anni: Record<string, Periodo>;
  anomalie: Anomalia[];
}

export interface Simulazione {
  acquistoRegistrato: boolean;
  costoTotale: number;
  margineLordo: number | null;
  marginalita: number | null;
  roi: number | null;
}

export interface Combinato {
  costoTotale: number;
  ricavi: number;
  margineLordo: number | null;
  marginalita: number | null;
  roi: number | null;
}

export const PERIODO_VUOTO: Periodo =
  { vendute: 0, venditeSenzaMargine: 0, ricavi: 0, costi: 0, margine: 0, marginalita: null };

/** Data locale nel formato del backend (toISOString sposterebbe il giorno). */
export function dataIso(v: Date | string): string {
  if (typeof v === 'string') return v.slice(0, 10);
  const m = String(v.getMonth() + 1).padStart(2, '0'), g = String(v.getDate()).padStart(2, '0');
  return `${v.getFullYear()}-${m}-${g}`;
}
