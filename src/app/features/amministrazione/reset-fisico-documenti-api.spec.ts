import { environment as productionEnvironment } from '../../../environments/environment.prod';
import { environment as pagesEnvironment } from '../../../environments/environment.pages';
import { RESET_FISICO_DOCUMENTI_ROUTE, resetFisicoDocumentiBase } from './reset-fisico-documenti-api';

describe('reset API route', () => {
  it('uses the production backend host and the controller route', () => {
    expect(resetFisicoDocumentiBase(productionEnvironment.apiUrl))
      .toBe('https://gestionale-auto-backend.onrender.com/api' + RESET_FISICO_DOCUMENTI_ROUTE);
    expect(resetFisicoDocumentiBase(productionEnvironment.apiUrl))
      .toBe('https://gestionale-auto-backend.onrender.com/api/amministrazione/reset-fisico-documenti');
  });

  it('keeps Pages staging bound to its own environment base', () => {
    const pagesBase = pagesEnvironment.apiUrl.endsWith('/')
      ? pagesEnvironment.apiUrl.slice(0, -1) : pagesEnvironment.apiUrl;
    expect(resetFisicoDocumentiBase(pagesEnvironment.apiUrl))
      .toBe(pagesBase + RESET_FISICO_DOCUMENTI_ROUTE);
  });

  it('rejects invalid bases instead of falling back to another Render host', () => {
    expect(() => resetFisicoDocumentiBase('not-a-url')).toThrowError(/RESET_API_BASE_INVALID/);
    expect(() => resetFisicoDocumentiBase('https://example.test/admin')).toThrowError(/RESET_API_BASE_INVALID/);
  });
});
