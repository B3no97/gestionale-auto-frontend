// pwa-install-prompt.component.ts
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzAlertModule } from 'ng-zorro-antd/alert';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

@Component({
  selector: 'app-pwa-install-prompt',
  standalone: true,
  imports: [CommonModule, NzButtonModule, NzIconModule, NzAlertModule],
  template: `
    <div class="pwa-install-banner" *ngIf="showInstallPrompt">
      <nz-alert
        nzType="info"
        nzCloseable
        (nzOnClose)="dismiss()"
        nzShowIcon>
        <div class="install-content">
          <div class="install-text">
            <strong>Installa M&C Auto</strong>
            <p>Aggiungi l'app alla schermata home per un accesso rapido!</p>
          </div>
          <button 
            nz-button 
            nzType="primary" 
            nzSize="small"
            (click)="installPwa()">
            <span nz-icon nzType="download" nzTheme="outline"></span>
            Installa
          </button>
        </div>
      </nz-alert>
    </div>
  `,
  styles: [`
    .pwa-install-banner {
      position: fixed;
      bottom: 16px;
      left: 16px;
      right: 16px;
      z-index: 1000;
      max-width: 500px;
      margin: 0 auto;
      animation: slideUp 0.3s ease;
    }
    
    @keyframes slideUp {
      from {
        transform: translateY(100px);
        opacity: 0;
      }
      to {
        transform: translateY(0);
        opacity: 1;
      }
    }
    
    .install-content {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    
    .install-text {
      flex: 1;
      
      strong {
        font-size: 14px;
        display: block;
        margin-bottom: 4px;
      }
      
      p {
        margin: 0;
        font-size: 12px;
        color: #595959;
      }
    }
    
    @media (max-width: 768px) {
      .pwa-install-banner {
        left: 8px;
        right: 8px;
        bottom: 8px;
      }
      
      .install-content {
        flex-direction: column;
        align-items: stretch;
        
        button {
          width: 100%;
        }
      }
    }
  `]
})
export class PwaInstallPromptComponent implements OnInit {
  showInstallPrompt = false;
  private deferredPrompt: BeforeInstallPromptEvent | null = null;

  ngOnInit() {
    // Ascolta l'evento beforeinstallprompt
    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
      
      // Mostra il banner dopo 3 secondi
      setTimeout(() => {
        this.showInstallPrompt = true;
      }, 3000);
    });

    // Nascondi se già installata
    window.addEventListener('appinstalled', () => {
      this.showInstallPrompt = false;
      console.log('✅ PWA installata con successo!');
    });
  }

  async installPwa() {
    if (!this.deferredPrompt) return;

    // Mostra il prompt di installazione
    await this.deferredPrompt.prompt();
    
    // Aspetta la scelta dell'utente
    const { outcome } = await this.deferredPrompt.userChoice;
    
    console.log(`User choice: ${outcome}`);
    
    // Reset
    this.deferredPrompt = null;
    this.showInstallPrompt = false;
  }

  dismiss() {
    this.showInstallPrompt = false;
    
    // Nascondi per 7 giorni
    localStorage.setItem('pwa-install-dismissed', Date.now().toString());
  }
}