import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { MonitoringApiService } from './api/monitoring-api.service';
import type { ResourceSummary } from './api/monitoring-api.service';
import { AuthService } from './auth/auth.service';
import { App } from './app';

describe('App', () => {
  let checkHealth: () => Promise<void>;
  let listResources: () => Promise<ResourceSummary[]>;
  let authStatus: ReturnType<typeof signal<'signedIn' | 'signedOut'>>;
  let signIn: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    checkHealth = async () => {};
    listResources = async () => [];
    authStatus = signal<'signedIn' | 'signedOut'>('signedIn');
    signIn = vi.fn();

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: MonitoringApiService,
          useValue: {
            checkHealth: () => checkHealth(),
            listResources: () => listResources(),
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
    }).compileComponents();
  });

  it('checks API health on startup and displays success', async () => {
    listResources = async () => [
      {
        id: '/subscriptions/example/resourceGroups/demo/providers/Example/accounts/demo',
        name: 'demo-account',
        type: 'Example/accounts',
        location: 'centralus',
      },
    ];
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('API is healthy');
    expect(root.textContent).toContain('demo-account');
    expect(root.textContent).toContain('1 types discovered');
    expect(root.querySelector('[role="alert"]')).toBeNull();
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
