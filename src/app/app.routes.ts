import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './layouts/admin-layout';
import { PublicLayoutComponent } from './layouts/public-layout';
import { authGuard, publicGuard, resetAdminGuard } from './guards/auth.guard';
import { CONTABILITA_UI_ABILITATA } from './layouts/admin-nav';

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
        children: [
          { path: '', redirectTo: 'documenti', pathMatch: 'full' },
          {
            path: 'documenti',
            data: { sezione: 'documenti' },
            loadComponent: () => import('./features/amministrazione/amministrazione').then(m => m.AmministrazioneComponent)
          },
          {
            path: 'atti-manuali',
            redirectTo: 'documenti?tipo=ATTI',
            pathMatch: 'full'
          },
          {
            path: 'archivio',
            data: { sezione: 'documenti', vista: 'ARCHIVIATI' },
            loadComponent: () => import('./features/amministrazione/amministrazione').then(m => m.AmministrazioneComponent)
          },
          {
            path: 'strumenti-avanzati',
            children: [
              {
                path: 'reset-documenti',
                redirectTo: '/admin/fiscale/strumenti-tecnici/reset-documenti',
                pathMatch: 'full'
              }
            ]
          },
          {
            path: 'anagrafiche',
            data: { sezione: 'anagrafiche' },
            loadComponent: () => import('./features/amministrazione/amministrazione').then(m => m.AmministrazioneComponent)
          }
        ]
      },
      {
        path: 'fiscale',
        children: [
          { path: '', redirectTo: 'periodo', pathMatch: 'full' },
          {
            path: 'strumenti-tecnici',
            children: [
              {
                path: '',
                pathMatch: 'full',
                loadComponent: () => import('./features/iva/strumenti-avanzati').then(m => m.IvaStrumentiAvanzatiComponent)
              },
              {
                path: 'coda',
                data: { sezione: 'documenti', strumentiCoda: true },
                loadComponent: () => import('./features/amministrazione/amministrazione').then(m => m.AmministrazioneComponent)
              },
              {
                path: 'reset-documenti',
                canActivate: [resetAdminGuard],
                loadComponent: () => import('./features/amministrazione/reset-fisico-documenti').then(m => m.ResetFisicoDocumentiComponent)
              }
            ]
          },
          {
            path: 'strumenti-avanzati',
            redirectTo: 'strumenti-tecnici',
            pathMatch: 'full'
          },
          {
            path: 'da-classificare',
            loadComponent: () => import('./features/iva-revisione/iva-revisione').then(m => m.IvaRevisioneComponent)
          },
          {
            path: 'revisione-fatture',
            redirectTo: 'da-classificare',
            pathMatch: 'full'
          },
          ...[
            { path: 'periodo', sezione: 'periodo' },
            { path: 'impostazioni', sezione: 'configurazione' },
            { path: 'veicoli', sezione: 'veicoli' },
            { path: 'registri', sezione: 'registro' },
            { path: 'registro-margine', sezione: 'margine' },
            { path: 'registrazioni', sezione: 'registrazioni' },
            { path: 'liquidazione', sezione: 'liquidazione' },
            { path: 'f24', sezione: 'f24' },
            { path: 'anteprima', sezione: 'liquidazione' }
          ].map(({ path, sezione }) => ({
            path,
            data: { sezione },
            loadComponent: () => import('./features/iva/iva').then(m => m.IvaComponent)
          }))
        ]
      },
      { path: 'iva', redirectTo: 'fiscale/registri', pathMatch: 'full' },
      { path: 'iva-revisione', redirectTo: 'fiscale/da-classificare', pathMatch: 'full' },
      {
        path: 'contabilita',
        children: CONTABILITA_UI_ABILITATA ? [
          { path: '', redirectTo: 'prima-nota', pathMatch: 'full' },
          { path: 'causali-gruppi', loadComponent: () => import('./features/contabilita/causali-gruppi/causali-gruppi').then(m => m.CausaliGruppiComponent) },
          ...[
            { path: 'impostazioni', sezione: 'conti' },
            { path: 'causali', sezione: 'causali' },
            { path: 'prima-nota', sezione: 'prima-nota' },
            { path: 'partitari', sezione: 'partitario' },
            { path: 'bilancio', sezione: 'bilancio' },
            { path: 'scadenze', sezione: 'scadenze' },
            { path: 'periodi', sezione: 'periodi' }
          ].map(({ path, sezione }) => ({
            path,
            data: { sezione },
            loadComponent: () => import('./features/contabilita/contabilita').then(m => m.ContabilitaComponent)
          }))
        ] : [{ path: '**', redirectTo: '/admin/dashboard' }]
      },
      {
        path: 'marketing',
        loadComponent: () => import('./features/gestionale/marketing/marketing').then(m => m.MarketingComponent)
      },
      {
        path: 'report',
        loadComponent: () => import('./features/gestionale/report').then(m => m.ReportComponent)
      },
      {
        path: 'glossario',
        loadComponent: () => import('./features/glossario/glossario').then(m => m.GlossarioComponent)
      }
    ]
  },
  { path: '', redirectTo: 'admin/dashboard', pathMatch: 'full' },
  { path: '**', redirectTo: 'admin/dashboard' }
];
