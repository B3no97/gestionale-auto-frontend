import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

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
  
  // ========== SUPABASE CLIENT (SOLO PER STORAGE) ==========
  private supabase: SupabaseClient;

  autoList = signal<Auto[]>([]);
  movimenti = signal<Movimento[]>([]);

  private transazioniPermutaSignal = signal<TransazionePermuta[]>([]);
  transazioniPermuta = this.transazioniPermutaSignal.asReadonly();

  constructor() {
    // Inizializza Supabase solo per Storage (disabilita auth)
    this.supabase = createClient(
      environment.supabaseUrl,
      environment.supabaseKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      }
    );
    
    this.loadAuto();
    this.loadMovimenti();
    this.loadTransazioniPermuta(); 
  }

  // ========== METODI API AUTO (AIVEN) ==========

  async loadAuto(): Promise<Auto[]> {
    try {
      const autos = await firstValueFrom(this.http.get<Auto[]>(`${this.apiUrl}/auto`));
      this.autoList.set(autos);
      return autos;
    } catch (error) {
      console.error('Errore caricamento auto:', error);
      return [];
    }
  }

  async addAuto(auto: Omit<Auto, 'id'>) {
    try {
      const newAuto = await firstValueFrom(this.http.post<Auto>(`${this.apiUrl}/auto`, auto));
      this.autoList.update(list => [...list, newAuto]);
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

      if (movimento.categoria.toLowerCase() === 'vendita') {
        const auto = this.autoList().find(a => a.id === movimento.veicoloId);
        if (auto) {
          await this.updateAuto({ ...auto, stato: 'Venduta' });
        }
      }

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

  getCostoAcquistoByAuto(veicoloId: number): number {
    const movimentoAcquisto = this.getMovimentiByAuto(veicoloId)
      .find(m => m.tipo === 'Costo' && m.categoria.toLowerCase() === 'acquisto');
    return movimentoAcquisto?.importo || 0;
  }

  getCostiAggiuntivi(veicoloId: number): number {
    return this.getMovimentiByAuto(veicoloId)
      .filter(m => m.tipo === 'Costo' && m.categoria.toLowerCase() !== 'acquisto')
      .reduce((sum, m) => sum + m.importo, 0);
  }

  getTotaleCostiByAuto(veicoloId: number): number {
    return this.getMovimentiByAuto(veicoloId)
      .filter(m => m.tipo === 'Costo')
      .reduce((sum, m) => sum + m.importo, 0);
  }

  getTotaleRicaviByAuto(veicoloId: number): number {
    return this.getMovimentiByAuto(veicoloId)
      .filter(m => m.tipo === 'Ricavo')
      .reduce((sum, m) => sum + m.importo, 0);
  }

  getMargineNettoByAuto(veicoloId: number): number {
    const ricavi = this.getTotaleRicaviByAuto(veicoloId);
    const costi = this.getTotaleCostiByAuto(veicoloId);
    return ricavi - costi;
  }

  getMarginePercentualeByAuto(autoId: number): number {
    const ricavi = this.getTotaleRicaviByAuto(autoId);
    const costi = this.getTotaleCostiByAuto(autoId);

    if (!costi || costi === 0) return 0;
    
    const margine = ((ricavi - costi) / costi) * 100;
    return Math.round(margine * 100) / 100;
  }

  // ========== COMPUTED ==========

  totaleCosti = computed(() =>
    this.movimenti().filter(m => m.tipo === 'Costo').reduce((acc, m) => acc + m.importo, 0)
  );

  totaleRicavi = computed(() =>
    this.movimenti().filter(m => m.tipo === 'Ricavo').reduce((acc, m) => acc + m.importo, 0)
  );

  margineTotale = computed(() => this.totaleRicavi() - this.totaleCosti());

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

  getTotaleInventario(): number {
    return this.autoList()
      .filter(auto => auto.stato !== 'Venduta')
      .reduce((totale, auto) => {
        const costoAcquisto = this.getCostoAcquistoByAuto(auto.id);
        const costiAggiuntivi = this.getCostiAggiuntivi(auto.id);
        return totale + costoAcquisto + costiAggiuntivi;
      }, 0);
  }

  // ========== METODI VETRINA - STORAGE IMMAGINI ==========

  /**
   * Upload immagine su Supabase Storage
   * @param autoId ID dell'auto
   * @param file File da caricare
   * @param ordine Ordine dell'immagine nella galleria
   * @returns URL pubblico dell'immagine
   */
  async uploadImmagineAuto(autoId: number, file: File, ordine: number): Promise<string> {
    try {
      if (!file) {
        throw new Error('File non valido o undefined');
      }
      
      console.log('📤 Upload file:', file.name, 'Size:', file.size, 'Type:', file.type);
      
      // Genera nome file univoco
      const timestamp = Date.now();
      const fileExt = file.name.split('.').pop() || 'jpg';
      const fileName = `${autoId}_${timestamp}_${ordine}.${fileExt}`;
      const filePath = `auto-vetrina/${autoId}/${fileName}`;
      
      console.log('📁 Path Supabase:', filePath);
      
      // Upload su Supabase Storage
      const { data, error } = await this.supabase.storage
        .from('auto-images')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });
      
      if (error) {
        console.error('❌ Errore upload Supabase:', error);
        throw new Error(`Upload fallito: ${error.message}`);
      }
      
      console.log('✅ Upload completato:', data);
      
      // Ottieni URL pubblico
      const { data: { publicUrl } } = this.supabase.storage
        .from('auto-images')
        .getPublicUrl(filePath);
      
      console.log('🔗 URL pubblico:', publicUrl);
      
      return publicUrl;
      
    } catch (error) {
      console.error('💥 Errore uploadImmagineAuto:', error);
      throw error;
    }
  }

  /**
   * Elimina immagini dallo storage Supabase
   * @param urls Array di URL delle immagini da eliminare
   */
  private async deleteImmaginiStorage(urls: string[]): Promise<void> {
    try {
      const filePaths = urls.map(url => {
        const urlObj = new URL(url);
        const pathParts = urlObj.pathname.split('/');
        const bucketIndex = pathParts.findIndex(p => p === 'auto-images');
        return pathParts.slice(bucketIndex + 1).join('/');
      });

      const { error } = await this.supabase.storage
        .from('auto-images')
        .remove(filePaths);

      if (error) {
        console.error('Errore eliminazione immagini storage:', error);
      }
    } catch (error) {
      console.error('Errore deleteImmaginiStorage:', error);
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
  async loadVetrinaByAuto(autoId: number): Promise<VetrinaCompleta | null> {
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
      return null;
    }
  }

  /**
   * Carica tutte le auto pubblicate in vetrina
   * @returns Array di auto in vetrina
   */
  async loadAutoInVetrina(): Promise<VetrinaCompleta[]> {
    try {
      const response = await firstValueFrom(
        this.http.get<VetrinaCompleta[]>(`${this.apiUrl}/vetrina`)
      );
      return response;
    } catch (error) {
      console.error('Errore caricamento auto in vetrina:', error);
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
      
      // 1. Ottieni le immagini prima di eliminarle dal DB
      const vetrina = await this.loadVetrinaByAuto(autoId);
      
      if (vetrina && vetrina.immagini && vetrina.immagini.length > 0) {
        console.log('🗑️ Eliminazione', vetrina.immagini.length, 'immagini...');
        
        // 2. Elimina immagini dallo storage Supabase
        const urls = vetrina.immagini.map(img => img.urlImmagine);
        await this.deleteImmaginiStorage(urls);
        
        console.log('✅ Immagini eliminate dallo storage');
      }

      // 3. Elimina dal database (backend gestisce sia auto_vetrina che auto_vetrina_immagini)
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