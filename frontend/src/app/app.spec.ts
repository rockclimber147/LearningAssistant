import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { RuntimeConfigService } from './services/runtime-config.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: RuntimeConfigService,
          useValue: { apiBaseUrl: 'http://localhost:8000/api' },
        },
      ],
    }).compileComponents();
  });

  it('shows the workspace and switches to the standalone health check tab', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const httpTesting = TestBed.inject(HttpTestingController);
    httpTesting.expectOne('http://localhost:8000/api/files').flush([]);
    const compiled = fixture.nativeElement as HTMLElement;
    const workspace = compiled.querySelector('app-workspace');
    const healthCheck = compiled.querySelector('app-health-check');
    expect(workspace?.classList.contains('inactive')).toBe(false);
    expect(healthCheck?.classList.contains('inactive')).toBe(true);

    const healthTab = compiled.querySelectorAll('nav button')[1] as HTMLButtonElement;
    healthTab.click();
    fixture.detectChanges();

    expect(workspace?.classList.contains('inactive')).toBe(true);
    expect(healthCheck?.classList.contains('inactive')).toBe(false);
    httpTesting.expectOne('http://localhost:8000/api/health').flush({
      status: 'ok',
      message: 'FastAPI backend is healthy!',
    });
    httpTesting.verify();
  });
});
