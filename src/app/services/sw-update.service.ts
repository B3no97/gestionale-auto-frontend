// src/app/services/sw-update.service.ts
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class SwUpdateService {
  
  constructor() {
    this.initServiceWorkerUpdate();
  }

  private initServiceWorkerUpdate(): void {
    if ('serviceWorker' in navigator) {
      // Controlla aggiornamenti ogni 30 secondi
      setInterval(() => {
        this.checkForUpdates();
      }, 30000);

      // Controlla subito all'avvio
      this.checkForUpdates();

      // Gestisci eventi del Service Worker
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        console.log('🔄 Service Worker updated, reloading...');
        window.location.reload();
      });
    }
  }

  private async checkForUpdates(): Promise<void> {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      
      if (registration) {
        // Forza il check per aggiornamenti
        await registration.update();
        
        // Se c'è un nuovo worker in attesa, attivalo
        if (registration.waiting) {
          console.log('⏳ New Service Worker waiting, activating...');
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch (error) {
      console.error('Error checking for Service Worker updates:', error);
    }
  }

  /**
   * Forza l'aggiornamento manuale
   */
  public async forceUpdate(): Promise<void> {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration?.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  }

  /**
   * Rimuovi completamente il Service Worker (per debug)
   */
  public async unregister(): Promise<void> {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        await registration.unregister();
      }
      console.log('✅ Service Workers unregistered');
    }
  }
}