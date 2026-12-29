import { Routes } from '@angular/router';
import { routes } from './app.routes';
import { isStagingEnvironment, resolveStagingApiUrl } from '../environments/staging-runtime-config';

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
    expect(findRoute('fiscale/anteprima')?.data?.['sezione']).toBe('liquidazione');
    expect(findRoute('fiscale/impostazioni')?.data?.['sezione']).toBe('configurazione');
  });

  it('routes accounting workspaces to the existing accounting feature', () => {
    expect(findRoute('contabilita/prima-nota')?.data?.['sezione']).toBe('prima-nota');
    expect(findRoute('contabilita/partitari')?.data?.['sezione']).toBe('partitario');
    expect(findRoute('contabilita/bilancio')?.data?.['sezione']).toBe('bilancio');
    expect(findRoute('contabilita/scadenze')?.data?.['sezione']).toBe('scadenze');
    expect(findRoute('contabilita/impostazioni')?.data?.['sezione']).toBe('conti');
  });

  it('exposes the VECTO glossary as a canonical route', () => {
    expect(findRoute('glossario')?.loadComponent).toBeTruthy();
  });

  it('keeps old entry points as redirects instead of deleting routes', () => {
    expect(findRoute('iva')?.redirectTo).toBe('fiscale/registri');
    expect(findRoute('iva-revisione')?.redirectTo).toBe('fiscale/revisione-fatture');
    expect(findRoute('amministrazione')?.children?.[0]?.redirectTo).toBe('documenti');
    expect(findRoute('contabilita')?.children?.[0]?.redirectTo).toBe('prima-nota');
  });
});


describe('VECTO staging runtime API configuration', () => {
  it('uses the Muse VM staging API as the public Pages endpoint', () => {
    expect(resolveStagingApiUrl({ apiUrl: 'https://staging-api.mc-auto.it/api' }))
      .toBe('https://staging-api.mc-auto.it/api');
  });

  it('accepts only a public HTTPS API base URL', () => {
    expect(resolveStagingApiUrl({ apiUrl: 'https://staging-api.mc-auto.it/api/' }))
      .toBe('https://staging-api.mc-auto.it/api');
    expect(resolveStagingApiUrl()).toBe('');
    expect(resolveStagingApiUrl({ apiUrl: 'http://localhost:8080/api' })).toBe('');
    expect(resolveStagingApiUrl({ apiUrl: 'https://user:pass@stage.example/api' })).toBe('');
    expect(resolveStagingApiUrl({ apiUrl: 'not-a-url' })).toBe('');
  });
});

  describe('staging environment banner', () => {
    it('is visible only in the staging deployment', () => {
      expect(isStagingEnvironment('STAGING')).toBeTrue();
      expect(isStagingEnvironment('PRODUCTION')).toBeFalse();
      expect(isStagingEnvironment('LOCAL')).toBeFalse();
    });
  });
