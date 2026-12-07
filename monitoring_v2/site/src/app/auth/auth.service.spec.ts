import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('keeps sign-in disabled when deployment configuration is empty', async () => {
    const initialization = service.initialize();
    http
      .expectOne('/auth-config.json')
      .flush({ tenantId: '', spaClientId: '', apiScope: '', apiBaseUrl: '' });
    await initialization;

    expect(service.status()).toBe('unconfigured');
  });

  it('leaves sign-in unconfigured when the API URL is not HTTPS', async () => {
    const initialization = service.initialize();
    http.expectOne('/auth-config.json').flush({
      tenantId: 'tenant-id',
      spaClientId: 'spa-client-id',
      apiScope: 'api://api-client-id/user_impersonation',
      apiBaseUrl: 'http://monitor.example.test/api',
    });
    await initialization;

    expect(service.status()).toBe('unconfigured');
  });
});
