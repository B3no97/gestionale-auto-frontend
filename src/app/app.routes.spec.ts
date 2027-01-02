import { Routes } from '@angular/router';
import { routes } from './app.routes';
import { CONTABILITA_UI_ABILITATA, NAV } from './layouts/admin-nav';
function findRoute(path: string): any {
  const admin = routes.find(route => route.path === 'admin');
  let current: Routes | undefined = admin?.children; let found: any;
  for (const segment of path.split('/')) { found = current?.find(route => route.path === segment); if (!found) return undefined; current = found.children; }
  return found;
}
describe('VECTO canonical route map', () => {
  it('organizes administration into review, archive and master data', () => {
    expect(findRoute('amministrazione/documenti')?.data?.['sezione']).toBe('documenti');
    expect(findRoute('amministrazione/archivio')?.data?.['vista']).toBe('ARCHIVIATI');
    expect(findRoute('amministrazione/anagrafiche')?.data?.['sezione']).toBe('anagrafiche');
    expect(findRoute('amministrazione/atti-manuali')?.redirectTo).toBe('documenti?tipo=ATTI');
  });
  it('exposes the ordinary fiscal path and keeps old routes compatible', () => {
    expect(findRoute('fiscale/da-classificare')?.loadComponent).toBeTruthy();
    expect(findRoute('fiscale/revisione-fatture')?.redirectTo).toBe('da-classificare');
    expect(findRoute('fiscale/registri')?.data?.['sezione']).toBe('registro');
    expect(findRoute('fiscale/registro-margine')?.data?.['sezione']).toBe('margine');
    expect(findRoute('fiscale/liquidazione')?.data?.['sezione']).toBe('liquidazione');
    expect(findRoute('fiscale/f24')?.data?.['sezione']).toBe('f24');
    expect(findRoute('iva')?.redirectTo).toBe('fiscale/registri');
    expect(findRoute('iva-revisione')?.redirectTo).toBe('fiscale/da-classificare');
  });
  it('groups technical maintenance outside the ordinary path', () => {
    expect(NAV.find(section => section.title === 'Strumenti tecnici')?.items.length).toBe(3);
    expect(NAV.some(section => section.items.some(item => item.label === 'Strumenti avanzati'))).toBeFalse();
    expect(findRoute('fiscale/strumenti-tecnici')?.children?.find((r: any) => r.path === '')?.loadComponent).toBeTruthy();
    const reset = findRoute('fiscale/strumenti-tecnici')?.children?.find((r: any) => r.path === 'reset-documenti');
    expect(reset?.loadComponent).toBeTruthy(); expect(reset?.canActivate?.length).toBeGreaterThan(0);
    expect(findRoute('fiscale/strumenti-tecnici/coda')?.data?.['strumentiCoda']).toBeTrue();
    expect(findRoute('fiscale/strumenti-avanzati')?.redirectTo).toBe('strumenti-tecnici');
    expect(findRoute('amministrazione/strumenti-avanzati/reset-documenti')?.redirectTo)
      .toBe('/admin/fiscale/strumenti-tecnici/reset-documenti');
  });
  it('keeps accounting hidden and its code/routes reversible', () => {
    expect(CONTABILITA_UI_ABILITATA).toBeFalse(); expect(NAV.some(section => section.title === 'Contabilità')).toBeFalse();
    const accounting = findRoute('contabilita'); expect(accounting?.children?.[0]?.path).toBe('**');
    expect(accounting?.children?.[0]?.redirectTo).toBe('/admin/dashboard');
  });
  it('does not change Parco auto or Vetrina navigation', () => {
    const ops = NAV.find(section => section.title === 'Operatività')?.items || [];
    expect(ops.find(item => item.label === 'Parco auto')?.path).toBe('/admin/inventario');
    expect(ops.find(item => item.label === 'Vetrina')?.path).toBe('/admin/marketing');
  });
  it('keeps the glossary route available', () => {
    expect(routes.find(route => route.path === 'admin')?.children?.find(route => route.path === 'glossario')?.loadComponent).toBeTruthy();
  });
});
