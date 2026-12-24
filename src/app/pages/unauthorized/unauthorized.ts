// src/app/pages/unauthorized/unauthorized.component.ts
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { NzResultModule } from 'ng-zorro-antd/result';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [
    CommonModule,
    NzResultModule,
    NzButtonModule
  ],
  template: `
    <div class="unauthorized-container">
      <nz-result
        nzStatus="403"
        nzTitle="Accesso non consentito"
        nzSubTitle="Non hai i permessi per accedere a questa pagina.">
        <div nz-result-extra>
          <button nz-button nzType="primary" (click)="goBack()">
            Torna Indietro
          </button>
          <button nz-button style="margin-left: 8px" (click)="logout()">
            Esci
          </button>
        </div>
      </nz-result>
    </div>
  `,
  styles: [`
    .unauthorized-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--canvas);
    }
  `]
})
export class UnauthorizedComponent {
  private router = inject(Router);
  private authService = inject(AuthService);

  goBack(): void {
    this.router.navigate(['/admin/dashboard']);
  }

  logout(): void {
    this.authService.logout();
  }
}