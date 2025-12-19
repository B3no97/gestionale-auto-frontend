// src/app/interceptors/jwt.interceptor.ts - VERSIONE CORRETTA CON LOGOUT SU 403
import { HttpInterceptorFn, HttpErrorResponse, HttpEvent } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { catchError, Observable, throwError } from 'rxjs';

/**
 * ✅ Interceptor JWT - Aggiunge token alle richieste e gestisce logout automatico
 */
export const jwtInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  const authService = inject(AuthService);
  
  // ✅ Skip per richieste di autenticazione
  if (req.url.includes('/auth/login') || 
      req.url.includes('/auth/register') ||
      req.url.includes('/auth/logout')) {
    console.log('🔓 Skip JWT per:', req.url);
    return next(req);
  }
  
  // ✅ Ottieni il token
  const token = authService.getToken();
  
  // Se non c'è token, procedi senza modificare la richiesta
  if (!token) {
    console.warn('⚠️ Nessun token trovato per:', req.url);
    return next(req);
  }
  
  console.log('🔐 Aggiunto token JWT per:', req.url);
  
  // ✅ Clona la richiesta e aggiungi il token
  const clonedReq = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });
  
  // ✅ Gestisci errori (401 e 403 - token scaduto/non valido)
  return next(clonedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      
      // ⚠️ 401 Unauthorized - Token scaduto o non valido
      if (error.status === 401) {
        console.error('❌ 401 Unauthorized - Token scaduto o non valido');
        console.log('🚪 Eseguo logout automatico...');
        
        // ✅ Logout automatico
        authService.logout();
      }
      
      // ⚠️ 403 Forbidden - Token scaduto o permessi insufficienti
      if (error.status === 403) {
        console.error('❌ 403 Forbidden - Token scaduto o permessi insufficienti');
        console.log('🚪 Eseguo logout automatico...');
        
        // ✅ Logout automatico anche per 403
        authService.logout();
      }
      
      return throwError(() => error);
    })
  );
};