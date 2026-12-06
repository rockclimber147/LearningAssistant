import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { MonitoringApiService } from './monitoring-api.service';

describe('MonitoringApiService', () => {
  let service: MonitoringApiService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MonitoringApiService,
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            apiBaseUrl: 'https://monitor.example.test/api',
            acquireAccessToken: vi.fn().mockResolvedValue('test-access-token'),
          },
        },
      ],
    });
    service = TestBed.inject(MonitoringApiService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends an access token and requires an ok health response', async () => {
    const healthRequest = service.checkHealth();
    const health = await waitForRequest(httpTesting, 'https://monitor.example.test/api/health');
    expect(health.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    health.flush({ status: 'ok' });

    await expect(healthRequest).resolves.toBeUndefined();
  });

  it('rejects a non-ok health payload', async () => {
    const healthRequest = service.checkHealth();
    const health = await waitForRequest(
      httpTesting,
      'https://monitor.example.test/api/health',
    );
    health.flush({ status: 'degraded' });

    await expect(healthRequest).rejects.toThrow('invalid health response');
  });
});

async function waitForRequest(
  httpTesting: HttpTestingController,
  url: string,
): Promise<TestRequest> {
  let request: TestRequest | undefined;
  await vi.waitFor(() => {
    request = httpTesting.expectOne(url);
  });

  if (!request) {
    throw new Error(`Expected an HTTP request to ${url}.`);
  }

  return request;
}
