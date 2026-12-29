// src/app/services/auth.service.ts - LOGOUT CORRETTO

import { Injectable, signal, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, tap, throwError, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface User {
  id: number;
  username: string;
  email: string;
  nomeCompleto: string;
  role?: string;
}

export interface AuthResponse {
  token: string;
  type: string;
  id: number;
  username: string;
  email: string;
  nomeCompleto: string;
  expiresIn: number;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  nomeCompleto: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  
  private readonly TOKEN_KEY = 'auth_token';
  private readonly USER_KEY = 'auth_user';
  
  currentUser = signal<User | null>(null);
  isAuthenticated = signal<boolean>(false);
  isLoading = signal<boolean>(false);
  canResetDocuments = signal<boolean>(false);
  resetAdminChecked = signal<boolean>(false);

  constructor() {
    this.loadUserFromStorage();
    if (this.isAuthenticated()) void this.refreshResetAdminAccess();
  }

  private loadUserFromStorage(): void {
    const token = localStorage.getItem(this.TOKEN_KEY);
    const userJson = localStorage.getItem(this.USER_KEY);
    
    if (token && userJson) {
      try {
        const user = JSON.parse(userJson);
        
        if (this.isTokenExpired(token)) {
          console.warn('⚠️ Token scaduto, eseguo logout');
          this.logout();
          return;
        }
        
        this.currentUser.set(user);
        this.isAuthenticated.set(true);
        
        console.log('✅ Utente caricato da storage:', user.username);
      } catch (error) {
        console.error('❌ Errore nel parsing dell\'utente:', error);
        this.logout();
      }
    }
  }

  private isTokenExpired(token: string): boolean {
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64));
      const expirationDate = new Date(payload.exp * 1000);
      const now = new Date();
      
      return now >= expirationDate;
    } catch (error) {
      console.error('❌ Errore verifica scadenza token:', error);
      return true;
    }
  }

  login(username: string, password: string): Promise<boolean> {
    this.isLoading.set(true);
    
    const loginRequest: LoginRequest = { username, password };
    
    return new Promise((resolve, reject) => {
      this.http.post<AuthResponse>(`${environment.apiUrl}/auth/login`, loginRequest)
        .pipe(
          tap(response => this.handleAuthResponse(response)),
          catchError(error => this.handleAuthError(error))
        )
        .subscribe({
          next: () => {
            this.isLoading.set(false);
            resolve(true);
          },
          error: (err) => {
            this.isLoading.set(false);
            reject(err);
          }
        });
    });
  }

  register(request: RegisterRequest): Promise<boolean> {
    this.isLoading.set(true);
    
    return new Promise((resolve, reject) => {
      this.http.post<AuthResponse>(`${environment.apiUrl}/auth/register`, request)
        .pipe(
          tap(response => this.handleAuthResponse(response)),
          catchError(error => this.handleAuthError(error))
        )
        .subscribe({
          next: () => {
            this.isLoading.set(false);
            resolve(true);
          },
          error: (err) => {
            this.isLoading.set(false);
            reject(err);
          }
        });
    });
  }

  private handleAuthResponse(response: AuthResponse): void {
    localStorage.setItem(this.TOKEN_KEY, response.token);
    
    const user: User = {
      id: response.id,
      username: response.username,
      email: response.email,
      nomeCompleto: response.nomeCompleto,
      role: undefined
    };
    
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    
    this.currentUser.set(user);
    this.isAuthenticated.set(true);
    void this.refreshResetAdminAccess();
    
    console.log('✅ Login effettuato con successo:', user.username);
    console.log('🕒 Token scadrà tra:', this.formatExpirationTime(response.expiresIn));
  }

  private formatExpirationTime(expiresInMs: number): string {
    const hours = Math.floor(expiresInMs / (1000 * 60 * 60));
    return `${hours} ore`;
  }

  private handleAuthError(error: HttpErrorResponse) {
    let errorMessage = 'Si è verificato un errore durante l\'autenticazione';
    
    if (error.error?.error) {
      errorMessage = error.error.error;
    } else if (error.status === 401) {
      errorMessage = 'Username o password non corretti';
    } else if (error.status === 400) {
      errorMessage = 'Dati non validi';
    } else if (error.status === 0) {
      errorMessage = 'Impossibile connettersi al server';
    }
    
    console.error('❌ Errore autenticazione:', errorMessage);
    return throwError(() => new Error(errorMessage));
  }

  /**
   * ✅ LOGOUT CORRETTO - NON chiama backend se token scaduto
   */
  logout(): void {
    const token = this.getToken();
    
    // ✅ Chiama backend SOLO se il token è valido
    if (token && !this.isTokenExpired(token)) {
      console.log('📤 Chiamata logout al backend...');
      
      this.http.post(`${environment.apiUrl}/auth/logout`, {})
        .subscribe({
          next: () => console.log('✅ Logout effettuato sul server'),
          error: (err) => {
            // ⚠️ Ignora errori - procediamo comunque con il logout locale
            console.warn('⚠️ Errore logout backend (ignorato):', err.status);
          }
        });
    } else {
      console.log('⏭️ Token scaduto/assente, skip chiamata backend');
    }
    
    // ✅ Pulisci SEMPRE lo storage locale (indipendentemente dal backend)
    this.clearLocalStorage();
  }

  /**
   * ✅ Pulisce lo storage e resetta lo stato
   */
  private clearLocalStorage(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    
    this.currentUser.set(null);
    this.isAuthenticated.set(false);
    this.canResetDocuments.set(false);
    this.resetAdminChecked.set(true);
    
    console.log('🚪 Logout completato (storage pulito)');
    
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  async refreshResetAdminAccess(): Promise<boolean> {
    if (!this.isAuthenticated()) {
      this.canResetDocuments.set(false);
      this.resetAdminChecked.set(true);
      return false;
    }
    try {
      const result = await firstValueFrom(this.http.get<{ admin: boolean }>(
        `${environment.apiUrl}/amministrazione/reset-fisico-documenti/accesso`
      ));
      const allowed = result?.admin === true;
      this.canResetDocuments.set(allowed);
      this.resetAdminChecked.set(true);
      return allowed;
    } catch {
      this.canResetDocuments.set(false);
      this.resetAdminChecked.set(true);
      return false;
    }
  }

  isAdmin(): boolean {
    return this.currentUser()?.role === 'admin' || this.canResetDocuments();
  }
}