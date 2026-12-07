import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { RuntimeConfigService } from './runtime-config.service';

describe('RuntimeConfigService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('loads and normalizes the configured API base URL', async () => {
    const service = TestBed.inject(RuntimeConfigService);
    const httpTesting = TestBed.inject(HttpTestingController);
    const loaded = firstValueFrom(service.load());

    httpTesting.expectOne('/runtime-config.json').flush({
      apiBaseUrl: 'https://api.example.com/api/',
      version: '0.1.0',
      commit: 'a1b2c3d',
    });
    await loaded;

    expect(service.apiBaseUrl).toBe('https://api.example.com/api');
    expect(service.appVersion).toBe('0.1.0');
    expect(service.buildCommit).toBe('a1b2c3d');
    httpTesting.verify();
  });

  it('rejects invalid API base URLs', async () => {
    const service = TestBed.inject(RuntimeConfigService);
    const httpTesting = TestBed.inject(HttpTestingController);
    const loaded = firstValueFrom(service.load());

    httpTesting.expectOne('/runtime-config.json').flush({
      apiBaseUrl: 'javascript:alert(1)',
      version: '0.1.0',
      commit: 'a1b2c3d',
    });

    await expect(loaded).rejects.toThrow(
      'apiBaseUrl must be an HTTP(S) URL or a root-relative path.',
    );
    httpTesting.verify();
  });

  it('rejects runtime config without version metadata', async () => {
    const service = TestBed.inject(RuntimeConfigService);
    const httpTesting = TestBed.inject(HttpTestingController);
    const loaded = firstValueFrom(service.load());

    httpTesting.expectOne('/runtime-config.json').flush({
      apiBaseUrl: '/api',
    });

    await expect(loaded).rejects.toThrow(
      'runtime-config.json must contain non-empty version and commit strings.',
    );
    httpTesting.verify();
  });
});
