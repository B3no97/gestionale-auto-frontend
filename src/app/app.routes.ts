import { Routes } from '@angular/router';
import { AdminLayoutComponent } from '../app/layouts/admin-layout';
import { PublicLayoutComponent } from '../app/layouts/public-layout';
import { authGuard, publicGuard } from './guards/auth.guard';

export const routes: Routes = [
  // ==========================================
  // ROTTE PUBBLICHE (Vetrina) - momentaneamente disabilitate
  // ==========================================
  /*
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', redirectTo: 'vetrina', pathMatch: 'full' },
      { 
        path: 'vetrina', 
        loadComponent: () => import('./vetrina/home-vetrina/home-vetrina').then(m => m.HomeVetrinaComponent)
      },
      { 
        path: 'vetrina/auto/:id', 
        loadComponent: () => import('./vetrina/dettaglio-auto/dettaglio-auto').then(m => m.DettaglioAutoComponent)
      }
    ]
  },
  */

  // ==========================================
  // LOGIN
  // ==========================================
  {
    path: 'login',
    canActivate: [publicGuard], // Previene accesso se già autenticato
    loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent)
  },

  {
  path: 'register',
  canActivate: [publicGuard],
  loadComponent: () => import('./pages/register/register').then(m => m.RegisterComponent)
  },

  // ==========================================
  // PAGINA NON AUTORIZZATO
  // ==========================================
  {
    path: 'unauthorized',
    loadComponent: () => import('./pages/unauthorized/unauthorized').then(m => m.UnauthorizedComponent)
  },

  // ==========================================
  // AREA ADMIN (PROTETTA)
  // ==========================================
  { 
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard], // Richiede autenticazione per tutte le rotte admin
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }, // Landing: panoramica
      {
        path: 'dashboard',
        loadComponent: () => import('./features/gestionale/dashboard/dashboard').then(m => m.DashboardComponent)
      },
      { 
        path: 'inventario', 
        loadComponent: () => import('./features/gestionale/inventario/inventario').then(m => m.InventarioComponent)
      },
      { 
        path: 'auto/:id/movimenti', 
        loadComponent: () => import('./features/gestionale/auto-dettaglio/movimenti-auto').then(m => m.MovimentiAutoComponent)
      },
      { 
        path: 'permute/:id', 
        loadComponent: () => import('./features/gestionale/auto-dettaglio/movimenti-permuta').then(m => m.MovimentiPermutaComponent)
      },
      /*
      { 
        path: 'costi-ricavi', 
        loadComponent: () => import('./features/gestionale/movimenti').then(m => m.MovimentiComponent) 
      },
      { 
        path: 'fatture', 
        loadComponent: () => import('./features/gestionale/fatture/fatture').then(m => m.FattureComponent) 
      },
      */
      { 
        path: 'marketing', 
        loadComponent: () => import('./features/gestionale/marketing/marketing').then(m => m.MarketingComponent) 
      },
      { 
        path: 'report', 
        loadComponent: () => import('./features/gestionale/report').then(m => m.ReportComponent) 
      }
    ]
  },

  // ==========================================
  // REDIRECT ROOT E FALLBACK
  // ==========================================
  { path: '', redirectTo: 'admin/dashboard', pathMatch: 'full' }, // Dominio base punta ad admin/inventario
  { path: '**', redirectTo: 'admin/dashboard' } // Qualsiasi path non riconosciuto va ad admin/inventario
];
