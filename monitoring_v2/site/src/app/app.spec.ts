import { TestBed } from '@angular/core/testing';
import { Component, Input, signal } from '@angular/core';
import { vi } from 'vitest';
import { MonitoringApiService } from './api/monitoring-api.service';
import type {
  ResourceCost,
  ResourceGraph,
  ResourceHealth,
} from './api/monitoring-api.service';
import { AuthService } from './auth/auth.service';
import { App } from './app';
import { ResourceGraphComponent } from './resource-graph/resource-graph.component';

@Component({
  selector: 'app-resource-graph',
  template: `
    <p>{{ graph.nodes.length }} graph nodes {{ graph.nodes[0]?.name }}</p>
    @for (edge of graph.edges; track edge.source + edge.target) {
      <span>{{ edge.relationship }}</span>
    }
  `,
})
class ResourceGraphTestStub {
  @Input({ required: true }) graph!: ResourceGraph;
}

describe('App', () => {
  let checkHealth: () => Promise<void>;
  let getResourceGraph: () => Promise<ResourceGraph>;
  let getResourceHealth: () => Promise<ResourceHealth>;
  let getResourceCost: () => Promise<ResourceCost>;
  let authStatus: ReturnType<typeof signal<'signedIn' | 'signedOut'>>;
  let signIn: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    checkHealth = async () => {};
    getResourceGraph = async () => ({ nodes: [], edges: [] });
    getResourceHealth = async () => ({
      status: 'NotReported',
      title: 'No health status reported',
      summary: 'No Resource Health data.',
      detailedStatus: null,
      reportedTime: null,
    });
    getResourceCost = async () => ({ timeframe: 'MonthToDate', entries: [] });
    authStatus = signal<'signedIn' | 'signedOut'>('signedIn');
    signIn = vi.fn();

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: MonitoringApiService,
          useValue: {
            checkHealth: () => checkHealth(),
            getResourceGraph: () => getResourceGraph(),
            getResourceHealth: () => getResourceHealth(),
            getResourceCost: () => getResourceCost(),
          },
        },
        {
          provide: AuthService,
          useValue: {
            status: authStatus,
            account: signal({ name: 'Monitoring User', username: 'user@example.test' }),
            error: signal(null),
            signIn,
            signOut: vi.fn(),
          },
        },
      ],
    })
      .overrideComponent(App, {
        remove: { imports: [ResourceGraphComponent] },
        add: { imports: [ResourceGraphTestStub] },
      })
      .compileComponents();
  });

  it('checks API health on startup and displays success', async () => {
    getResourceGraph = async () => ({
      nodes: [
        {
          id: '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo',
          name: 'demo-account',
          type: 'Example/accounts',
          location: 'centralus',
          resourceGroup: 'demo',
          tags: { purpose: 'Example monitoring resource' },
          kind: null,
          sku: null,
          provisioningState: 'Succeeded',
        },
      ],
      edges: [],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('API is healthy');
    expect(root.textContent).toContain('Learning Assistant frontend');
    expect(root.textContent).toContain('Nginx /api proxy');
    expect(root.textContent).toContain('/app/data/docs');
    expect(root.textContent).toContain('/app/data/trash');
    expect(root.textContent).toContain('MSAL token');
    expect(root.textContent).toContain('managed identity Reader');
    expect(root.textContent).toContain('Cost Management Reader');
    expect(root.querySelector('[role="alert"]')).toBeNull();

    root
      .querySelector<HTMLButtonElement>('.resource-view-switch button:nth-child(2)')
      ?.click();
    fixture.detectChanges();

    expect(root.textContent).toContain('demo-account');
    expect(root.textContent).toContain('1 types discovered');

    root
      .querySelector<HTMLButtonElement>('.resource-view-switch button:nth-child(3)')
      ?.click();
    fixture.detectChanges();

    expect(root.textContent).toContain('demo');
    root.querySelector<HTMLButtonElement>('.resource-select')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root.textContent).toContain('Example monitoring resource');
    expect(root.textContent).toContain('Azure Resource Health');
  });

  it('does not check API health before sign-in', async () => {
    authStatus.set('signedOut');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Sign in to Monitoring');
  });

  it('shows the health error and retries when requested', async () => {
    let shouldFail = true;
    checkHealth = async () => {
      if (shouldFail) {
        throw new Error('API is not reachable.');
      }
    };

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('API is not reachable.');

    shouldFail = false;
    root.querySelector<HTMLButtonElement>('.refresh-button')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root.textContent).toContain('API is healthy');
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });
});
