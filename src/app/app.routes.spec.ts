import { Routes } from '@angular/router';
import { routes } from './app.routes';
import { CONTABILITA_UI_ABILITATA, NAV } from './layouts/admin-nav';

function findRoute(path: string): any {
  const admin = routes.find(route => route.path === 'admin');
  const segments = path.split('/');
  let current: Routes | undefined = admin?.children;
  let found: any;
  for (const segment of segments) {
    found = current?.find(route => route.path === segment);
    if (!found) return undefined;
    current = found.children;
  }
  return found;
}

describe('VECTO canonical route map', () => {
  it('keeps document and master-data workspaces separate', () => {
    expect(findRoute('amministrazione/documenti')?.data?.['sezione']).toBe('documenti');
    expect(findRoute('amministrazione/anagrafiche')?.data?.['sezione']).toBe('anagrafiche');
  });

  it('routes fiscal workspaces to the existing IVA feature and preserves each function', () => {
    expect(findRoute('fiscale')?.children?.[0]?.redirectTo).toBe('periodo');
    expect(findRoute('fiscale/periodo')?.data?.['sezione']).toBe('periodo');
    expect(findRoute('fiscale/revisione-fatture')?.loadComponent).toBeTruthy();
    expect(findRoute('fiscale/registri')?.data?.['sezione']).toBe('registro');
    expect(findRoute('fiscale/registro-margine')?.data?.['sezione']).toBe('margine');
    expect(findRoute('fiscale/liquidazione')?.data?.['sezione']).toBe('liquidazione');
    expect(findRoute('fiscale/f24')?.data?.['sezione']).toBe('f24');
    expect(findRoute('fiscale/strumenti-avanzati')?.loadComponent).toBeTruthy();
    expect(NAV.find(section => section.title === 'Fiscale e IVA')?.items
      .some(item => item.path === '/admin/fiscale/strumenti-avanzati')).toBeTrue();
    expect(findRoute('amministrazione/atti-manuali')?.loadComponent).toBeTruthy();
    const resetFisico = findRoute('amministrazione')?.children?.find((route: any) => route.path === 'strumenti-avanzati/reset-documenti');
    expect(resetFisico?.loadComponent).toBeTruthy();
    expect(resetFisico?.canActivate?.length).toBeGreaterThan(0);
    expect(findRoute('fiscale/anteprima')?.data?.['sezione']).toBe('liquidazione');
    expect(findRoute('fiscale/impostazioni')?.data?.['sezione']).toBe('configurazione');
  });

  it('temporarily hides accounting navigation and redirects direct accounting routes', () => {
    expect(CONTABILITA_UI_ABILITATA).toBeFalse();
    expect(NAV.some(section => section.title === 'Contabilità')).toBeFalse();
    const accounting = findRoute('contabilita');
    expect(accounting?.children?.length).toBe(1);
    expect(accounting?.children?.[0]?.path).toBe('**');
    expect(accounting?.children?.[0]?.redirectTo).toBe('/admin/dashboard');
  });

  it('keeps administration and fiscal navigation visible while accounting is hidden', () => {
    expect(NAV.some(section => section.title === 'Amministrazione')).toBeTrue();
    expect(NAV.some(section => section.title === 'Fiscale e IVA')).toBeTrue();
    expect(findRoute('amministrazione/documenti')?.loadComponent).toBeTruthy();
    expect(findRoute('fiscale/revisione-fatture')?.loadComponent).toBeTruthy();
    expect(findRoute('fiscale/registri')?.data?.['sezione']).toBe('registro');
    expect(findRoute('fiscale/liquidazione')?.data?.['sezione']).toBe('liquidazione');
    expect(findRoute('fiscale/f24')?.data?.['sezione']).toBe('f24');
    expect(findRoute('fiscale/strumenti-avanzati')?.loadComponent).toBeTruthy();
  });

  it('exposes the VECTO glossary as a canonical route', () => {
    expect(findRoute('glossario')?.loadComponent).toBeTruthy();
  });

  it('keeps old entry points as redirects instead of deleting routes', () => {
    expect(findRoute('iva')?.redirectTo).toBe('fiscale/registri');
    expect(findRoute('iva-revisione')?.redirectTo).toBe('fiscale/revisione-fatture');
    expect(findRoute('amministrazione')?.children?.[0]?.redirectTo).toBe('documenti');
    expect(findRoute('contabilita')?.children?.[0]?.redirectTo).toBe('/admin/dashboard');
  });
});
