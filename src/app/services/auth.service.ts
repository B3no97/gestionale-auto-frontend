// src/app/services/auth.service.ts
import { Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';

export interface User {
  id: number;
  username: string;
  email: string;
  role: 'admin' | 'user';
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly TOKEN_KEY = 'auth_token';
  private readonly USER_KEY = 'auth_user';
  
  // Signals per gestire lo stato di autenticazione
  currentUser = signal<User | null>(null);
  isAuthenticated = signal<boolean>(false);

  constructor(private router: Router) {
    // Carica l'utente dal localStorage all'avvio
    this.loadUserFromStorage();
  }

  /**
   * Carica l'utente salvato nel localStorage
   */
  private loadUserFromStorage(): void {
    const token = localStorage.getItem(this.TOKEN_KEY);
    const userJson = localStorage.getItem(this.USER_KEY);
    
    if (token && userJson) {
      try {
        const user = JSON.parse(userJson);
        this.currentUser.set(user);
        this.isAuthenticated.set(true);
      } catch (error) {
        console.error('Errore nel parsing dell\'utente:', error);
        this.logout();
      }
    }
  }

  /**
   * Effettua il login
   * In produzione, questo metodo farà una chiamata API
   */
  async login(username: string, password: string): Promise<boolean> {
    try {
      // Simulazione chiamata API
      // TODO: Sostituire con vera chiamata HTTP
      
      // Credenziali di test
      if (username === 'admin' && password === 'admin123') {
        const user: User = {
          id: 1,
          username: 'admin',
          email: 'admin@example.com',
          role: 'admin'
        };
        
        const token = 'fake-jwt-token-' + Date.now();
        
        // Salva token e utente
        localStorage.setItem(this.TOKEN_KEY, token);
        localStorage.setItem(this.USER_KEY, JSON.stringify(user));
        
        this.currentUser.set(user);
        this.isAuthenticated.set(true);
        
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Errore durante il login:', error);
      return false;
    }
  }

  /**
   * Effettua il logout
   */
  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    
    this.currentUser.set(null);
    this.isAuthenticated.set(false);
    
    this.router.navigate(['/login']);
  }

  /**
   * Ottiene il token corrente
   */
  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  /**
   * Verifica se l'utente ha un ruolo specifico
   */
  hasRole(role: string): boolean {
    const user = this.currentUser();
    return user?.role === role;
  }

  /**
   * Verifica se l'utente è admin
   */
  isAdmin(): boolean {
    return this.hasRole('admin');
  }
}