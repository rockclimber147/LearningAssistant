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

  it('loads the authenticated Azure resource inventory', async () => {
    const inventoryRequest = service.listResources();
    const inventory = await waitForRequest(
      httpTesting,
      'https://monitor.example.test/api/resources',
    );
    expect(inventory.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    inventory.flush({
      resources: [
        {
          id: '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo',
          name: 'demo',
          type: 'Example/accounts',
          location: 'centralus',
        },
      ],
    });

    await expect(inventoryRequest).resolves.toEqual([
      {
        id: '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo',
        name: 'demo',
        type: 'Example/accounts',
        location: 'centralus',
      },
    ]);
  });

  it('rejects malformed resource inventory responses', async () => {
    const inventoryRequest = service.listResources();
    const inventory = await waitForRequest(
      httpTesting,
      'https://monitor.example.test/api/resources',
    );
    inventory.flush({ resources: [{ id: 'resource-without-required-fields' }] });

    await expect(inventoryRequest).rejects.toThrow('invalid resources response');
  });

  it('loads Resource Health for the selected resource', async () => {
    const resourceId =
      '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo';
    const healthRequest = service.getResourceHealth(resourceId);
    const health = await waitForRequest(
      httpTesting,
      'https://monitor.example.test/api/resource-health',
      { resourceId },
    );
    expect(health.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    health.flush({
      health: {
        status: 'Available',
        title: 'Available',
        summary: null,
        detailedStatus: null,
        reportedTime: null,
      },
    });

    await expect(healthRequest).resolves.toMatchObject({ status: 'Available' });
  });

  it('loads month-to-date cost for the selected resource', async () => {
    const resourceId =
      '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo';
    const costRequest = service.getResourceCost(resourceId);
    const cost = await waitForRequest(
      httpTesting,
      'https://monitor.example.test/api/resource-cost',
      { resourceId },
    );
    expect(cost.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    cost.flush({
      cost: {
        timeframe: 'MonthToDate',
        entries: [{ amount: 12.5, currency: 'USD' }],
      },
    });

    await expect(costRequest).resolves.toEqual({
      timeframe: 'MonthToDate',
      entries: [{ amount: 12.5, currency: 'USD' }],
    });
  });

  it('normalizes resource graph edges to canonical ARM node IDs', async () => {
    const graphRequest = service.getResourceGraph();
    const graph = await waitForRequest(
      httpTesting,
      'https://monitor.example.test/api/resource-graph',
    );
    expect(graph.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    graph.flush({
      nodes: [
        {
          id: '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo',
          name: 'demo',
          type: 'Example/accounts',
          location: 'centralus',
        },
        {
          id: '/subscriptions/example/resourceGroups/demo/providers/Example/plans/demo',
          name: 'demo-plan',
          type: 'Example/plans',
          location: 'centralus',
        },
      ],
      edges: [
        {
          source: '/subscriptions/example/RESOURCEGROUPS/demo/providers/Example/accounts/demo',
          target: '/subscriptions/example/resourcegroups/demo/providers/Example/plans/demo',
          relationship: 'hosted by',
        },
      ],
    });

    await expect(graphRequest).resolves.toEqual({
      nodes: [
        {
          id: '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo',
          name: 'demo',
          type: 'Example/accounts',
          location: 'centralus',
        },
        {
          id: '/subscriptions/example/resourceGroups/demo/providers/Example/plans/demo',
          name: 'demo-plan',
          type: 'Example/plans',
          location: 'centralus',
        },
      ],
      edges: [
        {
          source: '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo',
          target: '/subscriptions/example/resourceGroups/demo/providers/Example/plans/demo',
          relationship: 'hosted by',
        },
      ],
    });
  });

  it('rejects resource graph edges without relationship labels', async () => {
    const graphRequest = service.getResourceGraph();
    const graph = await waitForRequest(
      httpTesting,
      'https://monitor.example.test/api/resource-graph',
    );
    graph.flush({
      nodes: [],
      edges: [{ source: 'source', target: 'target' }],
    });

    await expect(graphRequest).rejects.toThrow('invalid resource graph response');
  });

  it('rejects resource graph edges that reference missing nodes', async () => {
    const graphRequest = service.getResourceGraph();
    const graph = await waitForRequest(
      httpTesting,
      'https://monitor.example.test/api/resource-graph',
    );
    graph.flush({
      nodes: [],
      edges: [{ source: 'source', target: 'missing', relationship: 'references' }],
    });

    await expect(graphRequest).rejects.toThrow('invalid resource graph response');
  });
});

async function waitForRequest(
  httpTesting: HttpTestingController,
  url: string,
  params: Record<string, string> = {},
): Promise<TestRequest> {
  let request: TestRequest | undefined;
  await vi.waitFor(() => {
    request = httpTesting.expectOne((candidate) =>
      candidate.url === url &&
      Object.entries(params).every(
        ([name, value]) => candidate.params.get(name) === value,
      ),
    );
  });

  if (!request) {
    throw new Error(`Expected an HTTP request to ${url}.`);
  }

  return request;
}
