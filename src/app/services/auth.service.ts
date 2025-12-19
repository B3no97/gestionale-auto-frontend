// src/app/services/auth.service.ts - VERSIONE SEMPLIFICATA
import { Injectable, signal, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';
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
  expiresIn: number; // Millisecondi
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
  
  // Signals per gestire lo stato di autenticazione
  currentUser = signal<User | null>(null);
  isAuthenticated = signal<boolean>(false);
  isLoading = signal<boolean>(false);

  constructor() {
    // Carica l'utente dal localStorage all'avvio
    this.loadUserFromStorage();
  }

  /**
   * ✅ Carica l'utente salvato nel localStorage
   */
  private loadUserFromStorage(): void {
    const token = localStorage.getItem(this.TOKEN_KEY);
    const userJson = localStorage.getItem(this.USER_KEY);
    
    if (token && userJson) {
      try {
        const user = JSON.parse(userJson);
        
        // ✅ Verifica se il token è scaduto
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

  /**
   * ✅ Verifica se il token è scaduto
   */
  private isTokenExpired(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const expirationDate = new Date(payload.exp * 1000);
      const now = new Date();
      
      return now >= expirationDate;
    } catch (error) {
      console.error('❌ Errore verifica scadenza token:', error);
      return true; // Se c'è errore, consideriamo il token scaduto
    }
  }

  /**
   * ✅ Effettua il login
   */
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

  /**
   * ✅ Effettua la registrazione
   */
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

  /**
   * ✅ Gestisce la risposta di autenticazione
   */
  private handleAuthResponse(response: AuthResponse): void {
    // Salva token
    localStorage.setItem(this.TOKEN_KEY, response.token);
    
    // Crea oggetto user
    const user: User = {
      id: response.id,
      username: response.username,
      email: response.email,
      nomeCompleto: response.nomeCompleto,
      role: 'admin' // Per ora tutti sono admin
    };
    
    // Salva user
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    
    // Aggiorna signals
    this.currentUser.set(user);
    this.isAuthenticated.set(true);
    
    console.log('✅ Login effettuato con successo:', user.username);
    console.log('🕒 Token scadrà tra:', this.formatExpirationTime(response.expiresIn));
  }

  /**
   * ✅ Formatta tempo di scadenza token
   */
  private formatExpirationTime(expiresInMs: number): string {
    const hours = Math.floor(expiresInMs / (1000 * 60 * 60));
    return `${hours} ore`;
  }

  /**
   * ✅ Gestisce gli errori di autenticazione
   */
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
   * ✅ Effettua il logout
   */
  logout(): void {
    // Chiama l'endpoint di logout (opzionale)
    this.http.post(`${environment.apiUrl}/auth/logout`, {})
      .subscribe({
        next: () => console.log('✅ Logout effettuato sul server'),
        error: (err) => console.error('⚠️ Errore logout:', err)
      });
    
    // Pulisci lo storage locale
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    
    // Resetta signals
    this.currentUser.set(null);
    this.isAuthenticated.set(false);
    
    console.log('🚪 Logout completato');
    
    // Naviga al login
    this.router.navigate(['/login']);
  }

  /**
   * ✅ Ottiene il token corrente
   */
  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  /**
   * ✅ Verifica se l'utente è admin
   */
  isAdmin(): boolean {
    const user = this.currentUser();
    return user?.role === 'admin' || !user?.role;
  }
}