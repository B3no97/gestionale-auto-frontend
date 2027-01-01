import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ResetFisicoDocumentiComponent } from './reset-fisico-documenti';
import { environment } from '../../../environments/environment';

describe('ResetFisicoDocumentiComponent - download backup', () => {
  let http: HttpTestingController;
  let component: ResetFisicoDocumentiComponent;
  const endpoint = `${environment.apiUrl}/amministrazione/reset-fisico-documenti/backup`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ResetFisicoDocumentiComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    component = TestBed.createComponent(ResetFisicoDocumentiComponent).componentInstance;
    spyOn(URL, 'createObjectURL').and.returnValue('blob:test-backup');
    spyOn(URL, 'revokeObjectURL');
    spyOn(HTMLAnchorElement.prototype, 'click').and.stub();
  });

  afterEach(() => http.verify());

  async function sha256(blob: Blob): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  }

  it('salva il blob solo dopo aver verificato ZIP, lunghezza e SHA-256 esposti da CORS', async () => {
    const blob = new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], { type: 'application/zip' });
    const hash = await sha256(blob);
    const promise = component.scaricaBackup();
    const req = http.expectOne(endpoint);
    req.flush(blob, { headers: new HttpHeaders({
      'Content-Type': 'application/zip',
      'Content-Length': String(blob.size),
      'Content-Disposition': 'attachment; filename="vecto-backup-documenti.zip"',
      'X-Vecto-Backup-SHA256': hash,
      'X-Vecto-Backup-Complete': 'true'
    }) });
    await promise;
    expect(component.backupSha256).toBe(hash);
    expect(component.backupCompleto).toBeTrue();
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it('consente il download diagnostico ma non abilita reset per ZIP incompleto', async () => {
    const blob = new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], { type: 'application/zip' });
    const hash = await sha256(blob);
    const promise = component.scaricaBackup();
    http.expectOne(endpoint).flush(blob, { headers: new HttpHeaders({
      'Content-Type': 'application/zip', 'Content-Length': String(blob.size),
      'Content-Disposition': 'attachment; filename="backup.zip"',
      'X-Vecto-Backup-SHA256': hash, 'X-Vecto-Backup-Complete': 'false'
    }) });
    await promise;
    expect(component.backupScaricatoHash).toBe(hash);
    expect(component.backupSha256).toBe('');
    expect(component.backupCompleto).toBeFalse();
    expect(component.errore).toContain('incompleto');
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
  });

  it('rifiuta il download se Content-Length indica una risposta incompleta', async () => {
    const blob = new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], { type: 'application/zip' });
    const hash = await sha256(blob);
    const promise = component.scaricaBackup();
    http.expectOne(endpoint).flush(blob, { headers: new HttpHeaders({
      'Content-Type': 'application/zip', 'Content-Length': String(blob.size + 10),
      'X-Vecto-Backup-SHA256': hash, 'X-Vecto-Backup-Complete': 'true'
    }) });
    await promise;
    expect(component.backupSha256).toBe('');
    expect(component.errore).toContain('Content-Length');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
