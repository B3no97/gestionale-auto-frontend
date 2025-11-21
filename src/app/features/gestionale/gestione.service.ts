import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

export interface Auto {
  id: number;
  marca: string;
  modello: string;
  targa: string;
  annoImmatricolazione: number;
  alimentazione: string;
  chilometraggio: number;
  tipoCambio: string;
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

export interface AutoVetrina {
  autoId: number;              // ✅ camelCase
  descrizione: string;
  prezzoVendita: number;       // ✅ camelCase
  immaginePrincipale: string;  // ✅ camelCase
}

export interface AutoVetrinaImmagine {
  id?: number;
  autoId: number;              // ✅ camelCase (non auto_id)
  urlImmagine: string;         // ✅ camelCase (non url_immagine)
  ordine: number;
  nomeFile?: string;           // ✅ camelCase (non nome_file)
  dimensioneBytes?: number;    // ✅ camelCase (non dimensione_bytes)
}

export interface VetrinaCompleta {
  autoId: number;              // ✅ camelCase
  descrizione: string;
  prezzoVendita: number;       // ✅ camelCase
  immaginePrincipale: string;  // ✅ camelCase
  dataPubblicazione: string;   // ✅ camelCase
  dataModifica: string;        // ✅ camelCase
  pubblicata: boolean;         // ✅ boolean, non number
  immagini: AutoVetrinaImmagine[];
}

@Injectable({ providedIn: 'root' })
export class GestioneService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  
  // ========== SUPABASE CLIENT (SOLO PER STORAGE) ==========
  private supabase: SupabaseClient;

  autoList = signal<Auto[]>([]);
  movimenti = signal<Movimento[]>([]);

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

  // ========== METODI VETRINA ==========
  // Tabelle su Aiven (MySQL) - Storage immagini su Supabase

  /**
   * Upload immagine su Supabase Storage
   * @param autoId ID dell'auto
   * @param file File da caricare
   * @param index Indice dell'immagine
   * @returns URL pubblico dell'immagine
   */
  async uploadImmagineAuto(autoId: number, file: File, index: number): Promise<string> {
    try {
      // Verifica che il file sia valido
      if (!file) {
        throw new Error('File non valido o undefined');
      }

      console.log('📤 Upload file:', file.name, 'Size:', file.size, 'Type:', file.type);

      // Genera nome file univoco
      const timestamp = Date.now();
      const fileExt = file.name.split('.').pop();
      const fileName = `${autoId}_${timestamp}_${index}.${fileExt}`;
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
        // Estrai il path dall'URL pubblico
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

  /**
   * Salva o aggiorna i dati dell'auto nella tabella auto_vetrina (Aiven)
   */
  async saveAutoVetrina(data: AutoVetrina): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post<void>(`${this.apiUrl}/vetrina`, data)
      );
    } catch (error) {
      console.error('Errore salvataggio vetrina:', error);
      throw error;
    }
  }

  /**
   * Salva la galleria immagini nella tabella auto_vetrina_immagini (Aiven)
   */
  async saveGalleriaImmagini(autoId: number, urlImmagini: string[]): Promise<void> {
    try {
      const immagini = urlImmagini.map((url, index) => ({
        autoId: autoId,                    // ✅ camelCase
        urlImmagine: url,                  // ✅ camelCase
        ordine: index + 1,
        nomeFile: url.split('/').pop() || `immagine_${index}`,  // ✅ camelCase
        dimensioneBytes: 0                 // ✅ camelCase
      }));

      await firstValueFrom(
        this.http.post<void>(`${this.apiUrl}/vetrina/${autoId}/immagini`, immagini)
      );
    } catch (error) {
      console.error('Errore salvataggio galleria:', error);
      throw error;
    }
  }

  /**
   * Carica i dati della vetrina per una specifica auto (Aiven)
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
   * Carica tutte le auto pubblicate in vetrina (Aiven)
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
   * Elimina l'auto dalla vetrina (Aiven) e rimuove immagini da Supabase Storage
   */
  async deleteAutoVetrina(autoId: number): Promise<void> {
    try {
      // 1. Ottieni le immagini prima di eliminarle dal DB
      const vetrina = await this.loadVetrinaByAuto(autoId);
      
      if (vetrina && vetrina.immagini && vetrina.immagini.length > 0) {
        // 2. Elimina immagini dallo storage Supabase
        const urls = vetrina.immagini.map(img => img.urlImmagine);
        await this.deleteImmaginiStorage(urls);
      }

      // 3. Elimina dal database (backend gestisce sia auto_vetrina che auto_vetrina_immagini)
      await firstValueFrom(
        this.http.delete<void>(`${this.apiUrl}/vetrina/${autoId}`)
      );

    } catch (error) {
      console.error('Errore eliminazione vetrina:', error);
      throw error;
    }
  }

  /**
   * Verifica se un'auto è pubblicata in vetrina (Aiven)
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

  formatterEuro = (value: number | null): string => {
  if (value == null) return '€ 0,00';
  // Converte in stringa italiana con 2 decimali
  return '€ ' + value.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

parserEuro = (value: string | null): number => {
  if (!value) return 0;
  // Rimuove simboli e spazi, trasforma virgola in punto
  const parsed = value.replace(/[€\s]/g, '').replace(',', '.');
  const num = parseFloat(parsed);
  return isNaN(num) ? 0 : num;
};

}