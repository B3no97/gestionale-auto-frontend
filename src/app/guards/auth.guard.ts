// src/app/guards/auth.guard.ts
import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Guard per proteggere le rotte che richiedono autenticazione
 */
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Verifica se l'utente è autenticato controllando il signal
  if (authService.isAuthenticated()) {
    return true;
  }

  console.warn('⚠️ Accesso negato, redirect al login');
  
  // Salva l'URL richiesto per il redirect dopo il login
  router.navigate(['/login'], { 
    queryParams: { returnUrl: state.url } 
  });
  
  return false;
};

/**
 * Guard per proteggere le rotte riservate agli admin
 */
export const adminGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Verifica autenticazione
  if (!authService.isAuthenticated()) {
    console.warn('⚠️ Non autenticato, redirect al login');
    router.navigate(['/login'], { 
      queryParams: { returnUrl: state.url } 
    });
    return false;
  }

  // Verifica ruolo admin
  if (authService.isAdmin()) {
    return true;
  }

  console.warn('⚠️ Accesso admin negato');
  router.navigate(['/unauthorized']);
  return false;
};

/**
 * Guard per le pagine pubbliche (es. login)
 * Reindirizza alla dashboard se già autenticato
 */
export const publicGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    console.log('✅ Già autenticato, redirect alla dashboard');
    router.navigate(['/admin/inventario']);
    return false;
  }

  return true;
};