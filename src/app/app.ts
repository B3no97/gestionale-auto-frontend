import { Component, inject } from '@angular/core';  // ✅ Aggiungi inject
import { RouterOutlet } from '@angular/router';
import { PwaInstallPromptComponent } from './pwa-install-prompt';
import { SwUpdateService } from './services/sw-update.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, PwaInstallPromptComponent],
  template: '<router-outlet></router-outlet>',
  styles: []
})
export class AppComponent {
  // ✅ Il service viene inizializzato automaticamente tramite inject
  private swUpdate = inject(SwUpdateService);
  
  // ✅ Opzionale: log per confermare inizializzazione
  constructor() {
    console.log('✅ PWA Update Service initialized (Gestionale)');
  }
}