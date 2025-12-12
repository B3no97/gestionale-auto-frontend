// src/app/pages/register/register.component.ts
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, RegisterRequest } from '../../services/auth.service';

// NG-ZORRO
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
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
    NzCardModule,
    NzAlertModule,
    NzIconModule
  ],
  template: `
    <div class="register-container">
      <div class="register-card-wrapper">
        <nz-card class="register-card">
          <div class="register-header">
            <div class="logo">
              <span nz-icon nzType="user-add" nzTheme="outline"></span>
            </div>
            <h1>Registrazione</h1>
            <p>Crea un nuovo account</p>
          </div>

          <nz-alert
            *ngIf="errorMessage"
            nzType="error"
            [nzMessage]="errorMessage"
            nzShowIcon
            nzCloseable
            (nzOnClose)="errorMessage = ''"
            style="margin-bottom: 24px;">
          </nz-alert>

          <form nz-form [formGroup]="registerForm" (ngSubmit)="onSubmit()">
            <nz-form-item>
              <nz-form-label nzRequired>Nome Completo</nz-form-label>
              <nz-form-control nzErrorTip="Inserisci il nome completo">
                <nz-input-group nzPrefixIcon="user">
                  <input
                    nz-input
                    type="text"
                    formControlName="nomeCompleto"
                    placeholder="Mario Rossi" />
                </nz-input-group>
              </nz-form-control>
            </nz-form-item>

            <nz-form-item>
              <nz-form-label nzRequired>Username</nz-form-label>
              <nz-form-control nzErrorTip="Username tra 3 e 50 caratteri">
                <nz-input-group nzPrefixIcon="user">
                  <input
                    nz-input
                    type="text"
                    formControlName="username"
                    placeholder="mariorossi" />
                </nz-input-group>
              </nz-form-control>
            </nz-form-item>

            <nz-form-item>
              <nz-form-label nzRequired>Email</nz-form-label>
              <nz-form-control nzErrorTip="Inserisci un'email valida">
                <nz-input-group nzPrefixIcon="mail">
                  <input
                    nz-input
                    type="email"
                    formControlName="email"
                    placeholder="mario@example.com" />
                </nz-input-group>
              </nz-form-control>
            </nz-form-item>

            <nz-form-item>
              <nz-form-label nzRequired>Password</nz-form-label>
              <nz-form-control nzErrorTip="Password minimo 6 caratteri">
                <nz-input-group nzPrefixIcon="lock" [nzSuffix]="suffixTemplate">
                  <input
                    nz-input
                    [type]="passwordVisible ? 'text' : 'password'"
                    formControlName="password"
                    placeholder="Inserisci password" />
                </nz-input-group>
                <ng-template #suffixTemplate>
                  <span
                    nz-icon
                    [nzType]="passwordVisible ? 'eye-invisible' : 'eye'"
                    (click)="togglePasswordVisibility()"
                    style="cursor: pointer;">
                  </span>
                </ng-template>
              </nz-form-control>
            </nz-form-item>

            <button
              nz-button
              nzType="primary"
              nzBlock
              nzSize="large"
              type="submit"
              [nzLoading]="loading"
              [disabled]="loading">
              <span nz-icon nzType="user-add"></span>
              Registrati
            </button>

            <div class="register-footer">
              <p>
                Hai già un account? 
                <a routerLink="/login">Accedi qui</a>
              </p>
            </div>
          </form>
        </nz-card>
      </div>
    </div>
  `,
  styles: [`
    .register-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 20px;
    }

    .register-card-wrapper {
      width: 100%;
      max-width: 500px;
    }

    .register-card {
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
      border-radius: 12px;
      overflow: hidden;
    }

    .register-header {
      text-align: center;
      margin-bottom: 32px;
    }

    .logo {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 80px;
      height: 80px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border-radius: 50%;
      margin-bottom: 16px;
    }

    .logo span {
      font-size: 40px;
      color: white;
    }

    h1 {
      font-size: 28px;
      font-weight: 600;
      color: #262626;
      margin: 0 0 8px 0;
    }

    p {
      font-size: 14px;
      color: #8c8c8c;
      margin: 0;
    }

    .register-footer {
      margin-top: 24px;
      text-align: center;
    }

    .register-footer a {
      color: #1890ff;
      text-decoration: none;
    }

    .register-footer a:hover {
      text-decoration: underline;
    }

    @media (max-width: 576px) {
      .register-card ::ng-deep .ant-card-body {
        padding: 24px;
      }
    }
  `]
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