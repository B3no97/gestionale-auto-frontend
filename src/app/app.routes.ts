import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './layouts/admin-layout';
import { PublicLayoutComponent } from './layouts/public-layout';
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

  {
    path: 'login',
    canActivate: [publicGuard],
    loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent)
  },
  {
    path: 'register',
    canActivate: [publicGuard],
    loadComponent: () => import('./pages/register/register').then(m => m.RegisterComponent)
  },
  {
    path: 'unauthorized',
    loadComponent: () => import('./pages/unauthorized/unauthorized').then(m => m.UnauthorizedComponent)
  },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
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
      {
        path: 'amministrazione',
        loadComponent: () => import('./features/amministrazione/amministrazione').then(m => m.AmministrazioneComponent)
      },
      {
        path: 'contabilita',
        loadComponent: () => import('./features/contabilita/contabilita').then(m => m.ContabilitaComponent)
      },
      {
        path: 'iva',
        loadComponent: () => import('./features/iva/iva').then(m => m.IvaComponent)
      },
      {
        path: 'iva-revisione',
        loadComponent: () => import('./features/iva-revisione/iva-revisione').then(m => m.IvaRevisioneComponent)
      },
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
  { path: '', redirectTo: 'admin/dashboard', pathMatch: 'full' },
  { path: '**', redirectTo: 'admin/dashboard' }
];
