import { Auto, Movimento } from '../gestione.service';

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
  /** margine totale / ricavi totali (ponderato), in %. */
  marginePerc: number;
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
  mese: RisultatoPeriodo;
  anno: RisultatoPeriodo;
  azioni: AzionePrioritaria[];
}

const GIORNO = 86_400_000;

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

function risultato(vendite: { ricavo: number; costo: number }[]): RisultatoPeriodo {
  const ricavi = vendite.reduce((s, v) => s + v.ricavo, 0);
  const costi = vendite.reduce((s, v) => s + v.costo, 0);
  const margine = ricavi - costi;
  return {
    vendute: vendite.length, ricavi, costi, margine,
    marginePerc: ricavi > 0 ? Math.round((margine / ricavi) * 1000) / 10 : 0
  };
}

export function calcolaDashboard(
  auto: Auto[], movimenti: Movimento[], vetrine: VetrinaPrezzo[], oggi: Date = new Date()
): DatiDashboard {
  const costoPer = new Map<number, number>();
  for (const m of movimenti) {
    if (m.tipo === 'Costo') costoPer.set(m.veicoloId, (costoPer.get(m.veicoloId) ?? 0) + m.importo);
  }
  const costo = (id: number) => costoPer.get(id) ?? 0;
  const prezzoVetrina = new Map(vetrine.map(v => [v.autoId, v.prezzoVendita]));

  const stock = auto.filter(a => a.stato === 'Disponibile');
  const giorni = (a: Auto) => giorniTra(a.dataAcquisto, oggi);
  const ferme60 = stock.filter(a => giorni(a) > 60);
  const ferme180 = stock.filter(a => giorni(a) > 180);

  const conPrezzo = stock.filter(a => prezzoVetrina.has(a.id) && (prezzoVetrina.get(a.id) ?? 0) > 0);
  const margineAtteso = conPrezzo.reduce((s, a) => s + (prezzoVetrina.get(a.id)! - costo(a.id)), 0);

  // Vendite realizzate (stessa definizione del Report): ricavo di categoria "vendita" − costi totali del veicolo
  const fineOggi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate(), 23, 59, 59, 999);
  const vendite = movimenti
    .filter(m => m.tipo === 'Ricavo' && m.categoria?.toLowerCase() === 'vendita')
    .filter(m => auto.some(a => a.id === m.veicoloId))
    .map(m => ({ data: new Date(m.data), ricavo: m.importo, costo: costo(m.veicoloId) }))
    .filter(v => v.data <= fineOggi);
  const delMese = vendite.filter(v => v.data.getFullYear() === oggi.getFullYear() && v.data.getMonth() === oggi.getMonth());
  const dellAnno = vendite.filter(v => v.data.getFullYear() === oggi.getFullYear());

  // ---- azioni prioritarie ----
  const azioni: AzionePrioritaria[] = [];
  if (ferme180.length) azioni.push({
    id: 'ferme180', livello: 'critico', conteggio: ferme180.length,
    titolo: 'Auto ferme da oltre 180 giorni',
    dettaglio: 'Rivedi prezzo, foto e annuncio, oppure valuta un realizzo.',
    link: ['/admin/inventario'], queryParams: { stato: 'Disponibile', dataAcquistoMax: giorniFa(oggi, 180) }
  });
  if (ferme60.length) azioni.push({
    id: 'ferme60', livello: 'attenzione', conteggio: ferme60.length,
    titolo: 'Auto ferme da oltre 60 giorni',
    dettaglio: 'Comprende anche quelle oltre 180 giorni.',
    link: ['/admin/inventario'], queryParams: { stato: 'Disponibile', dataAcquistoMax: giorniFa(oggi, 60) }
  });
  const sottoCosto = conPrezzo.filter(a => prezzoVetrina.get(a.id)! < costo(a.id));
  if (sottoCosto.length) azioni.push({
    id: 'sotto-costo', livello: 'critico', conteggio: sottoCosto.length,
    titolo: 'Prezzo in vetrina inferiore ai costi',
    dettaglio: 'Margine atteso negativo: controlla prezzo e costi registrati.',
    link: ['/admin/marketing']
  });
  const senzaCosti = stock.filter(a => costo(a.id) <= 0);
  if (senzaCosti.length) azioni.push({
    id: 'senza-costi', livello: 'attenzione', conteggio: senzaCosti.length,
    titolo: 'Disponibili senza costi registrati',
    dettaglio: 'Senza il costo di acquisto margine e valore stock sono sottostimati.',
    link: ['/admin/inventario'], queryParams: { stato: 'Disponibile' }
  });
  const nonPubblicate = stock.filter(a => !prezzoVetrina.has(a.id));
  if (nonPubblicate.length) azioni.push({
    id: 'non-pubblicate', livello: 'info', conteggio: nonPubblicate.length,
    titolo: 'Disponibili non pubblicate in vetrina',
    dettaglio: 'Auto senza annuncio pubblicato sul sito.',
    link: ['/admin/marketing']
  });
  const inPerdita = dellAnno.filter(v => v.ricavo - v.costo < 0);
  if (inPerdita.length) azioni.push({
    id: 'perdita', livello: 'attenzione', conteggio: inPerdita.length,
    titolo: `Vendite in perdita nel ${oggi.getFullYear()}`,
    dettaglio: 'Verifica importi e costi; se corretti, serve capire il motivo.',
    link: ['/admin/report']
  });
  const targhe = new Map<string, number>();
  for (const a of auto) {
    const t = (a.targa ?? '').toUpperCase().replace(/[\s-]/g, '');
    if (t) targhe.set(t, (targhe.get(t) ?? 0) + 1);
  }
  const duplicate = [...targhe.values()].filter(n => n > 1).length;
  const dateFuture = auto.filter(a => new Date(a.dataAcquisto) > fineOggi).length;
  if (duplicate + dateFuture) azioni.push({
    id: 'qualita-dati', livello: 'attenzione', conteggio: duplicate + dateFuture,
    titolo: 'Dati incoerenti nel parco auto',
    dettaglio: `${duplicate} targhe duplicate, ${dateFuture} date di acquisto nel futuro.`,
    link: ['/admin/inventario']
  });
  const ordine: Record<LivelloAzione, number> = { critico: 0, attenzione: 1, info: 2 };
  azioni.sort((a, b) => ordine[a.livello] - ordine[b.livello]);

  return {
    autoInStock: stock.length,
    valoreStock: stock.reduce((s, a) => s + costo(a.id), 0),
    giacenzaMedia: stock.length ? Math.round(stock.reduce((s, a) => s + giorni(a), 0) / stock.length) : 0,
    ferme60: ferme60.length,
    ferme180: ferme180.length,
    margineAtteso,
    autoConPrezzoAtteso: conPrezzo.length,
    mese: risultato(delMese),
    anno: risultato(dellAnno),
    azioni
  };
}
