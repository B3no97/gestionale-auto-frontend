// src/app/interceptors/jwt.interceptor.ts - VERSIONE FINALE CORRETTA
import { HttpInterceptorFn, HttpErrorResponse, HttpEvent } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';
import { catchError, Observable, retry, throwError, timer, timeout, TimeoutError } from 'rxjs';

/**
 * ✅ Interceptor JWT - Aggiunge token alle richieste e gestisce logout automatico
 */
export const jwtInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  const authService = inject(AuthService);
  
  // Health/version sono endpoint pubblici leggeri: nessun JWT e nessuna query DB.
  if (req.url.includes('/auth/health') || req.url.includes('/auth/version')) return next(req);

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
  
  // ✅ Gestisci errori (solo 401 - token scaduto/non valido)
  const response$ = next(clonedReq);
  const boundedResponse$ = req.method === 'GET'
    ? response$.pipe(timeout({ each: 70000 }))
    : response$;

  return boundedResponse$.pipe(
    // Limite per le GET: 70s lascia spazio al cold start Render (circa 1 min).
    // Il timeout viene ritentato una sola volta; status 0/502/503/504 al massimo due.
    retry({
      count: req.method === 'GET' ? 2 : 0,
      delay: (error, retryCount) => {
        const timeoutFailure = error instanceof TimeoutError;
        const transient = timeoutFailure || (error instanceof HttpErrorResponse
          && [0, 502, 503, 504].includes(error.status));
        if (!transient || (timeoutFailure && retryCount > 1)) return throwError(() => error);
        console.warn('GET temporaneamente non disponibile; retry sicuro', {
          url: req.url, status: error instanceof HttpErrorResponse ? error.status : 'TIMEOUT', attempt: retryCount
        });
        return timer(timeoutFailure ? 1500 : retryCount === 1 ? 900 : 2600);
      }
    }),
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
      
      // 403 = permessi insufficienti per questa risorsa: la sessione resta valida, niente logout.
      // Gli errori 500 e di rete sono recuperabili: li gestisce la sezione che ha fatto la chiamata.

      return throwError(() => error);
    })
  );
};