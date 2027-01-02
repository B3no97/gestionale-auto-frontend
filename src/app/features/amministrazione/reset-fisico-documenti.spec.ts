import { HttpErrorResponse, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TimeoutError } from 'rxjs';
import { ResetFisicoDocumentiComponent } from './reset-fisico-documenti';
import { environment } from '../../../environments/environment';

describe('ResetFisicoDocumentiComponent - streaming backup', () => {
  let http: HttpTestingController;
  let component: ResetFisicoDocumentiComponent;
  let fixture: any;
  const proof = 'signed_admin_fingerprint.proof_signature';
  const previewToken = 'current-preview-token';
  const endpoint = `${environment.apiUrl}/amministrazione/reset-fisico-documenti/backup?previewToken=${previewToken}`;

  function zipFixture(includeMarker: boolean): Blob {
    const start = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]);
    const marker = new TextEncoder().encode(includeMarker ? 'VECTO-BACKUP-COMPLETE|' + proof + '\n' : 'backup-incomplete');
    const end = new Uint8Array(22);
    end.set([0x50, 0x4b, 0x05, 0x06], 0);
    return new Blob([start, marker, end], { type: 'application/zip' });
  }

  function headers(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="vecto-backup-documenti.zip"',
      'X-Vecto-Backup-Complete': 'streaming-manifest-v2',
      'X-Vecto-Backup-Manifest': 'manifest.json'
    });
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ResetFisicoDocumentiComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ResetFisicoDocumentiComponent);
    component = fixture.componentInstance;
    component.preview = {
      token: previewToken, scadenzaToken: '2027-01-02T10:00:00Z', resetConsentito: false,
      conteggi: {}, bloccanti: [], preservati: [],
      diagnosticaStorage: { attesi: 0, presentiVerificati: 0, eccezioniEsplicite: 0,
        mancanti: 0, hashDiscordanti: 0, nonLeggibili: 0, perTipo: {},
        perStatoDocumentoCoda: {}, eccezioni: [], bloccanti: [] }
    } as any;
    fixture.detectChanges();
    spyOn(URL, 'createObjectURL').and.returnValue('blob:test-backup');
    spyOn(URL, 'revokeObjectURL');
    spyOn(HTMLAnchorElement.prototype, 'click').and.stub();
  });

  afterEach(() => http.verify());

  it('renderizza il testo Reset senza sequenze di escape letterali', () => {
    expect(fixture.nativeElement.textContent).not.toContain('\\n');
  });

  it('accetta il marker firmato solo con terminatore ZIP completo e scarica il Blob', async () => {
    const blob = zipFixture(true);
    const promise = component.scaricaBackup();
    const req = http.expectOne(endpoint);
    req.flush(blob, { headers: headers() });
    await promise;
    expect(component.backupSha256).toBe(proof);
    expect(component.backupCompleto).toBeTrue();
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it('consente il download diagnostico ma non abilita reset senza marker completo', async () => {
    const blob = zipFixture(false);
    const promise = component.scaricaBackup();
    http.expectOne(endpoint).flush(blob, { headers: headers() });
    await promise;
    expect(component.backupScaricatoHash).toContain('manifest incompleto');
    expect(component.backupSha256).toBe('');
    expect(component.backupCompleto).toBeFalse();
    expect(component.errore).toContain('BACKUP_INCOMPLETE');
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
  });

  it('rifiuta un download troncato senza EOCD e non crea una prova utilizzabile', async () => {
    const blob = new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], { type: 'application/zip' });
    const promise = component.scaricaBackup();
    http.expectOne(endpoint).flush(blob, { headers: headers() });
    await promise;
    expect(component.backupSha256).toBe('');
    expect(component.backupCompleto).toBeFalse();
    expect(component.errore).toContain('BACKUP_TRUNCATED');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('trasforma status 0 in errore trasporto specifico e sanificato', async () => {
    const promise = component.scaricaBackup();
    http.expectOne(endpoint).error(new ProgressEvent('error'));
    await promise;
    expect(component.backupSha256).toBe('');
    expect(component.errore).toContain('BACKUP_TRANSPORT_INTERRUPTED');
    expect(component.errore).not.toContain('Unknown');
  });

  it('classifica il timeout del client con fase e codice specifici', () => {
    const error = (component as any).messaggio(new TimeoutError(), 'fallback');
    expect(error).toContain('BACKUP_TIMEOUT');
    expect(error).toContain('DOWNLOAD_STREAMING');
    expect(error).not.toContain('Unknown');
  });

  it('classifica il timeout server HTTP 504 senza errore generico', () => {
    const error = (component as any).messaggio(new HttpErrorResponse({ status: 504, statusText: 'Gateway Timeout' }), 'fallback');
    expect(error).toContain('BACKUP_SERVER_TIMEOUT');
    expect(error).toContain('HTTP 504');
    expect(error).not.toContain('Unknown');
  });

  it('classifica il token anteprima scaduto o non valido', async () => {
    const promise = component.scaricaBackup();
    http.expectOne(endpoint).flush(new Blob(['{"message":"forbidden"}'], { type: 'application/json' }), { status: 403, statusText: 'Forbidden' });
    await promise;
    expect(component.backupSha256).toBe('');
    expect(component.errore).toContain('BACKUP_PREVIEW_INVALID');
  });

  it('non accetta un contratto backup non riconosciuto', async () => {
    const blob = zipFixture(true);
    const promise = component.scaricaBackup();
    http.expectOne(endpoint).flush(blob, { headers: headers().set('X-Vecto-Backup-Complete', 'true') });
    await promise;
    expect(component.backupSha256).toBe('');
    expect(component.errore).toContain('BACKUP_CONTRACT_INVALID');
  });
});
