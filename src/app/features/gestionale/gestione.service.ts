import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { comprimiImmagine } from './comprimi-immagine';
import { environment } from '../../../environments/environment';

import { Combinato, RiepilogoEconomico, Simulazione, VeicoloEconomia } from './economia.models';

export interface Auto {
  id: number;
  tipoVeicolo: string;
  marca: string;
  modello: string;
  targa: string;
  annoImmatricolazione: number;
  carburante: string;
  chilometraggio: number;
  potenzaKw: number;  
  cilindrataCc: number;
  cambio: string;
  dataAcquisto: string;
  dataScadenzaRevisione?: string | null;
  stato: 'Disponibile' | 'Venduta';
}

export interface Movimento {
  id?: number;
  veicoloId: number;
  veicoloTarga: string;
  tipo: 'Costo' | 'Ricavo';
  categoria: string;
  descrizione: string;
  data: string;
  importo: number;
}

/** Categoria di un annuncio in vetrina (stesso enum del backend). */
export type Categoria = 'AUTO' | 'MOTO' | 'CERCHI_IN_LEGA' | 'ALTRO';

export const CATEGORIE: { value: Categoria; label: string }[] = [
  { value: 'AUTO', label: 'Auto' },
  { value: 'MOTO', label: 'Moto' },
  { value: 'CERCHI_IN_LEGA', label: 'Cerchi in lega' },
  { value: 'ALTRO', label: 'Altro' }
];

export interface AutoVetrina {
  autoId: number;
  descrizione: string;
  prezzoVendita: number;
  immaginePrincipale: string;
  /** Se omessa, il backend assegna Auto a un nuovo annuncio e lascia invariata quella di uno esistente */
  categoria?: Categoria;
}

export interface AutoVetrinaImmagine {
  id?: number;
  autoId: number;
  urlImmagine: string;
  ordine: number;
  nomeFile?: string;
  dimensioneBytes?: number;
}

export interface VetrinaCompleta {
  autoId: number;
  descrizione: string;
  prezzoVendita: number;
  immaginePrincipale: string;
  dataPubblicazione: string;
  dataModifica: string;
  pubblicata: boolean;
  categoria?: Categoria;
  immagini: AutoVetrinaImmagine[];
}

export interface TransazionePermuta {
  id: number;
  autoVendutaId: number;
  autoRicevutaId: number;
  movimentoVenditaId: number;
  dataTransazione: string;
  prezzoVendita: number;
}

@Injectable({ providedIn: 'root' })
export class GestioneService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  
  autoList = signal<Auto[]>([]);
  movimenti = signal<Movimento[]>([]);

  private transazioniPermutaSignal = signal<TransazionePermuta[]>([]);
  transazioniPermuta = this.transazioniPermutaSignal.asReadonly();

  constructor() {
    this.loadAuto();
    this.loadMovimenti();
    this.loadTransazioniPermuta(); 
  }

  // ========== METODI API AUTO (AIVEN) ==========

  /**
   * @param lanciaErrore se true un errore di rete/server viene rilanciato invece di restituire una lista vuota,
   *                     così la pagina può distinguere "errore" da "nessun dato".
   */
  async loadAuto(lanciaErrore = false): Promise<Auto[]> {
    try {
      const autos = await firstValueFrom(this.http.get<Auto[]>(`${this.apiUrl}/auto`));
      this.autoList.set(autos);
      return autos;
    } catch (error) {
      console.error('Errore caricamento auto:', error);
      if (lanciaErrore) throw error;
      return [];
    }
  }

  async addAuto(auto: Omit<Auto, 'id'>) {
    try {
      const newAuto = await firstValueFrom(this.http.post<Auto>(`${this.apiUrl}/auto`, auto));
      this.autoList.update(list => [...list, newAuto]);
      await this.loadEconomia();
      return newAuto;
    } catch (error) {
      console.error('Errore aggiunta auto:', error);
      throw error;
    }
  }

  async updateAuto(auto: Auto) {
    try {
      const updatedAuto = await firstValueFrom(
        this.http.put<Auto>(`${this.apiUrl}/auto/${auto.id}`, auto)
      );
      this.autoList.update(list => list.map(a => a.id === auto.id ? updatedAuto : a));
      await this.loadEconomia();
      return updatedAuto;
    } catch (error) {
      console.error('Errore aggiornamento auto:', error);
      throw error;
    }
  }

  async deleteAuto(id: number) {
    try {
      await firstValueFrom(this.http.delete(`${this.apiUrl}/auto/${id}`));
      this.autoList.update(list => list.filter(a => a.id !== id));
      await this.loadMovimenti();
    } catch (error) {
      console.error('Errore eliminazione auto:', error);
      throw error;
    }
  }

  // ========== METODI API MOVIMENTI (AIVEN) ==========

  async loadMovimenti() {
    try {
      const movimenti = await firstValueFrom(
        this.http.get<Movimento[]>(`${this.apiUrl}/movimenti`)
      );
      this.movimenti.set(movimenti);
    } catch (error) {
      console.error('Errore caricamento movimenti:', error);
    }
    await this.loadEconomia();
  }

  // ========== ECONOMIA (calcoli solo nel backend) ==========

  economia = signal<RiepilogoEconomico | null>(null);
  private perVeicolo = computed(() =>
    new Map((this.economia()?.veicoli ?? []).map(v => [v.veicoloId, v] as const)));

  async loadEconomia(): Promise<void> {
    try {
      this.economia.set(await firstValueFrom(this.http.get<RiepilogoEconomico>(`${this.apiUrl}/economia`)));
    } catch (error) {
      console.error('Errore caricamento dati economici:', error);
      this.economia.set(null); // meglio nessun dato che dati superati
    }
  }

  getEconomia(veicoloId: number): VeicoloEconomia | undefined {
    return this.perVeicolo().get(veicoloId);
  }

  simulaMargine(richiesta: {
    veicoloId?: number; prezzoAcquisto?: number; spese?: number; prezzoVendita?: number;
  }): Promise<Simulazione> {
    return firstValueFrom(this.http.post<Simulazione>(`${this.apiUrl}/economia/simulazione`, richiesta));
  }

  combinatoPermuta(id: number): Promise<Combinato> {
    return firstValueFrom(this.http.get<Combinato>(`${this.apiUrl}/economia/permute/${id}`));
  }

  async registraVendita(veicoloId: number, vendita: {
    prezzoVendita: number; dataVendita: string; prezzoAcquisto: number; spese: number; descrizioneSpese: string;
  }): Promise<void> {
    await firstValueFrom(this.http.post(`${this.apiUrl}/economia/veicoli/${veicoloId}/vendita`, vendita));
    await this.loadAuto();
    await this.loadMovimenti();
  }

  async loadMovimentiByVeicolo(veicoloId: number) {
    try {
      const movimenti = await firstValueFrom(
        this.http.get<Movimento[]>(`${this.apiUrl}/movimenti/veicolo/${veicoloId}`)
      );
      return movimenti;
    } catch (error) {
      console.error('Errore caricamento movimenti veicolo:', error);
      return [];
    }
  }

  async addMovimento(movimento: Omit<Movimento, 'id'>) {
    try {
      const newMovimento = await firstValueFrom(
        this.http.post<Movimento>(`${this.apiUrl}/movimenti`, movimento)
      );
      this.movimenti.update(list => [...list, newMovimento]);

      // Lo stato del veicolo è aggiornato dal backend
      await this.loadAuto();
      await this.loadEconomia();

      return newMovimento;
    } catch (error) {
      console.error('Errore aggiunta movimento:', error);
      throw error;
    }
  }

  async updateMovimento(id: number, movimento: Movimento) {
    try {
      const updatedMovimento = await firstValueFrom(
        this.http.put<Movimento>(`${this.apiUrl}/movimenti/${id}`, movimento)
      );
      this.movimenti.update(list => list.map(m => m.id === id ? updatedMovimento : m));
      await this.loadAuto();
      await this.loadEconomia();
      return updatedMovimento;
    } catch (error) {
      console.error('Errore aggiornamento movimento:', error);
      throw error;
    }
  }

  async deleteMovimento(id: number) {
    try {
      await firstValueFrom(this.http.delete(`${this.apiUrl}/movimenti/${id}`));
      this.movimenti.update(list => list.filter(m => m.id !== id));
      await this.loadAuto();
      await this.loadEconomia();
    } catch (error) {
      console.error('Errore eliminazione movimento:', error);
      throw error;
    }
  }

  // ========== METODI UTILITY AUTO ==========

  getAutoByTarga(targa: string): Auto | undefined {
    return this.autoList().find(a => a.targa === targa);
  }

  getAutoById(id: number): Auto | undefined {
    return this.autoList().find(a => a.id === id);
  }

  getCountByStato(stato: string): number {
    return this.autoList().filter(a => a.stato === stato).length;
  }

  // ========== METODI UTILITY MOVIMENTI ==========

  getMovimentiByAuto(veicoloId: number): Movimento[] {
    return this.movimenti().filter(m => m.veicoloId === veicoloId);
  }

  // null = dato non disponibile o non calcolabile (mostrato come "—")

  getCostoAcquistoByAuto(veicoloId: number): number | null {
    return this.getEconomia(veicoloId)?.costoAcquisto ?? null;
  }

  getCostiAggiuntivi(veicoloId: number): number | null {
    return this.getEconomia(veicoloId)?.costiAccessori ?? null;
  }

  getTotaleCostiByAuto(veicoloId: number): number | null {
    return this.getEconomia(veicoloId)?.costoTotale ?? null;
  }

  getTotaleRicaviByAuto(veicoloId: number): number | null {
    return this.getEconomia(veicoloId)?.totaleRicavi ?? null;
  }

  getMargineNettoByAuto(veicoloId: number): number | null {
    return this.getEconomia(veicoloId)?.margineRealizzato ?? null;
  }

  /** Marginalità realizzata (margine / prezzo di vendita). */
  getMarginePercentualeByAuto(veicoloId: number): number | null {
    return this.getEconomia(veicoloId)?.marginalita ?? null;
  }

  // ========== AUTO FERME ==========

  isAutoFerma(auto: Auto, sogliaGiorni: number = 90): boolean {
    const oggi = new Date();
    const dataAcquisto = new Date(auto.dataAcquisto);
    const giorniFermi = (oggi.getTime() - dataAcquisto.getTime()) / (1000 * 60 * 60 * 24);
    return giorniFermi > sogliaGiorni && auto.stato === 'Disponibile';
  }

  getAutoFerme(sogliaGiorni: number = 90): Auto[] {
    return this.autoList().filter(auto => this.isAutoFerma(auto, sogliaGiorni));
  }

  // ========== STATISTICHE INVENTARIO ==========

  getTotaleInventario(): number | null {
    return this.economia()?.totali.capitaleImmobilizzato ?? null;
  }

  // ========== METODI VETRINA - STORAGE IMMAGINI ==========

  /**
   * Carica una foto tramite il backend (unico autorizzato a scrivere nello storage)
   * @param autoId ID dell'auto
   * @param file File da caricare
   * @param ordine Ordine dell'immagine nella galleria
   * @returns URL pubblico dell'immagine
   */
  async uploadImmagineAuto(autoId: number, file: File, ordine: number): Promise<string> {
    if (!file) {
      throw new Error('File non valido o undefined');
    }

    const dati = new FormData();
    dati.append('file', await comprimiImmagine(file));
    dati.append('index', String(ordine));

    try {
      const risposta = await firstValueFrom(
        this.http.post<{ url: string }>(`${this.apiUrl}/vetrina/${autoId}/upload`, dati)
      );
      return risposta.url;
    } catch (error) {
      console.error('Errore uploadImmagineAuto:', error);
      throw error;
    }
  }

  // ========== METODI VETRINA - DATABASE AIVEN ==========

  /**
   * Salva i dati base della vetrina nel database (senza immagini)
   * @param data Dati della vetrina
   * @returns L'autoId (che è la chiave primaria di auto_vetrina)
   */
/**
 * ✅ DEBUG VERSION - Salva i dati base della vetrina nel database
 */
async saveAutoVetrina(data: AutoVetrina): Promise<number> {
  try {
    console.log('🔍 DEBUG - Dati originali:', data);
    console.log('🔍 DEBUG - Tipo di data:', typeof data);
    console.log('🔍 DEBUG - API URL:', `${this.apiUrl}/vetrina`);
    
    // Crea un oggetto pulito con i campi corretti
    const payload = {
      autoId: data.autoId,
      descrizione: data.descrizione,
      prezzoVendita: data.prezzoVendita,
      immaginePrincipale: data.immaginePrincipale,
      categoria: data.categoria
    };
    
    console.log('📦 DEBUG - Payload da inviare:', payload);
    console.log('📦 DEBUG - Payload JSON:', JSON.stringify(payload, null, 2));
    
    // Effettua la richiesta con headers espliciti
    const response = await firstValueFrom(
      this.http.post<void>(
        `${this.apiUrl}/vetrina`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          observe: 'response'  // Per vedere la risposta completa
        }
      )
    );
    
    console.log('✅ DEBUG - Risposta ricevuta:', response);
    return data.autoId;
    
  } catch (error: any) {
    console.error('❌ DEBUG - Errore completo:', error);
    console.error('❌ DEBUG - Status:', error.status);
    console.error('❌ DEBUG - Headers inviati:', error.headers);
    
    // Log della richiesta effettiva
    if (error.url) {
      console.error('❌ DEBUG - URL chiamato:', error.url);
    }
    
    throw error;
  }
}

/*
 * ✅ DEBUG VERSION - Salva galleria immagini
 */
async saveGalleriaImmagini(autoId: number, urlImmagini: string[]): Promise<void> {
  try {
    const immagini = urlImmagini.map((url, index) => ({
      autoId: autoId,
      urlImmagine: url,
      ordine: index + 1,
      nomeFile: url.split('/').pop() || `immagine_${index}`,
      dimensioneBytes: 0
    }));

    console.log('🔍 DEBUG - Galleria payload:', immagini);
    console.log('📦 DEBUG - Galleria JSON:', JSON.stringify(immagini, null, 2));

    await firstValueFrom(
      this.http.post<void>(
        `${this.apiUrl}/vetrina/${autoId}/immagini`,
        immagini,
        {
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          }
        }
      )
    );
    
    console.log('✅ DEBUG - Galleria salvata');
  } catch (error) {
    console.error('❌ DEBUG - Errore galleria:', error);
    throw error;
  }
}

  /**
   * METODO PRINCIPALE: Salva auto in vetrina con tutte le immagini
   * Questo è il metodo da usare per pubblicare un'auto in vetrina
   * 
   * @param autoId ID dell'auto dalla tabella 'auto'
   * @param descrizione Descrizione dell'auto per la vetrina
   * @param prezzoVendita Prezzo di vendita
   * @param files Array di file immagini da caricare
   * @returns L'ID della vetrina (stesso dell'autoId)
   */
  async salvaAutoVetrinaCompleta(
    autoId: number,
    descrizione: string,
    prezzoVendita: number,
    files: File[],
    categoria?: Categoria
  ): Promise<number> {
    try {
      console.log('🚀 Inizio salvataggio vetrina per auto:', autoId);
      
      // Validazione
      if (!files || files.length === 0) {
        throw new Error('Nessuna immagine selezionata');
      }
      
      if (!descrizione || descrizione.trim() === '') {
        throw new Error('La descrizione è obbligatoria');
      }
      
      if (!prezzoVendita || prezzoVendita <= 0) {
        throw new Error('Il prezzo di vendita deve essere maggiore di zero');
      }
      
      // 1️⃣ Upload delle immagini su Supabase Storage
      console.log('📤 Upload di', files.length, 'immagini...');
      const urlImmagini: string[] = [];
      
      for (let i = 0; i < files.length; i++) {
        console.log(`📤 Caricamento immagine ${i + 1}/${files.length}...`);
        const url = await this.uploadImmagineAuto(autoId, files[i], i);
        urlImmagini.push(url);
        console.log(`✅ Immagine ${i + 1}/${files.length} caricata`);
      }
      
      console.log('✅ Tutte le immagini caricate con successo');
      
      // 2️⃣ Salva i dati della vetrina (con immagine principale)
      console.log('💾 Salvataggio dati vetrina...');
      const vetrinaData: AutoVetrina = {
        autoId: autoId,
        descrizione: descrizione.trim(),
        prezzoVendita: prezzoVendita,
        immaginePrincipale: urlImmagini[0], // Prima immagine come principale
        categoria
      };
      
      const vetrinaId = await this.saveAutoVetrina(vetrinaData);
      console.log('✅ Dati vetrina salvati (ID:', vetrinaId, ')');
      
      // 3️⃣ Salva la galleria immagini
      console.log('🖼️ Salvataggio galleria immagini...');
      await this.saveGalleriaImmagini(autoId, urlImmagini);
      console.log('✅ Galleria immagini salvata');
      
      console.log('🎉 Pubblicazione completata con successo!');
      return vetrinaId;
      
    } catch (error) {
      console.error('💥 Errore salvataggio vetrina completa:', error);
      
      // In caso di errore, potresti voler fare rollback delle immagini
      // ma è meglio lasciarle e riprovarci, piuttosto che eliminarle
      
      throw error;
    }
  }

  /**
   * Aggiorna solo i dati della vetrina (senza modificare le immagini)
   * @param autoId ID dell'auto
   * @param descrizione Nuova descrizione
   * @param prezzoVendita Nuovo prezzo
   */
  async aggiornaVetrina(
    autoId: number,
    descrizione: string,
    prezzoVendita: number
  ): Promise<void> {
    try {
      // Carica la vetrina esistente per mantenere l'immagine principale
      const vetrinaEsistente = await this.loadVetrinaByAuto(autoId);
      
      if (!vetrinaEsistente) {
        throw new Error('Vetrina non trovata');
      }
      
      const vetrinaData: AutoVetrina = {
        autoId: autoId,
        descrizione: descrizione.trim(),
        prezzoVendita: prezzoVendita,
        immaginePrincipale: vetrinaEsistente.immaginePrincipale
      };
      
      await this.saveAutoVetrina(vetrinaData);
      console.log('✅ Vetrina aggiornata');
      
    } catch (error) {
      console.error('Errore aggiornamento vetrina:', error);
      throw error;
    }
  }

  /**
   * Carica i dati della vetrina per una specifica auto
   * @param autoId ID dell'auto
   * @returns Dati completi della vetrina o null se non esiste
   */
  async loadVetrinaByAuto(autoId: number, lanciaErrore = false): Promise<VetrinaCompleta | null> {
    try {
      const response = await firstValueFrom(
        this.http.get<VetrinaCompleta>(`${this.apiUrl}/vetrina/${autoId}`)
      );
      return response;
    } catch (error) {
      // Se l'auto non ha vetrina, ritorna null invece di loggare errore
      if ((error as any)?.status === 404) {
        return null;
      }
      console.error('Errore caricamento vetrina:', error);
      if (lanciaErrore) throw error;
      return null;
    }
  }

  /**
   * Carica tutte le auto pubblicate in vetrina
   * @returns Array di auto in vetrina
   */
  async loadAutoInVetrina(lanciaErrore = false): Promise<VetrinaCompleta[]> {
    try {
      const response = await firstValueFrom(
        this.http.get<VetrinaCompleta[]>(`${this.apiUrl}/vetrina`)
      );
      return response;
    } catch (error) {
      console.error('Errore caricamento auto in vetrina:', error);
      if (lanciaErrore) throw error;
      return [];
    }
  }

  /**
   * Elimina l'auto dalla vetrina e rimuove tutte le immagini
   * @param autoId ID dell'auto
   */
  async deleteAutoVetrina(autoId: number): Promise<void> {
    try {
      console.log('🗑️ Eliminazione vetrina per auto:', autoId);
      
      // Il backend elimina sia le foto dallo storage sia i record
      await firstValueFrom(
        this.http.delete<void>(`${this.apiUrl}/vetrina/${autoId}`)
      );
      
      console.log('✅ Vetrina eliminata dal database');

    } catch (error) {
      console.error('Errore eliminazione vetrina:', error);
      throw error;
    }
  }

  /**
   * Verifica se un'auto è pubblicata in vetrina
   * @param autoId ID dell'auto
   * @returns true se l'auto è in vetrina
   */
  async checkHasVetrina(autoId: number): Promise<boolean> {
    try {
      const response = await firstValueFrom(
        this.http.get<{ hasVetrina: boolean }>(`${this.apiUrl}/vetrina/${autoId}/check`)
      );
      return response.hasVetrina;
    } catch (error) {
      return false;
    }
  }

  /**
   * Ottiene l'URL dell'immagine principale di un'auto in vetrina
   * @param autoId ID dell'auto
   * @returns URL dell'immagine o null
   */
  async getImmaginePrincipale(autoId: number): Promise<string | null> {
    try {
      const vetrina = await this.loadVetrinaByAuto(autoId);
      return vetrina?.immaginePrincipale || null;
    } catch (error) {
      console.error('Errore recupero immagine principale:', error);
      return null;
    }
  }

  // ========== FORMATTER & PARSER ==========

  formatterEuro = (value: number | null): string => {
    if (value == null) return '€ 0,00';
    return '€ ' + value.toLocaleString('it-IT', { 
      minimumFractionDigits: 2, 
      maximumFractionDigits: 2 
    });
  };

  parserEuro = (value: string | null): number => {
    if (!value) return 0;
    const parsed = value.replace(/[€\s]/g, '').replace(',', '.');
    const num = parseFloat(parsed);
    return isNaN(num) ? 0 : num;
  };

// ========== GESTIONE PERMUTE CON DATABASE ==========

/**
 * Carica tutte le transazioni permuta dal database
 */
async loadTransazioniPermuta(): Promise<void> {
  try {
    const permute = await firstValueFrom(
      this.http.get<TransazionePermuta[]>(`${this.apiUrl}/permute`)
    );
    this.transazioniPermutaSignal.set(permute);
  } catch (error) {
    console.error('Errore caricamento permute:', error);
    this.transazioniPermutaSignal.set([]);
  }
}

/**
 * Crea una nuova transazione permuta
 */
async addTransazionePermuta(
  transazione: Omit<TransazionePermuta, 'id'>
): Promise<TransazionePermuta> {
  try {
    const nuovaTransazione = await firstValueFrom(
      this.http.post<TransazionePermuta>(
        `${this.apiUrl}/permute`,
        transazione
      )
    );
    
    this.transazioniPermutaSignal.update(lista => [...lista, nuovaTransazione]);
    return nuovaTransazione;
    
  } catch (error) {
    console.error('Errore creazione permuta:', error);
    throw error;
  }
}

/**
 * Registra auto ricevuta, relativo acquisto, vendita e transazione in una sola richiesta.
 */
async registraPermutaCompleta(request: {
  autoVendutaId: number;
  autoRicevuta: Omit<Auto, 'id' | 'tipoVeicolo'> & { colore?: string | null; dataScadenzaRevisione?: string | null };
  valoreAutoRicevuta: number;
  prezzoVendita: number;
  dataTransazione: string;
  descrizione?: string;
}): Promise<TransazionePermuta> {
  const transazione = await firstValueFrom(
    this.http.post<TransazionePermuta>(`${this.apiUrl}/permute/completa`, request)
  );

  // Aggiorna lo stato condiviso solo dopo il commit confermato dal backend.
  await Promise.allSettled([
    this.loadAuto(true),
    this.loadMovimenti(),
    this.loadTransazioniPermuta()
  ]);
  return transazione;
}

/**
 * Elimina una transazione permuta
 */
async deleteTransazionePermuta(id: number): Promise<void> {
  try {
    await firstValueFrom(
      this.http.delete(`${this.apiUrl}/permute/${id}`)
    );
    
    this.transazioniPermutaSignal.update(lista => 
      lista.filter(t => t.id !== id)
    );
    
    // Ricarica auto e movimenti per aggiornare lo stato
    await this.loadAuto();
    await this.loadMovimenti();
    
  } catch (error) {
    console.error('Errore eliminazione permuta:', error);
    throw error;
  }
}

/**
 * Ottiene transazione per auto venduta (da API)
 */
async getTransazioneByAutoVendutaAPI(autoId: number): Promise<TransazionePermuta | null> {
  try {
    const transazione = await firstValueFrom(
      this.http.get<TransazionePermuta>(`${this.apiUrl}/permute/auto-venduta/${autoId}`)
    );
    return transazione;
  } catch (error) {
    if ((error as any)?.status === 404) {
      return null;
    }
    console.error('Errore recupero transazione per auto venduta:', error);
    return null;
  }
}

/**
 * Ottiene transazione per auto ricevuta (da API)
 */
async getTransazioneByAutoRicevutaAPI(autoId: number): Promise<TransazionePermuta | null> {
  try {
    const transazione = await firstValueFrom(
      this.http.get<TransazionePermuta>(`${this.apiUrl}/permute/auto-ricevuta/${autoId}`)
    );
    return transazione;
  } catch (error) {
    if ((error as any)?.status === 404) {
      return null;
    }
    console.error('Errore recupero transazione per auto ricevuta:', error);
    return null;
  }
}

/**
 * Ottiene transazione per auto venduta (dal signal locale - più veloce)
 * Usa questo per operazioni sincrone dopo aver caricato i dati
 */
getTransazioneByAutoVenduta(autoId: number): TransazionePermuta | null {
  return this.transazioniPermutaSignal().find(
    t => t.autoVendutaId === autoId
  ) || null;
}

/**
 * Ottiene transazione per auto ricevuta (dal signal locale - più veloce)
 * Usa questo per operazioni sincrone dopo aver caricato i dati
 */
getTransazioneByAutoRicevuta(autoId: number): TransazionePermuta | null {
  return this.transazioniPermutaSignal().find(
    t => t.autoRicevutaId === autoId
  ) || null;
}

/**
 * Verifica se un'auto è coinvolta in una permuta (sincrono)
 */
isAutoInPermuta(autoId: number): boolean {
  return this.transazioniPermutaSignal().some(
    t => t.autoVendutaId === autoId || t.autoRicevutaId === autoId
  );
}

/**
 * Ottieni l'altra auto coinvolta nella permuta
 */
getAltraAutoPermuta(autoId: number): number | null {
  const transazione = this.transazioniPermutaSignal().find(
    t => t.autoVendutaId === autoId || t.autoRicevutaId === autoId
  );
  
  if (!transazione) return null;
  
  return transazione.autoVendutaId === autoId 
    ? transazione.autoRicevutaId 
    : transazione.autoVendutaId;
}


}