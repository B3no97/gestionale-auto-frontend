import { Routes } from '@angular/router';
import { AdminLayoutComponent } from '../app/layouts/admin-layout';
import { PublicLayoutComponent } from '../app/layouts/public-layout';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', redirectTo: 'vetrina', pathMatch: 'full' },
      { path: 'vetrina', loadComponent: () => import('./vetrina/home-vetrina/home-vetrina').then(m => m.HomeVetrinaComponent)},
      { path: 'vetrina/auto/:id', loadComponent: () => import('./vetrina/dettaglio-auto/dettaglio-auto').then(m => m.DettaglioAutoComponent)}
    ]
  },
  { 
    path: 'admin',
    component: AdminLayoutComponent,
    // canActivate: [authGuard], // Aggiungi guard quando pronto
    children: [
      { path: '', redirectTo: 'inventario', pathMatch: 'full' },
      { path: 'inventario', loadComponent: () => import('./features/gestionale/inventario/inventario').then(m => m.InventarioComponent)},
      { path: 'auto/:id/movimenti', loadComponent: () => import('./features/gestionale/auto-dettaglio/movimenti-auto').then(m => m.MovimentiAutoComponent)},
      /*{ 
        path: 'costi-ricavi', 
        loadComponent: () => import('./features/gestionale/movimenti').then(m => m.MovimentiComponent) 
      },
      { 
        path: 'fatture', 
        loadComponent: () => import('./features/gestionale/fatture/fatture').then(m => m.FattureComponent) 
      },*/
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
  /*{ path: '**', redirectTo: 'vetrina' }*/
];