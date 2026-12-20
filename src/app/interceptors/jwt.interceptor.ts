// src/app/interceptors/jwt.interceptor.ts - VERSIONE FINALE CORRETTA
import { HttpInterceptorFn, HttpErrorResponse, HttpEvent } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';
import { catchError, Observable, throwError } from 'rxjs';

/**
 * ✅ Interceptor JWT - Aggiunge token alle richieste e gestisce logout automatico
 */
export const jwtInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  const authService = inject(AuthService);
  
  // ✅ Skip per richieste di autenticazione (NON aggiungere token)
  if (req.url.includes('/auth/login') || 
      req.url.includes('/auth/register')) {
    console.log('🔓 Skip JWT per:', req.url);
    return next(req);
  }
  
  // ✅ Per /auth/logout, continua con il token (ma gestiremo l'errore)
  
  // ✅ Il token è valido solo per il nostro backend: non va inviato a servizi di terze parti
  if (!req.url.startsWith(environment.apiUrl)) {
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
        
        // Se NON è la chiamata di logout, fai logout automatico
        if (!req.url.includes('/auth/logout')) {
          console.log('🚪 Eseguo logout automatico...');
          authService.logout();
        }
      }
      
      // ⚠️ 403 Forbidden - Token scaduto o permessi insufficienti
      if (error.status === 403) {
        console.error('❌ 403 Forbidden - Token scaduto o permessi insufficienti');
        
        // Se NON è la chiamata di logout, fai logout automatico
        if (!req.url.includes('/auth/logout')) {
          console.log('🚪 Eseguo logout automatico...');
          authService.logout();
        }
      }
      
      return throwError(() => error);
    })
  );
};