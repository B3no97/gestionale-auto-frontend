// src/app/pages/register/register.component.ts
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, RegisterRequest } from '../../services/auth.service';

// NG-ZORRO
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { AuthBrandComponent } from '../../shared/auth-brand';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzIconModule } from 'ng-zorro-antd/icon';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    NzFormModule,
    NzInputModule,
    NzButtonModule,
    AuthBrandComponent,
    RouterLink,
    NzAlertModule,
    NzIconModule
  ],
  template: `
    <main class="login">
      <app-auth-brand></app-auth-brand>
      <section class="access">
        <div class="panel">
          <header>
            <h1>Crea account</h1>
            <p>Registra un nuovo utente.</p>
          </header>

          @if (errorMessage) {
            <div role="alert" class="alert">
              <nz-alert nzType="error" [nzMessage]="errorMessage" nzShowIcon nzCloseable
                (nzOnClose)="errorMessage = ''"></nz-alert>
            </div>
          }

          <form nz-form nzLayout="vertical" [formGroup]="registerForm" (ngSubmit)="onSubmit()" novalidate>
            <nz-form-item>
              <nz-form-label nzFor="nomeCompleto">Nome completo</nz-form-label>
              <nz-form-control nzErrorTip="Inserisci il nome completo">
                <input nz-input id="nomeCompleto" type="text" formControlName="nomeCompleto" autocomplete="name" />
              </nz-form-control>
            </nz-form-item>
            <nz-form-item>
              <nz-form-label nzFor="username">Username</nz-form-label>
              <nz-form-control nzErrorTip="Username tra 3 e 50 caratteri">
                <input nz-input id="username" type="text" formControlName="username" autocomplete="username" />
              </nz-form-control>
            </nz-form-item>
            <nz-form-item>
              <nz-form-label nzFor="email">Email</nz-form-label>
              <nz-form-control nzErrorTip="Inserisci un'email valida">
                <input nz-input id="email" type="email" formControlName="email" autocomplete="email" />
              </nz-form-control>
            </nz-form-item>
            <nz-form-item>
              <nz-form-label nzFor="password">Password</nz-form-label>
              <nz-form-control nzErrorTip="Password minimo 6 caratteri">
                <nz-input-group [nzSuffix]="toggle">
                  <input nz-input id="password" [type]="passwordVisible ? 'text' : 'password'"
                    formControlName="password" autocomplete="new-password" />
                </nz-input-group>
                <ng-template #toggle>
                  <button type="button" class="eye" (click)="togglePasswordVisibility()"
                    [attr.aria-label]="passwordVisible ? 'Nascondi password' : 'Mostra password'">
                    <span nz-icon [nzType]="passwordVisible ? 'eye-invisible' : 'eye'"></span>
                  </button>
                </ng-template>
              </nz-form-control>
            </nz-form-item>

            <button nz-button nzType="primary" nzBlock nzSize="large" type="submit" class="submit"
              [nzLoading]="loading" [disabled]="loading">
              Registrati
            </button>
          </form>

          <p class="switch">Hai già un account? <a routerLink="/login">Accedi</a></p>
        </div>
      </section>
    </main>
  `,
  styleUrls: ['../auth.scss']
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  registerForm: FormGroup;
  loading = false;
  errorMessage = '';
  passwordVisible = false;

  constructor() {
    this.registerForm = this.fb.group({
      nomeCompleto: ['', [Validators.required]],
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  async onSubmit(): Promise<void> {
    if (this.registerForm.invalid) {
      Object.values(this.registerForm.controls).forEach(control => {
        control.markAsDirty();
        control.updateValueAndValidity();
      });
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const request: RegisterRequest = this.registerForm.value;

    try {
      const success = await this.authService.register(request);
      
      if (success) {
        console.log('✅ Registrazione completata');
        this.router.navigate(['/admin/inventario']);
      }
    } catch (error: any) {
      console.error('❌ Errore registrazione:', error);
      this.errorMessage = error.message || 'Errore durante la registrazione';
    } finally {
      this.loading = false;
    }
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }
}