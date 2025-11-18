import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { GestioneService, Auto } from '../../features/gestionale/gestione.service';

// NG-ZORRO
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzCarouselModule } from 'ng-zorro-antd/carousel';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzPageHeaderModule } from 'ng-zorro-antd/page-header';
import { NzResultModule } from 'ng-zorro-antd/result';
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzAlertModule } from 'ng-zorro-antd/alert';

@Component({
  selector: 'app-dettaglio-auto',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NzCardModule,
    NzGridModule,
    NzButtonModule,
    NzIconModule,
    NzTagModule,
    NzDescriptionsModule,
    NzDividerModule,
    NzSpinModule,
    NzCarouselModule,
    NzStatisticModule,
    NzPageHeaderModule,
    NzResultModule,
    NzModalModule,
    NzFormModule,
    NzInputModule,
    NzAlertModule
  ],
  templateUrl: './dettaglio-auto.html',
  styleUrls: ['./dettaglio-auto.scss']
})
export class DettaglioAutoComponent implements OnInit {
  private gestione = inject(GestioneService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private modal = inject(NzModalService);
  private message = inject(NzMessageService);
  private fb = inject(FormBuilder);

  auto: Auto | null = null;
  autoId: number = 0;
  loading = true;
  
  // Dati vetrina
  prezzoVetrina: number = 0;
  descrizioneVetrina: string = '';
  
  // Form contatto
  formContatto: FormGroup;
  isModalContattoVisible = false;
  sendingMessage = false;

  // ✅ Immagini dalla galleria Supabase
  images: string[] = [];
  immaginePrincipale: string = '';

  private readonly PLACEHOLDER_IMAGE = 'https://via.placeholder.com/800x600/f0f0f0/666666?text=Nessuna+Immagine';

  constructor() {
    this.formContatto = this.fb.group({
      nome: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telefono: ['', Validators.required],
      messaggio: ['', Validators.required]
    });
  }

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.autoId = parseInt(id, 10);
        this.caricaDettaglio();
      }
    });
  }

  async caricaDettaglio() {
    this.loading = true;
    try {
      // ✅ Carica dati auto
      await this.gestione.loadAuto();
      this.auto = this.gestione.getAutoById(this.autoId) || null;
      
      if (!this.auto || this.auto.stato !== 'Disponibile') {
        console.error('Auto non disponibile');
        return;
      }

      // ✅ Carica dati vetrina + immagini
      const vetrina = await this.gestione.loadVetrinaByAuto(this.autoId);
      
      if (!vetrina) {
        console.error('Dati vetrina non trovati');
        // Usa placeholder
        this.images = [this.PLACEHOLDER_IMAGE];
        return;
      }

      // ✅ Dati vetrina
      this.prezzoVetrina = vetrina.prezzoVendita;
      this.descrizioneVetrina = vetrina.descrizione;
      this.immaginePrincipale = vetrina.immaginePrincipale;

      // ✅ Galleria immagini
      if (vetrina.immagini && vetrina.immagini.length > 0) {
        this.images = vetrina.immagini
          .sort((a, b) => a.ordine - b.ordine)
          .map(img => img.urlImmagine);
      } else {
        // Fallback: usa solo immagine principale
        this.images = [this.immaginePrincipale];
      }

      console.log('✅ Dettaglio caricato:', {
        auto: this.auto.marca + ' ' + this.auto.modello,
        prezzo: this.prezzoVetrina,
        immagini: this.images.length
      });

    } catch (error) {
      console.error('❌ Errore caricamento dettaglio:', error);
      this.images = [this.PLACEHOLDER_IMAGE];
    } finally {
      this.loading = false;
    }
  }

  tornaIndietro() {
    this.location.back();
  }

  getCostoAcquisto(): number {
    return this.gestione.getCostoAcquistoByAuto(this.autoId);
  }

  getCostiAggiuntivi(): number {
    return this.gestione.getCostiAggiuntivi(this.autoId);
  }

  getPrezzoVendita(): number {
    // ✅ Usa prezzo dalla vetrina
    if (this.prezzoVetrina > 0) {
      return this.prezzoVetrina;
    }
    
    // Fallback: calcola con margine
    const costoTotale = this.getCostoAcquisto() + this.getCostiAggiuntivi();
    return Math.round(costoTotale * 1.2);
  }

  getGiorniFerma(): number {
    if (!this.auto) return 0;
    const oggi = new Date();
    const dataAcquisto = new Date(this.auto.dataAcquisto);
    return Math.floor((oggi.getTime() - dataAcquisto.getTime()) / (1000 * 60 * 60 * 24));
  }

  // ✅ Non più necessario - usiamo immagini reali
  getImageUrl(auto: Auto, index: number): string {
    return this.images[index] || this.PLACEHOLDER_IMAGE;
  }

  apriModalContatto() {
    this.isModalContattoVisible = true;
  }

  chiudiModalContatto() {
    this.isModalContattoVisible = false;
    this.formContatto.reset();
  }

  async inviaRichiesta() {
    if (!this.formContatto.valid || !this.auto) {
      this.message.warning('Compila tutti i campi obbligatori');
      return;
    }

    this.sendingMessage = true;
    try {
      const formValue = this.formContatto.value;
      
      console.log('Richiesta contatto:', {
        auto: this.auto,
        contatto: formValue
      });

      // Simula invio
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      this.message.success('Richiesta inviata con successo! Ti contatteremo presto.');
      this.chiudiModalContatto();
    } catch (error) {
      console.error('Errore invio richiesta:', error);
      this.message.error('Errore durante l\'invio della richiesta');
    } finally {
      this.sendingMessage = false;
    }
  }

  chiamaOra() {
    window.location.href = 'tel:+393331234567';
  }

  inviaWhatsApp() {
    if (!this.auto) return;
    const messaggio = encodeURIComponent(
      `Ciao, sono interessato a ${this.auto.marca} ${this.auto.modello} (${this.auto.targa})`
    );
    window.open(`https://wa.me/393331234567?text=${messaggio}`, '_blank');
  }
}