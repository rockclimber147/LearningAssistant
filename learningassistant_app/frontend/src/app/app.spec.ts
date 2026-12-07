import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { App } from './app';
import { AuthService } from './services/auth.service';
import { RuntimeConfigService } from './services/runtime-config.service';

describe('App', () => {
  const authStub = {
    status: signal<'authenticated' | 'unauthenticated'>('authenticated'),
    restoreSession: vi.fn(),
    logout: vi.fn(() => of(undefined)),
  };

  beforeEach(async () => {
    const storedValues = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      clear: () => storedValues.clear(),
      getItem: (key: string) => storedValues.get(key) ?? null,
      setItem: (key: string, value: string) => storedValues.set(key, value),
      removeItem: (key: string) => storedValues.delete(key),
    });
    localStorage.clear();
    authStub.status.set('authenticated');
    authStub.restoreSession.mockClear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authStub },
        {
          provide: RuntimeConfigService,
          useValue: {
            apiBaseUrl: 'http://localhost:8000/api',
            appVersion: '0.1.0',
            buildCommit: 'a1b2c3d',
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('shows the workspace and switches to the standalone health check tab', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const httpTesting = TestBed.inject(HttpTestingController);
    httpTesting.expectOne('http://localhost:8000/api/files').flush([]);
    const compiled = fixture.nativeElement as HTMLElement;
    const workspace = compiled.querySelector('app-workspace');
    const healthCheck = compiled.querySelector('app-health-check');
    const brand = compiled.querySelector('.brand');
    expect(brand?.getAttribute('title')).toBe('LearningAssistant v0.1.0+a1b2c3d');
    expect(workspace?.classList.contains('inactive')).toBe(false);
    expect(healthCheck?.classList.contains('inactive')).toBe(true);

    const healthTab = compiled.querySelectorAll('nav button')[1] as HTMLButtonElement;
    healthTab.click();
    fixture.detectChanges();

    expect(workspace?.classList.contains('inactive')).toBe(true);
    expect(healthCheck?.classList.contains('inactive')).toBe(false);
    expect(localStorage.getItem('learning-assistant.active-tab')).toBe('health');
    httpTesting.expectOne('http://localhost:8000/api/health').flush({
      status: 'ok',
      message: 'FastAPI backend is healthy!',
    });

    fixture.destroy();
    const refreshedFixture = TestBed.createComponent(App);
    refreshedFixture.detectChanges();
    httpTesting.expectOne('http://localhost:8000/api/files').flush([]);
    httpTesting.expectOne('http://localhost:8000/api/health').flush({
      status: 'ok',
      message: 'FastAPI backend is healthy!',
    });

    const restoredHealthTab = refreshedFixture.nativeElement.querySelectorAll(
      'nav button',
    )[1] as HTMLButtonElement;
    expect(restoredHealthTab.classList.contains('active')).toBe(true);
    httpTesting.verify();
  });

  it('does not instantiate application tabs before authentication succeeds', () => {
    authStub.status.set('unauthenticated');

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('app-login')).not.toBeNull();
    expect(compiled.querySelector('app-workspace')).toBeNull();
    expect(authStub.restoreSession).toHaveBeenCalled();
  });
});
