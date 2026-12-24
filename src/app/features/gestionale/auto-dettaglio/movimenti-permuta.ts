import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzPageHeaderModule } from 'ng-zorro-antd/page-header';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { GestioneService, Auto, Movimento, TransazionePermuta } from '../gestione.service';

import { PageHeaderComponent } from '../../../shared/page-header';
import { StatCardComponent } from '../../../shared/stat-card';
import { StatoAutoComponent } from '../../../shared/stato-auto';

@Component({
  selector: 'movimenti-permuta',
  standalone: true,
  imports: [
    PageHeaderComponent, StatCardComponent, StatoAutoComponent,
    CommonModule,
    NzCardModule,
    NzTableModule,
    NzButtonModule,
    NzTagModule,
    NzIconModule,
    NzPageHeaderModule,
    NzSpaceModule,
    NzPopconfirmModule,
    NzAlertModule,
    NzDividerModule,
    NzSpinModule
  ],
template: `
  <div class="page">
      <app-page-header heading="Riepilogo movimenti permuta" [back]="true" (backClick)="tornaIndietro()"
        [subtitle]="autoVenduta && autoRicevuta ? autoVenduta.marca + ' ' + autoVenduta.modello + ' ↔ ' + autoRicevuta.marca + ' ' + autoRicevuta.modello : ''">
      </app-page-header>


    <nz-spin [nzSpinning]="loading">

    <div class="stat-grid" *ngIf="autoVenduta && autoRicevuta">
          <app-stat label="Totale costi" [value]="getTotaleCostiCongiunti() | currency:'EUR':'symbol':'1.0-0':'it-IT'">
            Venduta {{ getTotaleCostiAuto(autoVenduta.id) | currency:'EUR':'symbol':'1.0-0':'it-IT' }} · ricevuta {{ getTotaleCostiAuto(autoRicevuta.id) | currency:'EUR':'symbol':'1.0-0':'it-IT' }}
          </app-stat>
          <app-stat label="Totale ricavi" [value]="getTotaleRicaviCongiunti() | currency:'EUR':'symbol':'1.0-0':'it-IT'">
            Venduta {{ getTotaleRicaviAuto(autoVenduta.id) | currency:'EUR':'symbol':'1.0-0':'it-IT' }} · ricevuta {{ getTotaleRicaviAuto(autoRicevuta.id) | currency:'EUR':'symbol':'1.0-0':'it-IT' }}
          </app-stat>
          <app-stat label="Margine netto"
            [value]="autoRicevuta.stato === 'Venduta' ? (getMargineCongiuntoNetto() | currency:'EUR':'symbol':'1.0-0':'it-IT') : '---'"
            [tone]="autoRicevuta.stato !== 'Venduta' ? null : getMargineCongiuntoNetto() >= 0 ? 'positive' : 'negative'">
            <span *ngIf="autoRicevuta.stato !== 'Venduta'"><span nz-icon nzType="clock-circle"></span> In attesa della vendita</span>
            <span *ngIf="autoRicevuta.stato === 'Venduta'">ROI {{ getMarginePercentualeCongiunti() | number:'1.0-1':'it-IT' }}%</span>
          </app-stat>
        </div>

        <!-- Card Auto Venduta -->
      <nz-card 
        *ngIf="autoVenduta"
        [nzTitle]="'Auto venduta: ' + autoVenduta.marca + ' ' + autoVenduta.modello"
        class="auto-card">
        <div class="card-header-info">
          <div>
            <div><strong>Targa:</strong> {{ autoVenduta.targa }}</div>
            <div><strong>Anno:</strong> {{ autoVenduta.annoImmatricolazione }}</div>
          </div>
          <app-stato-auto stato="Venduta"></app-stato-auto>
        </div>
        
        <!-- Movimenti Auto Venduta -->
        <nz-divider nzText="Movimenti"></nz-divider>
        <div class="table-responsive">
          <nz-table 
            [nzData]="movimentiAutoVenduta" 
            [nzShowPagination]="false"
            nzSize="small">
            <thead>
              <tr>
                <th>Data</th>
                <th>Tipo</th>
                <th>Categoria</th>
                <th>Descrizione</th>
                <th nzAlign="right">Importo</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let mov of movimentiAutoVenduta">
                <td>{{ formatDate(mov.data) }}</td>
                <td>
                  <nz-tag [nzColor]="mov.tipo === 'Costo' ? 'red' : 'green'">
                    {{ mov.tipo }}
                  </nz-tag>
                </td>
                <td>{{ mov.categoria }}</td>
                <td>{{ mov.descrizione || '-' }}</td>
                <td nzAlign="right">
                  <strong [style.color]="mov.tipo === 'Costo' ? '#b42318' : '#1a7f4e'">
                    {{ mov.importo | currency:'EUR':'symbol':'1.2-2':'it-IT' }}
                  </strong>
                </td>
              </tr>
            </tbody>
          </nz-table>
        </div>
      </nz-card>

      <!-- Card Auto Ricevuta -->
      <nz-card 
        *ngIf="autoRicevuta"
        [nzTitle]="'Auto ricevuta: ' + autoRicevuta.marca + ' ' + autoRicevuta.modello"
        class="auto-card">
        <div class="card-header-info">
          <div>
            <div><strong>Targa:</strong> {{ autoRicevuta.targa }}</div>
            <div><strong>Anno:</strong> {{ autoRicevuta.annoImmatricolazione }}</div>
          </div>
          <app-stato-auto [stato]="autoRicevuta.stato"></app-stato-auto>
        </div>

        <!-- Movimenti Auto Ricevuta -->
        <nz-divider nzText="Movimenti"></nz-divider>
        <div class="table-responsive">
          <nz-table 
            [nzData]="movimentiAutoRicevuta" 
            [nzShowPagination]="false"
            nzSize="small">
            <thead>
              <tr>
                <th>Data</th>
                <th>Tipo</th>
                <th>Categoria</th>
                <th>Descrizione</th>
                <th nzAlign="right">Importo</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let mov of movimentiAutoRicevuta">
                <td>{{ formatDate(mov.data) }}</td>
                <td>
                  <nz-tag [nzColor]="mov.tipo === 'Costo' ? 'red' : 'green'">
                    {{ mov.tipo }}
                  </nz-tag>
                </td>
                <td>{{ mov.categoria }}</td>
                <td>{{ mov.descrizione || '-' }}</td>
                <td nzAlign="right">
                  <strong [style.color]="mov.tipo === 'Costo' ? '#b42318' : '#1a7f4e'">
                    {{ mov.importo | currency:'EUR':'symbol':'1.2-2':'it-IT' }}
                  </strong>
                </td>
              </tr>
            </tbody>
          </nz-table>
        </div>

        <!-- Pulsante per gestire movimenti auto ricevuta -->
        <nz-divider></nz-divider>
        <button 
          nz-button 
          nzType="primary"
          (click)="gestisciMovimentiAutoRicevuta()">
          <span nz-icon nzType="plus"></span>
          Aggiungi Movimenti all'Auto Ricevuta
        </button>
      </nz-card>

      <!-- Pulsante Elimina Transazione -->
      <nz-card class="danger-zone-card">
        <nz-alert
          nzType="warning"
          nzDescription="L'eliminazione di questa transazione di permuta eliminerà definitivamente l'auto ricevuta e tutti i movimenti associati. L'auto venduta tornerà in stato 'Disponibile'."
          nzShowIcon
          style="margin-bottom: 16px;">
        </nz-alert>
        
        <button 
          nz-button 
          nzDanger
          nz-popconfirm
          nzPopconfirmTitle="Sei sicuro di voler eliminare questa transazione di permuta? L'auto ricevuta verrà eliminata definitivamente e l'auto venduta tornerà in stato 'Disponibile'."
          nzPopconfirmPlacement="top"
          (nzOnConfirm)="eliminaTransazionePermuta()"
          [nzLoading]="loading">
          <span nz-icon nzType="delete"></span>
          Elimina Transazione di Permuta
        </button>
      </nz-card>
    </nz-spin>
  </div>
  `,
  styles: [`
    .card-header-info { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .table-responsive { overflow-x: auto; }
    .danger-zone-card { border-color: var(--negative); }
  `]
})
export class MovimentiPermutaComponent implements OnInit {
  private gestioneService = inject(GestioneService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private message = inject(NzMessageService);

  transazioneId: number = 0;
  transazione: TransazionePermuta | null = null;
  autoVenduta: Auto | null = null;
  autoRicevuta: Auto | null = null;
  movimentiAutoVenduta: Movimento[] = [];
  movimentiAutoRicevuta: Movimento[] = [];
  loading = false;

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.transazioneId = parseInt(id, 10);
        this.caricaDati();
      }
    });
  }

  async caricaDati() {
    this.loading = true;
    try {
        await this.gestioneService.loadTransazioniPermuta();

        // Usa il metodo del service per trovare la transazione
        const transazioneFromSignal = this.gestioneService.transazioniPermuta().find(
        t => t.id === this.transazioneId
        );

        if (transazioneFromSignal) {
        this.transazione = transazioneFromSignal;
        } else {
        this.message.error('Transazione non trovata');
        await this.router.navigate(['/admin/auto']);
        return;
        }
      
      if (!this.transazione) {
        this.message.error('Transazione non trovata');
        await this.router.navigate(['/admin/auto']);
        return;
      }


    // Carica le auto - gestisci undefined con l'operatore ?? (nullish coalescing)
    this.autoVenduta = this.gestioneService.getAutoById(this.transazione.autoVendutaId) ?? null;
    this.autoRicevuta = this.gestioneService.getAutoById(this.transazione.autoRicevutaId) ?? null;


      if (!this.autoVenduta || !this.autoRicevuta) {
        this.message.error('Auto non trovate');
        await this.router.navigate(['/admin/auto']);
        return;
      }

      // Carica i movimenti
      this.movimentiAutoVenduta = await this.gestioneService.loadMovimentiByVeicolo(
        this.transazione.autoVendutaId
      );
      this.movimentiAutoRicevuta = await this.gestioneService.loadMovimentiByVeicolo(
        this.transazione.autoRicevutaId
      );
    } catch (error) {
      console.error('Errore caricamento dati:', error);
      this.message.error('Errore durante il caricamento dei dati');
    } finally {
      this.loading = false;
    }
  }

// MOVIMENTI-PERMUTA.COMPONENT.TS
// Sostituisci il metodo eliminaTransazionePermuta() con questa versione corretta

    async eliminaTransazionePermuta() {
    if (!this.transazione || !this.autoVenduta) {
        this.message.error('Dati transazione mancanti');
        return;
    }

    this.loading = true;
    try {
        // ✅ CORRETTO: Elimina la transazione permuta tramite API dedicata
        // Il backend si occuperà di:
        // 1. Eliminare la transazione
        // 2. Eliminare il movimento vendita
        // 3. Ripristinare stato auto venduta a "Disponibile"
        // 4. Eliminare auto ricevuta (CASCADE elimina anche i suoi movimenti)
        
        await this.gestioneService.deleteTransazionePermuta(this.transazione.id);

        this.message.success('Transazione eliminata. Auto venduta ripristinata a "Disponibile".');
        
        // Naviga ai movimenti standard dell'auto venduta
        await this.router.navigate(['/admin/auto', this.autoVenduta.id, 'movimenti']);
        
    } catch (error) {
        console.error('❌ Errore eliminazione transazione:', error);
        this.message.error('Errore durante l\'eliminazione della transazione');
    } finally {
        this.loading = false;
    }
    }

  gestisciMovimentiAutoRicevuta() {
    if (this.autoRicevuta) {
      this.router.navigate(['/admin/auto', this.autoRicevuta.id, 'movimenti']);
    }
  }

  tornaIndietro() {
    this.location.back();
  }

  // ========== CALCOLI ==========

  getCostoAcquistoAuto(veicoloId: number): number {
    return this.gestioneService.getCostoAcquistoByAuto(veicoloId);
  }

  getCostiAggiuntiviAuto(veicoloId: number): number {
    return this.gestioneService.getCostiAggiuntivi(veicoloId);
  }

  getTotaleCostiAuto(veicoloId: number): number {
    return this.gestioneService.getTotaleCostiByAuto(veicoloId);
  }

  getTotaleRicaviAuto(veicoloId: number): number {
    return this.gestioneService.getTotaleRicaviByAuto(veicoloId);
  }

  getMargineAuto(veicoloId: number): number {
    return this.gestioneService.getMargineNettoByAuto(veicoloId);
  }

  // ========== HELPER ==========

  getStatoColor(stato: string): string {
    return stato === 'Disponibile' ? 'green' : 'blue';
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('it-IT');
  }

    /**
     * Calcola il totale dei costi di entrambe le auto
     */
    getTotaleCostiCongiunti(): number {
    if (!this.autoVenduta || !this.autoRicevuta) return 0;
    const costiVenduta = this.getTotaleCostiAuto(this.autoVenduta.id);
    const costiRicevuta = this.getTotaleCostiAuto(this.autoRicevuta.id);
    return costiVenduta + costiRicevuta;
    }

    /**
     * Calcola il totale dei ricavi di entrambe le auto
     */
    getTotaleRicaviCongiunti(): number {
    if (!this.autoVenduta || !this.autoRicevuta) return 0;
    const ricaviVenduta = this.getTotaleRicaviAuto(this.autoVenduta.id);
    const ricaviRicevuta = this.getTotaleRicaviAuto(this.autoRicevuta.id);
    return ricaviVenduta + ricaviRicevuta;
    }

    /**
     * Calcola il margine netto congiunto (ricavi - costi)
     * Restituisce il margine solo se l'auto ricevuta è venduta
     */
    getMargineCongiuntoNetto(): number {
    if (!this.autoRicevuta || this.autoRicevuta.stato !== 'Venduta') return 0;
    return this.getTotaleRicaviCongiunti() - this.getTotaleCostiCongiunti();
    }

    /**
     * Calcola il margine percentuale congiunto
     * Formula: (Margine Netto / Totale Costi) * 100
     */
    getMarginePercentualeCongiunti(): number {
    if (!this.autoRicevuta || this.autoRicevuta.stato !== 'Venduta') return 0;
    const costi = this.getTotaleCostiCongiunti();
    if (costi === 0) return 0;
    const margine = this.getMargineCongiuntoNetto();
    return (margine / costi) * 100;
    }

}


