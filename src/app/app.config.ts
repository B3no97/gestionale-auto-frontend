// src/app/app.config.ts
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';

/**
 * ✅ Configurazione minimale
 * Tutti i provider sono nel main.ts per evitare duplicazioni
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true })
  ]
};