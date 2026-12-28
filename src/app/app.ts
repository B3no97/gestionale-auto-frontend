import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { isStagingEnvironment } from '../environments/staging-runtime-config';

interface RuntimeInfo { status?: string; environment?: string; apiVersion?: string; buildVersion?: string; commit?: string; }
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    @if (showStagingBanner) {
      <section class="vecto-env-banner" role="status" aria-label="Ambiente di test">
        <strong>AMBIENTE STAGING — DATI DI TEST</strong>
        <span>Frontend {{ environment.apiContractVersion }}</span>
        <span>Backend {{ backendEnvironment() }} · {{ backendVersion() }}</span>
        <span class="health" [class.ok]="health() === 'UP'">{{ health() }}</span>
      </section>
    }
    <router-outlet></router-outlet>
  `,
  styles: [`
    .vecto-env-banner{position:relative;z-index:10000;display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;padding:8px 16px;background:#fff0c2;color:#593d00;border-bottom:1px solid #d6a52a;font:600 12px/1.4 system-ui,sans-serif}
    .vecto-env-banner .health{font-weight:800}.vecto-env-banner .health.ok{color:#176b36}
  `]
})
export class AppComponent implements OnInit {
  readonly environment = environment;
  readonly showStagingBanner = isStagingEnvironment(environment.deploymentEnvironment);
  readonly backendVersion = signal('NON CONFIGURATO');
  readonly backendEnvironment = signal('NON CONFIGURATO');
  readonly health = signal('API NON CONFIGURATA');
  private readonly http = inject(HttpClient);

  ngOnInit(): void {
    if (environment.deploymentEnvironment !== 'STAGING' || !environment.apiUrl) return;
    this.http.get<RuntimeInfo>(environment.apiUrl + '/auth/version').subscribe({
      next: value => {\n        this.backendVersion.set(value.buildVersion || value.apiVersion || 'SCONOSCIUTA');\n        this.backendEnvironment.set(value.environment || 'NON DICHIARATO');\n      },
      error: () => { this.backendVersion.set('NON RAGGIUNGIBILE'); this.backendEnvironment.set('NON RAGGIUNGIBILE'); }
    });
    this.http.get<RuntimeInfo>(environment.apiUrl + '/auth/health').subscribe({
      next: value => this.health.set(value.status || 'UNKNOWN'),
      error: () => this.health.set('DOWN')
    });
  }
}
