import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';

interface GruppoCausale {
  chiave: string;
  tipoDocumento: string;
  direzione: string;
  trattamento: string;
  documenti: number;
  bloccati: number;
  totaleAggregato: number;
  valuta: string;
  fingerprint: string;
  causaleSuggeritaId: number | null;
  causaleSuggeritaCodice: string | null;
  esempiAggregati: string[];
  blocchi: string[];
}
interface Causale {
  id: number;
  codice: string;
  descrizione: string;
  tipoDocumento: string;
  versione: number;
  attiva: boolean;
  autocontabilizza: boolean;
}
interface Anteprima {
  chiaveGruppo: string;
  documenti: number;
  idonei: number;
  bloccati: number;
  totaleAggregato: number;
  valuta: string;
  causaleId: number;
  codiceCausale: string;
  versioneCausale: number;
  quadrati: number;
  nonQuadrati: number;
  dareAggregato: number;
  avereAggregato: number;
  quadrature: string[];
  autocontabilizzazioneAttiva: boolean;
  contiProposti: string[];
  esempiAggregati: string[];
  effetti: string[];
  blocchi: string[];
  applicabile: boolean;
}

@Component({
  selector: 'app-causali-gruppi',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './causali-gruppi.html',
  styleUrl: './causali-gruppi.scss'
})
export class CausaliGruppiComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl + '/contabilita';
  gruppi: GruppoCausale[] = [];
  causali: Causale[] = [];
  gruppo: GruppoCausale | null = null;
  causaleId: number | null = null;
  anteprima: Anteprima | null = null;
  caricamento = false;
  errore = '';
  decisione: 'IN_REVISIONE' | 'APPROVATA' | 'RIFIUTATA' | null = null;
  passo: 1 | 2 | 3 = 1;

  async ngOnInit(): Promise<void> { await this.carica(); }

  async carica(): Promise<void> {
    this.caricamento = true;
    this.errore = '';
    try {
      const [gruppi, causali] = await Promise.all([
        firstValueFrom(this.http.get<GruppoCausale[]>(this.api + '/causali/gruppi')),
        firstValueFrom(this.http.get<Causale[]>(this.api + '/causali'))
      ]);
      this.gruppi = gruppi;
      this.causali = causali.filter(c => c.attiva);
    } catch {
      this.errore = 'Non è stato possibile caricare i gruppi o le causali. Verificare la disponibilità del backend.';
    } finally { this.caricamento = false; }
  }

  configura(gruppo: GruppoCausale): void {
    this.gruppo = gruppo;
    this.causaleId = gruppo.causaleSuggeritaId ?? this.causali.find(c => c.tipoDocumento === gruppo.tipoDocumento)?.id ?? null;
    this.anteprima = null;
    this.decisione = null;
    this.passo = 1;
    this.errore = '';
  }

  get causaliCompatibili(): Causale[] {
    return this.causali.filter(c => c.tipoDocumento === this.gruppo?.tipoDocumento);
  }

  async generaAnteprima(): Promise<void> {
    if (!this.gruppo || !this.causaleId) return;
    const causale = this.causali.find(c => c.id === this.causaleId);
    if (!causale) return;
    this.caricamento = true;
    this.errore = '';
    try {
      this.anteprima = await firstValueFrom(this.http.post<Anteprima>(
        this.api + '/causali/gruppi/anteprima',
        { chiaveGruppo: this.gruppo.chiave, causaleId: causale.id, versioneCausale: causale.versione, documentiAttesi: this.gruppo.documenti, fingerprintGruppo: this.gruppo.fingerprint }
      ));
      this.passo = 2;
      this.decisione = null;
    } catch {
      this.errore = 'Anteprima non disponibile: la causale o il gruppo potrebbero essere cambiati. Aggiornare i dati e riprovare.';
    } finally { this.caricamento = false; }
  }

  approvaProposta(): void {
    if (!this.anteprima || !this.anteprima.applicabile || this.anteprima.blocchi.length) return;
    this.decisione = 'APPROVATA';
    this.passo = 3;
  }

  rifiutaProposta(): void { this.decisione = 'RIFIUTATA'; this.passo = 3; }

  modificaProposta(): void { this.decisione = null; this.anteprima = null; this.passo = 1; }

  chiudi(): void { this.gruppo = null; this.anteprima = null; this.decisione = null; this.passo = 1; }
}
