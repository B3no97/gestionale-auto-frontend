import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

type ClasseConto = 'ATTIVITA' | 'PASSIVITA' | 'PATRIMONIO_NETTO' | 'COSTO' | 'RICAVO';
type StatoPrimaNota = 'BOZZA' | 'CONTABILIZZATA' | 'STORNATA';

interface ContoContabile {
  id: number;
  codice: string;
  descrizione: string;
  classe: ClasseConto;
  contoPadreId?: number | null;
  contoPadreCodice?: string | null;
  movimentabile: boolean;
  attivo: boolean;
}

interface RigaPrimaNota {
  id?: number;
  numeroRiga: number;
  contoId: number | null;
  contoCodice?: string;
  contoDescrizione?: string;
  descrizione?: string;
  dare: number | null;
  avere: number | null;
}

interface PrimaNota {
  id: number;
  dataRegistrazione: string;
  descrizione: string;
  origine: string;
  stato: StatoPrimaNota;
  totaleDare: number;
  totaleAvere: number;
  differenza: number;
  utenteCreazione: string;
  utenteContabilizzazione?: string | null;
  contabilizzataIl?: string | null;
  righe: RigaPrimaNota[];
}

@Component({
  selector: 'app-contabilita',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contabilita.html',
  styleUrl: './contabilita.scss'
})
export class ContabilitaComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  sezione: 'conti' | 'prima-nota' = 'conti';
  conti: ContoContabile[] = [];
  primaNota: PrimaNota[] = [];
  caricamento = false;
  salvataggio = false;
  errore = '';
  successo = '';

  nuovoConto = {
    codice: '',
    descrizione: '',
    classe: 'ATTIVITA' as ClasseConto,
    contoPadreId: null as number | null,
    movimentabile: true,
    attivo: true
  };

  nuovaScrittura = {
    dataRegistrazione: new Date().toISOString().slice(0, 10),
    descrizione: '',
    righe: [
      { numeroRiga: 1, contoId: null, descrizione: '', dare: null, avere: null },
      { numeroRiga: 2, contoId: null, descrizione: '', dare: null, avere: null }
    ] as { numeroRiga: number; contoId: number | null; descrizione: string; dare: number | null; avere: number | null }[]
  };

  ngOnInit(): void {
    void this.carica();
  }

  async carica(): Promise<void> {
    this.caricamento = true;
    this.errore = '';
    try {
      const [conti, primaNota] = await Promise.all([
        firstValueFrom(this.http.get<ContoContabile[]>(`${this.apiUrl}/contabilita/conti`)),
        firstValueFrom(this.http.get<PrimaNota[]>(`${this.apiUrl}/contabilita/prima-nota`))
      ]);
      this.conti = conti;
      this.primaNota = primaNota;
    } catch {
      this.errore = 'Non è stato possibile caricare il piano dei conti e la prima nota.';
    } finally {
      this.caricamento = false;
    }
  }

  async creaConto(): Promise<void> {
    if (this.salvataggio) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<ContoContabile>(`${this.apiUrl}/contabilita/conti`, this.nuovoConto));
      this.nuovoConto = { codice: '', descrizione: '', classe: 'ATTIVITA', contoPadreId: null, movimentabile: true, attivo: true };
      await this.carica();
      this.mostraSuccesso('Conto aggiunto al piano dei conti.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile creare il conto.';
    } finally {
      this.salvataggio = false;
    }
  }

  aggiungiRiga(): void {
    this.nuovaScrittura.righe.push({
      numeroRiga: this.nuovaScrittura.righe.length + 1,
      contoId: null,
      descrizione: '',
      dare: null,
      avere: null
    });
  }

  rimuoviRiga(index: number): void {
    if (this.nuovaScrittura.righe.length <= 2) return;
    this.nuovaScrittura.righe.splice(index, 1);
    this.nuovaScrittura.righe.forEach((riga, i) => riga.numeroRiga = i + 1);
  }

  get totaleDareBozza(): number {
    return this.nuovaScrittura.righe.reduce((totale, riga) => totale + (Number(riga.dare) || 0), 0);
  }

  get totaleAvereBozza(): number {
    return this.nuovaScrittura.righe.reduce((totale, riga) => totale + (Number(riga.avere) || 0), 0);
  }

  get differenzaBozza(): number {
    return Number((this.totaleDareBozza - this.totaleAvereBozza).toFixed(2));
  }

  get contiMovimentabili(): ContoContabile[] {
    return this.conti.filter(conto => conto.attivo && conto.movimentabile);
  }

  async creaBozzaPrimaNota(): Promise<void> {
    if (this.salvataggio) return;
    this.salvataggio = true;
    this.errore = '';
    const payload = {
      dataRegistrazione: this.nuovaScrittura.dataRegistrazione,
      descrizione: this.nuovaScrittura.descrizione,
      documentoId: null,
      origine: 'MANUALE',
      riferimentoOrigine: null,
      chiaveIdempotenza: null,
      righe: this.nuovaScrittura.righe.map(riga => ({
        contoId: riga.contoId,
        numeroRiga: riga.numeroRiga,
        descrizione: riga.descrizione,
        dare: riga.dare,
        avere: riga.avere
      }))
    };
    try {
      await firstValueFrom(this.http.post<PrimaNota>(`${this.apiUrl}/contabilita/prima-nota/bozze`, payload));
      this.nuovaScrittura = {
        dataRegistrazione: new Date().toISOString().slice(0, 10),
        descrizione: '',
        righe: [
          { numeroRiga: 1, contoId: null, descrizione: '', dare: null, avere: null },
          { numeroRiga: 2, contoId: null, descrizione: '', dare: null, avere: null }
        ]
      };
      await this.carica();
      this.mostraSuccesso('Bozza di prima nota salvata. Contabilizzala solo dopo aver verificato la quadratura.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile salvare la bozza di prima nota.';
    } finally {
      this.salvataggio = false;
    }
  }

  async contabilizza(entry: PrimaNota): Promise<void> {
    if (entry.stato !== 'BOZZA' || Math.abs(entry.differenza) > 0.001) return;
    if (!window.confirm(`Confermi la contabilizzazione della scrittura #${entry.id}?`)) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<PrimaNota>(`${this.apiUrl}/contabilita/prima-nota/${entry.id}/contabilizza`, {}));
      await this.carica();
      this.mostraSuccesso('Scrittura contabilizzata.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile contabilizzare la scrittura.';
    } finally {
      this.salvataggio = false;
    }
  }

  nomeClasse(classe: ClasseConto): string {
    return ({
      ATTIVITA: 'Attività',
      PASSIVITA: 'Passività',
      PATRIMONIO_NETTO: 'Patrimonio netto',
      COSTO: 'Costo',
      RICAVO: 'Ricavo'
    } as Record<ClasseConto, string>)[classe];
  }

  formattaEuro(value?: number | null): string {
    return value == null ? '—' : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  }

  private mostraSuccesso(messaggio: string): void {
    this.successo = messaggio;
    window.setTimeout(() => this.successo = '', 4500);
  }
}
