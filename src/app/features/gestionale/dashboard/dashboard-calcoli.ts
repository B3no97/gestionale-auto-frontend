import { Auto } from '../gestione.service';
import { Periodo, PERIODO_VUOTO, RiepilogoEconomico } from '../economia.models';

export interface VetrinaPrezzo { autoId: number; prezzoVendita: number; }

export type LivelloAzione = 'critico' | 'attenzione' | 'info';

export interface AzionePrioritaria {
  id: string;
  livello: LivelloAzione;
  titolo: string;
  dettaglio: string;
  conteggio: number;
  link: string[];
  queryParams?: Record<string, string>;
}

export interface RisultatoPeriodo {
  vendute: number;
  ricavi: number;
  costi: number;
  margine: number;
  /** margine totale / ricavi totali (ponderato), in %; null senza ricavi. */
  marginePerc: number | null;
  senzaMargine: number;
}

export interface DatiDashboard {
  autoInStock: number;
  valoreStock: number;
  giacenzaMedia: number;
  ferme60: number;
  ferme180: number;
  /** Margine atteso = prezzo in vetrina − costi registrati, solo auto disponibili con annuncio pubblicato. */
  margineAtteso: number;
  autoConPrezzoAtteso: number;
  revisioniScadute: number;
  revisioniEntro30: number;
  mese: RisultatoPeriodo;
  anno: RisultatoPeriodo;
  azioni: AzionePrioritaria[];
}

const GIORNO = 86_400_000;

export type FiltroRevisione = 'scadute' | 'in-scadenza';

export function revisioneCorrisponde(
  stato: string, dataScadenza: string | null | undefined, filtro: FiltroRevisione,
  oggi: Date = new Date(), entroGiorni = 30
): boolean {
  if (stato !== 'Disponibile' || !dataScadenza) return false;
  const data = new Date(dataScadenza + 'T00:00:00');
  if (Number.isNaN(data.getTime())) return false;
  const inizio = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
  if (filtro === 'scadute') return data < inizio;
  const fine = new Date(inizio);
  fine.setDate(fine.getDate() + entroGiorni);
  return data >= inizio && data <= fine;
}

export function giorniTra(da: string | Date, a: Date): number {
  return Math.floor((a.getTime() - new Date(da).getTime()) / GIORNO);
}

function isoData(d: Date): string {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), g = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${g}`;
}

function giorniFa(oggi: Date, n: number): string {
  return isoData(new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate() - n));
}

function risultato(p: Periodo = PERIODO_VUOTO): RisultatoPeriodo {
  return {
    vendute: p.vendute, ricavi: p.ricavi, costi: p.costi, margine: p.margine,
    marginePerc: p.marginalita, senzaMargine: p.venditeSenzaMargine
  };
}

export function calcolaDashboard(
  auto: Auto[], economia: RiepilogoEconomico, vetrine: VetrinaPrezzo[], oggi: Date = new Date()
): DatiDashboard {
  const per = new Map(economia.veicoli.map(v => [v.veicoloId, v] as const));
  const prezzoVetrina = new Map(vetrine.map(v => [v.autoId, v.prezzoVendita]));

  const stock = auto.filter(a => a.stato === 'Disponibile' && per.get(a.id)?.inStock);
  const giorni = (a: Auto) => per.get(a.id)!.giorni;
  const ferme60 = stock.filter(a => giorni(a) > 60);
  const ferme180 = stock.filter(a => giorni(a) > 180);
  const fineOggi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate(), 23, 59, 59, 999);
  const inizioOggi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
  const revisioniScadute = auto.filter(a =>
    revisioneCorrisponde(a.stato, a.dataScadenzaRevisione, 'scadute', oggi)).length;
  const revisioniEntro30 = auto.filter(a =>
    revisioneCorrisponde(a.stato, a.dataScadenzaRevisione, 'in-scadenza', oggi, 30)).length;
  const chiaveMese = `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, '0')}`;

  // ---- azioni prioritarie ----
  const azioni: AzionePrioritaria[] = [];
  if (ferme180.length) azioni.push({
    id: 'ferme180', livello: 'critico', conteggio: ferme180.length,
    titolo: 'Auto ferme da oltre 180 giorni',
    dettaglio: 'Rivedi prezzo, foto e annuncio, oppure valuta un realizzo.',
    link: ['/admin/inventario'], queryParams: { stato: 'Disponibile', dataAcquistoMax: giorniFa(oggi, 181) }
  });
  const sottoCosto = stock.filter(a => prezzoVetrina.has(a.id) && (per.get(a.id)!.margineAtteso ?? 0) < 0);
  if (sottoCosto.length) azioni.push({
    id: 'sotto-costo', livello: 'critico', conteggio: sottoCosto.length,
    titolo: 'Prezzo in vetrina inferiore ai costi',
    dettaglio: 'Margine atteso negativo: controlla prezzo e costi registrati.',
    link: ['/admin/marketing'], queryParams: { filtro: 'sotto-costo' }
  });
  const nonPubblicate = stock.filter(a => !prezzoVetrina.has(a.id));
  if (nonPubblicate.length) azioni.push({
    id: 'non-pubblicate', livello: 'info', conteggio: nonPubblicate.length,
    titolo: 'Disponibili non pubblicate in vetrina',
    dettaglio: 'Auto senza annuncio pubblicato sul sito.',
    link: ['/admin/marketing'], queryParams: { filtro: 'non-pubblicate' }
  });
  const idsAuto = new Set(auto.map(a => a.id));
  const inPerdita = economia.veicoli.filter(v =>
    idsAuto.has(v.veicoloId) && v.prezzoVendita !== null &&
    v.dataVendita?.startsWith(String(oggi.getFullYear())) && (v.margineRealizzato ?? 0) < 0);
  if (inPerdita.length) azioni.push({
    id: 'perdita', livello: 'attenzione', conteggio: inPerdita.length,
    titolo: `Vendite in perdita nel ${oggi.getFullYear()}`,
    dettaglio: 'Verifica importi e costi; se corretti, serve capire il motivo.',
    link: ['/admin/report'], queryParams: { filtro: 'perdite-anno' }
  });
  const autoPerTarga = new Map<string, Auto[]>();
  for (const a of auto) {
    const t = (a.targa ?? '').toUpperCase().replace(/[\s-]/g, '');
    if (t) autoPerTarga.set(t, [...(autoPerTarga.get(t) ?? []), a]);
  }
  const idsTargheDuplicate = new Set(
    [...autoPerTarga.values()].filter(gruppo => gruppo.length > 1).flatMap(gruppo => gruppo.map(a => a.id))
  );
  const idsDateFuture = new Set(auto
    .filter(a => new Date(a.dataAcquisto + 'T00:00:00') > fineOggi)
    .map(a => a.id));
  const idsQualitaDati = new Set([...idsTargheDuplicate, ...idsDateFuture]);
  const duplicate = idsTargheDuplicate.size;
  const dateFuture = idsDateFuture.size;
  if (idsQualitaDati.size) azioni.push({
    id: 'qualita-dati', livello: 'attenzione', conteggio: idsQualitaDati.size,
    titolo: 'Dati incoerenti nel parco auto',
    dettaglio: `${duplicate} veicoli con targa duplicata, ${dateFuture} con data di acquisto futura.`,
    link: ['/admin/inventario'], queryParams: { qualitaDati: 'true' }
  });
  const veicoliEconomiciDaVerificare = new Map<number, string>();
  for (const anomalia of economia.anomalie) {
    if (!idsAuto.has(anomalia.veicoloId)) continue;
    veicoliEconomiciDaVerificare.set(
      anomalia.veicoloId,
      anomalia.targa ?? `veicolo ${anomalia.veicoloId}`
    );
  }
  for (const autoSenzaCosto of stock.filter(a => per.get(a.id)!.costoAcquisto <= 0)) {
    veicoliEconomiciDaVerificare.set(autoSenzaCosto.id, autoSenzaCosto.targa || `veicolo ${autoSenzaCosto.id}`);
  }
  const daVerificare = [...veicoliEconomiciDaVerificare.values()];
  if (daVerificare.length) azioni.push({
    id: 'anomalie-economiche', livello: 'attenzione', conteggio: daVerificare.length,
    titolo: 'Dati economici da verificare',
    dettaglio: daVerificare.slice(0, 10).join(', ') + (daVerificare.length > 10 ? '…' : ''),
    link: ['/admin/inventario'], queryParams: { stato: 'verificare' }
  });
  const ordine: Record<LivelloAzione, number> = { critico: 0, attenzione: 1, info: 2 };
  azioni.sort((a, b) => ordine[a.livello] - ordine[b.livello]);

  return {
    autoInStock: economia.totali.veicoliInStock,
    valoreStock: economia.totali.capitaleImmobilizzato,
    giacenzaMedia: stock.length ? Math.round(stock.reduce((s, a) => s + giorni(a), 0) / stock.length) : 0,
    ferme60: ferme60.length,
    ferme180: ferme180.length,
    margineAtteso: economia.totali.margineAtteso,
    autoConPrezzoAtteso: economia.totali.autoConPrezzoAtteso,
    revisioniScadute,
    revisioniEntro30,
    mese: risultato(economia.mesi[chiaveMese]),
    anno: risultato(economia.anni[String(oggi.getFullYear())]),
    azioni
  };
}
