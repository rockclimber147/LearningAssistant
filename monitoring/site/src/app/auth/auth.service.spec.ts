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
});
