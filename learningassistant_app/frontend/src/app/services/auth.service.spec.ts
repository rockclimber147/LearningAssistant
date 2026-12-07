import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { credentialsInterceptor } from './credentials.interceptor';
import { RuntimeConfigService } from './runtime-config.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([credentialsInterceptor])),
        provideHttpClientTesting(),
        {
          provide: RuntimeConfigService,
          useValue: { apiBaseUrl: 'http://localhost:8000/api' },
        },
      ],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('restores authenticated status from the cookie-backed session endpoint', () => {
    service.restoreSession();

    const request = httpTesting.expectOne('http://localhost:8000/api/auth/session');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ authenticated: true });

    expect(service.status()).toBe('authenticated');
  });

  it('posts the password and relies on the server-set session cookie', () => {
    let completed = false;
    service.login('correct horse').subscribe(() => {
      completed = true;
    });

    const request = httpTesting.expectOne('http://localhost:8000/api/auth/login');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ password: 'correct horse' });
    request.flush({ authenticated: true });

    expect(completed).toBe(true);
    expect(service.status()).toBe('authenticated');
  });
});
