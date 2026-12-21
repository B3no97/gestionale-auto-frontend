import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { jwtInterceptor } from './jwt.interceptor';
import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';

describe('jwtInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const auth = { getToken: () => 'token-di-prova', logout: jasmine.createSpy('logout') };

  beforeEach(() => {
    auth.logout.calls.reset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([jwtInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth }
      ]
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  function rispondi(status: number) {
    http.get(`${environment.apiUrl}/permute`).subscribe({ error: () => {} });
    backend.expectOne(`${environment.apiUrl}/permute`).flush({}, { status, statusText: 'x' });
  }

  it('fa logout su 401', () => { rispondi(401); expect(auth.logout).toHaveBeenCalledTimes(1); });
  it('non fa logout su 500', () => { rispondi(500); expect(auth.logout).not.toHaveBeenCalled(); });
  it('non fa logout su 403', () => { rispondi(403); expect(auth.logout).not.toHaveBeenCalled(); });
});
