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

@Component({
  selector: 'movimenti-permuta',
  standalone: true,
  imports: [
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
  <div class="container">
    <nz-page-header 
    nzBackIcon 
    (nzBack)="tornaIndietro()"
    nzTitle="Riepilogo movimenti permuta"
    [nzSubtitle]="autoVenduta?.marca + ' ' + autoVenduta?.modello + ' ↔ ' + autoRicevuta?.marca + ' ' + autoRicevuta?.modello">
    </nz-page-header>


    <nz-spin [nzSpinning]="loading">

    <!-- Statistiche Congiunte della Transazione -->
    <div class="stats-section" *ngIf="autoVenduta && autoRicevuta">
    <div class="stats-header">
        <div class="header-text">
        <h3>Riepilogo Economico</h3>
        <p class="header-subtitle">Analisi completa della transazione di permuta</p>
        </div>
    </div>

    <div class="stats-grid">
        <!-- Totale Costi -->
        <div class="stat-card">
        <div class="stat-header">
            <span class="stat-icon danger">💰</span>
            <span class="stat-title">Totale Costi</span>
        </div>
        <div class="stat-value danger">
            {{ getTotaleCostiCongiunti() | currency:'EUR':'symbol':'1.0-0':'it-IT' }}
        </div>
        <div class="stat-details">
            <div class="detail-row">
            <span class="detail-label">Auto Venduta</span>
            <span class="detail-value">{{ getTotaleCostiAuto(autoVenduta.id) | currency:'EUR':'symbol':'1.0-0':'it-IT' }}</span>
            </div>
            <div class="detail-row">
            <span class="detail-label">Auto Ricevuta</span>
            <span class="detail-value">{{ getTotaleCostiAuto(autoRicevuta.id) | currency:'EUR':'symbol':'1.0-0':'it-IT' }}</span>
            </div>
        </div>
        </div>

        <!-- Totale Ricavi -->
        <div class="stat-card">
        <div class="stat-header">
            <span class="stat-icon success">💵</span>
            <span class="stat-title">Totale Ricavi</span>
        </div>
        <div class="stat-value success">
            {{ getTotaleRicaviCongiunti() | currency:'EUR':'symbol':'1.0-0':'it-IT' }}
        </div>
        <div class="stat-details">
            <div class="detail-row">
            <span class="detail-label">Auto Venduta</span>
            <span class="detail-value">{{ getTotaleRicaviAuto(autoVenduta.id) | currency:'EUR':'symbol':'1.0-0':'it-IT' }}</span>
            </div>
            <div class="detail-row">
            <span class="detail-label">Auto Ricevuta</span>
            <span class="detail-value">{{ getTotaleRicaviAuto(autoRicevuta.id) | currency:'EUR':'symbol':'1.0-0':'it-IT' }}</span>
            </div>
        </div>
        </div>

        <!-- Margine Netto -->
        <div class="stat-card" [class.pending]="autoRicevuta.stato !== 'Venduta'">
        <div class="stat-header">
            <span class="stat-icon" [class.pending]="autoRicevuta.stato !== 'Venduta'">📈</span>
            <span class="stat-title">Margine Netto</span>
        </div>
        <div 
            class="stat-value"
            [class.success]="autoRicevuta.stato === 'Venduta' && getMargineCongiuntoNetto() >= 0"
            [class.danger]="autoRicevuta.stato === 'Venduta' && getMargineCongiuntoNetto() < 0"
            [class.pending]="autoRicevuta.stato !== 'Venduta'">
            {{ autoRicevuta.stato === 'Venduta' ? (getMargineCongiuntoNetto() | currency:'EUR':'symbol':'1.0-0':'it-IT') : '---' }}
        </div>
        
        <!-- Stato Pending -->
        <div class="stat-details" *ngIf="autoRicevuta.stato !== 'Venduta'">
            <div class="pending-state">
            <span nz-icon nzType="clock-circle" nzTheme="outline"></span>
            <span>In attesa della vendita</span>
            </div>
        </div>
        
        <!-- ROI quando completato -->
        <div class="stat-details" *ngIf="autoRicevuta.stato === 'Venduta'">
            <div class="detail-row highlight">
            <span class="detail-label">ROI</span>
            <span 
                class="detail-value-large" 
                [class.positive]="getMarginePercentualeCongiunti() >= 0"
                [class.negative]="getMarginePercentualeCongiunti() < 0">
                {{ getMarginePercentualeCongiunti() | number:'1.0-1':'it-IT' }}%
            </span>
            </div>
        </div>
        </div>
    </div>
    </div>

      <nz-divider *ngIf="autoVenduta && autoRicevuta"></nz-divider>
    
      <!-- Card Auto Venduta -->
      <nz-card 
        *ngIf="autoVenduta"
        [nzTitle]="'🚗 Auto Venduta: ' + autoVenduta.marca + ' ' + autoVenduta.modello"
        class="auto-card">
        <div class="card-header-info">
          <div>
            <div><strong>Targa:</strong> {{ autoVenduta.targa }}</div>
            <div><strong>Anno:</strong> {{ autoVenduta.annoImmatricolazione }}</div>
          </div>
          <nz-tag nzColor="blue">Venduta</nz-tag>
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
                  <strong [style.color]="mov.tipo === 'Costo' ? '#ff4d4f' : '#52c41a'">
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
        [nzTitle]="'🔄 Auto Ricevuta: ' + autoRicevuta.marca + ' ' + autoRicevuta.modello"
        class="auto-card">
        <div class="card-header-info">
          <div>
            <div><strong>Targa:</strong> {{ autoRicevuta.targa }}</div>
            <div><strong>Anno:</strong> {{ autoRicevuta.annoImmatricolazione }}</div>
          </div>
          <nz-tag [nzColor]="getStatoColor(autoRicevuta.stato)">
            {{ autoRicevuta.stato }}
          </nz-tag>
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
                  <strong [style.color]="mov.tipo === 'Costo' ? '#ff4d4f' : '#52c41a'">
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
  .container {
    max-width: 1400px;
    margin: 0 auto;
    padding: 16px;
  }

  /* Alert Transazione */
  .transaction-alert {
    margin-bottom: 24px;
    border-radius: 8px;
  }

  .alert-content {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
  }

  .alert-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .alert-label {
    font-size: 12px;
    color: #8c8c8c;
  }

  .alert-value {
    font-weight: 600;
    font-size: 14px;
    color: #262626;
  }

  /* ========== SEZIONE STATISTICHE MINIMAL ========== */
  .stats-section {
    background: #ffffff;
    border: 1px solid #f0f0f0;
    border-radius: 8px;
    padding: 24px;
    margin-bottom: 24px;
  }

  .stats-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
    padding-bottom: 16px;
    border-bottom: 1px solid #f0f0f0;
    flex-wrap: wrap;
    gap: 12px;
  }

  .header-text h3 {
    margin: 0 0 4px 0;
    font-size: 18px;
    font-weight: 600;
    color: #262626;
    letter-spacing: -0.02em;
  }

  .header-subtitle {
    margin: 0;
    font-size: 13px;
    color: #8c8c8c;
    font-weight: 400;
  }

  /* Grid Statistiche */
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 16px;
  }

  /* Card Statistiche Minimal */
  .stat-card {
    background: #fafafa;
    border: 1px solid #f0f0f0;
    border-radius: 6px;
    padding: 20px;
    transition: all 0.2s ease;
  }

  .stat-card:hover {
    border-color: #d9d9d9;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  }

  .stat-card.pending {
    background: #fffef7;
    border-color: #ffe58f;
  }

  /* Header Card */
  .stat-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }

  .stat-icon {
    font-size: 20px;
    line-height: 1;
    opacity: 0.85;
  }

  .stat-icon.danger {
    filter: grayscale(0.3);
  }

  .stat-icon.success {
    filter: grayscale(0.2);
  }

  .stat-icon.pending {
    opacity: 0.6;
  }

  .stat-title {
    font-size: 13px;
    font-weight: 500;
    color: #595959;
    letter-spacing: 0.02em;
  }

  /* Valore principale */
  .stat-value {
    font-size: 32px;
    font-weight: 700;
    line-height: 1.2;
    margin-bottom: 16px;
    letter-spacing: -0.03em;
  }

  .stat-value.success {
    color: #52c41a;
  }

  .stat-value.danger {
    color: #ff4d4f;
  }

  .stat-value.pending {
    color: #d9d9d9;
    font-size: 36px;
  }

  /* Dettagli */
  .stat-details {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid #f0f0f0;
  }

  .detail-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13px;
  }

  .detail-row.highlight {
    padding: 8px 12px;
    background: #f5f5f5;
    border-radius: 4px;
    margin-top: 4px;
  }

  .detail-label {
    color: #8c8c8c;
    font-weight: 400;
  }

  .detail-value {
    color: #262626;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .detail-value-large {
    font-size: 16px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .detail-value-large.positive {
    color: #52c41a;
  }

  .detail-value-large.negative {
    color: #ff4d4f;
  }

  /* Stato Pending */
  .pending-state {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #faad14;
    font-size: 13px;
    padding: 8px 12px;
    background: #fffbe6;
    border-radius: 4px;
    border: 1px dashed #ffe58f;
  }

  /* Card Auto */
  .auto-card {
    margin-bottom: 16px;
    border-radius: 8px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
  }

  .auto-card ::ng-deep .ant-card-head-title {
    white-space: normal !important;
    word-wrap: break-word;
    overflow-wrap: break-word;
    line-height: 1.4;
  }
  
  .card-header-info {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
    flex-wrap: wrap;
    gap: 12px;
  }

  /* Tabelle Responsive */
  .table-responsive {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  /* Danger Zone */
  .danger-zone-card {
    margin-top: 24px;
    border: 2px solid #ff4d4f;
    border-radius: 8px;
  }

  /* Responsive Breakpoints */
  @media (max-width: 768px) {
    .container {
      padding: 12px;
    }

    .stats-section {
      padding: 16px;
    }

    .stats-header {
      padding-bottom: 12px;
      margin-bottom: 16px;
    }

    .header-text h3 {
      font-size: 16px;
    }

    .header-subtitle {
      font-size: 12px;
    }

    .stats-grid {
      grid-template-columns: 1fr;
      gap: 12px;
    }

    .stat-card {
      padding: 16px;
    }

    .stat-icon {
      font-size: 18px;
    }

    .stat-value {
      font-size: 28px;
    }

    .alert-content {
      flex-direction: column;
      gap: 12px;
    }

    .card-header-info {
      flex-direction: column;
      align-items: flex-start;
    }

    .table-responsive {
      margin: 0 -16px;
      padding: 0 16px;
    }
  }

  @media (max-width: 480px) {
    .stat-value {
      font-size: 24px;
    }

    .stat-icon {
      font-size: 16px;
    }

    .detail-row {
      font-size: 12px;
    }

    .detail-value-large {
      font-size: 14px;
    }
  }

  /* Miglioramenti accessibilità */
  @media (prefers-reduced-motion: reduce) {
    .stat-card {
      transition: none;
    }
  }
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


