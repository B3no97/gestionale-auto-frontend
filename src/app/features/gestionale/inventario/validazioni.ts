/** Regole di validazione dei dati veicolo (funzioni pure, testabili). */

export interface DatiVendita {
  prezzoAcquisto: number | null;
  spese: number | null;
  prezzoVendita: number | null;
}

export function normalizzaTarga(targa: string | null | undefined): string {
  return (targa ?? '').toUpperCase().replace(/[\s-]/g, '');
}

/** Targa italiana moderna (AB123CD). Altri formati sono ammessi ma generano un avviso. */
export function targaFormatoItaliano(targa: string | null | undefined): boolean {
  return /^[A-Z]{2}\d{3}[A-Z]{2}$/.test(normalizzaTarga(targa));
}

export function targaDuplicata(
  targa: string | null | undefined,
  lista: ReadonlyArray<{ id: number; targa: string }>,
  escludiId?: number | null
): boolean {
  const t = normalizzaTarga(targa);
  if (!t) return false;
  return lista.some(a => a.id !== escludiId && normalizzaTarga(a.targa) === t);
}

function comeData(v: unknown): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v as string);
  return isNaN(d.getTime()) ? null : d;
}

export function dataFutura(v: unknown, oggi: Date = new Date()): boolean {
  const d = comeData(v);
  if (!d) return false;
  const fineOggi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate(), 23, 59, 59, 999);
  return d.getTime() > fineOggi.getTime();
}

export function dataPrecedente(a: unknown, b: unknown): boolean {
  const da = comeData(a), db = comeData(b);
  if (!da || !db) return false;
  const g = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return g(da) < g(db);
}

/** Errori bloccanti della vendita. */
export function erroriVendita(d: DatiVendita, dataVendita: unknown, dataAcquisto: unknown): string[] {
  const e: string[] = [];
  if (!d.prezzoVendita || d.prezzoVendita <= 0) e.push('Il prezzo di vendita deve essere maggiore di zero.');
  if (!d.prezzoAcquisto || d.prezzoAcquisto <= 0) e.push('Il prezzo di acquisto deve essere maggiore di zero.');
  if (dataFutura(dataVendita)) e.push('La data di vendita non può essere nel futuro.');
  if (dataPrecedente(dataVendita, dataAcquisto)) e.push("La data di vendita non può precedere la data di acquisto.");
  return e;
}

/** Anomalie non bloccanti: richiedono conferma esplicita. */
export function avvisiVendita(d: DatiVendita): string[] {
  const w: string[] = [];
  const costo = (d.prezzoAcquisto ?? 0) + (d.spese ?? 0);
  const ricavo = d.prezzoVendita ?? 0;
  if (ricavo > 0 && costo > 0) {
    const margine = ricavo - costo;
    if (margine < 0) w.push(`Vendita in perdita: margine di € ${Math.round(margine)}.`);
    else if (margine / ricavo > 0.4) w.push(`Margine molto alto (${Math.round((margine / ricavo) * 100)}% del prezzo di vendita): controlla gli importi.`);
    if (ricavo > costo * 3) w.push('Il prezzo di vendita è oltre il triplo del costo: possibile errore di importo.');
  }
  return w;
}
