import { Component, ElementRef, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';

// NG-ZORRO
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzIconModule } from 'ng-zorro-antd/icon';

import { AuthBrandComponent } from '../../shared/auth-brand';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    AuthBrandComponent,
    ReactiveFormsModule,
    NzFormModule,
    NzInputModule,
    NzButtonModule,
    NzAlertModule,
    NzIconModule
  ],
  templateUrl: './login.html',
  styleUrls: ['../auth.scss']
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  capsLock = false;
  loginForm: FormGroup;
  loading = false;
  errorMessage = '';
  passwordVisible = false;
  returnUrl: string = '/admin/dashboard';

  constructor() {
    this.loginForm = this.fb.group({
      username: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });

    // Ottieni l'URL di ritorno dai query params
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/admin/dashboard';
  }

  async onSubmit(): Promise<void> {
    if (this.loading) return;

    // Validazione form
    if (this.loginForm.invalid) {
      Object.values(this.loginForm.controls).forEach(control => {
        control.markAsDirty();
        control.updateValueAndValidity();
      });
      const first = this.loginForm.controls['username'].invalid ? 'username' : 'password';
      this.host.nativeElement.querySelector<HTMLInputElement>(`#${first}`)?.focus();
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const { username, password } = this.loginForm.value;

    try {
      // Chiama il backend tramite AuthService
      const success = await this.authService.login(username, password);
      
      if (success) {
        // Login riuscito, naviga alla pagina richiesta
        this.router.navigateByUrl(this.returnUrl);
      }
    } catch (error: any) {
      console.error('❌ Errore login:', error);
      
      // Mostra il messaggio di errore ricevuto dal backend
      this.errorMessage = error.message || 'Errore durante il login. Riprova.';
    } finally {
      this.loading = false;
    }
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  hasError(name: 'username' | 'password'): boolean {
    const control = this.loginForm.controls[name];
    return control.dirty && control.invalid;
  }

  checkCapsLock(event: Event): void {
    // L'autofill del browser emette eventi senza getModifierState
    if (event instanceof KeyboardEvent) {
      this.capsLock = event.getModifierState('CapsLock');
    }
  }
}
