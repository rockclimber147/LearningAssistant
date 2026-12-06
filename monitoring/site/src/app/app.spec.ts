import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService, AuthenticationStatus } from './auth/auth.service';
import { AzureResource, MonitoringApiService } from './api/monitoring-api.service';
import { App } from './app';

describe('App', () => {
  let authStatus: WritableSignal<AuthenticationStatus>;
  let authError: WritableSignal<string | null>;
  let resources: AzureResource[];
  let apiError: Error | null;
  let signIn: () => Promise<void>;

  beforeEach(async () => {
    authStatus = signal<AuthenticationStatus>('signedOut');
    authError = signal<string | null>(null);
    resources = [];
    apiError = null;
    signIn = async () => {};

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: AuthService,
          useValue: {
            status: authStatus,
            account: signal(null),
            error: authError,
            signIn: () => signIn(),
            signOut: async () => {},
            initialize: async () => {},
          },
        },
        {
          provide: MonitoringApiService,
          useValue: {
            listResources: async () => {
              if (apiError) {
                throw apiError;
              }
              return resources;
            },
          },
        },
      ],
    }).compileComponents();
  });

  it('requires sign-in before showing the dashboard', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Sign in with Microsoft');
    expect(root.querySelector('.application-shell')).toBeNull();
  });

  it('loads Azure resources after sign-in', async () => {
    resources = [
      {
        id: '/subscriptions/example/resourceGroups/demo',
        name: 'demo',
        type: 'Microsoft.Resources/resourceGroups',
        location: 'centralus',
      },
    ];
    authStatus.set('signedIn');

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Overview');
    expect(root.textContent).toContain('API connected');
    expect(root.textContent).toContain('demo');
  });

  it('shows API failures instead of hiding them', async () => {
    authStatus.set('signedIn');
    apiError = new Error('Access denied');

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Access denied');
  });

  it('switches to the resources view when selected', async () => {
    authStatus.set('signedIn');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const resourcesTab = root.querySelector<HTMLButtonElement>('[data-section="resources"]');
    resourcesTab?.click();
    fixture.detectChanges();

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Resources');
    expect(resourcesTab?.getAttribute('aria-current')).toBe('page');
  });
});
