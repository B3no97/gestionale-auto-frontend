// src/app/interceptors/jwt.interceptor.ts
import { HttpInterceptorFn, HttpErrorResponse, HttpEvent } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { catchError, Observable, throwError } from 'rxjs';

/**
 * ✅ FIX: Interceptor che aggiunge automaticamente il token JWT 
 * a tutte le richieste HTTP verso l'API
 */
export const jwtInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  const authService = inject(AuthService);
  
  // Skip per richieste di autenticazione
  if (req.url.includes('/auth/login') || 
      req.url.includes('/auth/register') ||
      req.url.includes('/auth/refresh')) {
    console.log('🔓 Skip JWT per:', req.url);
    return next(req);
  }
  
  // Ottieni il token
  const token = authService.getToken();
  
  // Se non c'è token, procedi senza modificare la richiesta
  if (!token) {
    console.warn('⚠️ Nessun token trovato per:', req.url);
    return next(req);
  }
  
  // ✅ LOG: Verifica che il token venga aggiunto
  console.log('🔐 Aggiunto token JWT per:', req.url);
  
  // Clona la richiesta e aggiungi il token
  const clonedReq = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });
  
  // Gestisci errori 401 (token scaduto)
  return next(clonedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        console.warn('⚠️ Token scaduto o non valido');
        authService.logout();
      }
      
      if (error.status === 403) {
        console.error('❌ 403 Forbidden - Token non valido o permessi insufficienti');
      }
      
      return throwError(() => error);
    })
  );
};