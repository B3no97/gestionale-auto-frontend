// src/main.ts - VERSIONE COMPLETA
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { isDevMode } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { registerLocaleData } from '@angular/common';
import it from '@angular/common/locales/it';

import { AppComponent } from './app/app';
import { routes } from './app/app.routes';
import { icons } from './app/icons-provider';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { it_IT, provideNzI18n } from 'ng-zorro-antd/i18n';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { jwtInterceptor } from './app/interceptors/jwt.interceptor';

registerLocaleData(it);

bootstrapApplication(AppComponent, {
  providers: [
    // ✅ Router
    provideRouter(routes),
    
    // ✅ Animazioni
    provideAnimations(),
    
    // ✅ NG-ZORRO
    provideNzIcons(icons),
    provideNzI18n(it_IT),
    
    // ✅ HTTP CLIENT CON JWT INTERCEPTOR
    provideHttpClient(
      withInterceptors([jwtInterceptor])
    ),
    
    // ✅ Service Worker (una sola volta)
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    })
  ]
}).catch(err => console.error(err));