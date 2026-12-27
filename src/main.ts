import { bootstrapApplication } from '@angular/platform-browser';
import { importProvidersFrom } from '@angular/core';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { provideRouter } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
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
    importProvidersFrom(NzModalModule),
    // ✅ Router
    provideRouter(routes),

    // ✅ Animazioni
    provideAnimations(),

    // ✅ NG-ZORRO
    provideNzIcons(icons),
    provideNzI18n(it_IT),

    // ✅ HTTP CLIENT con JWT interceptor
    provideHttpClient(
      withInterceptors([jwtInterceptor])
    )

    // ❌ Service Worker RIMOSSO
  ]
}).catch(err => console.error(err));
