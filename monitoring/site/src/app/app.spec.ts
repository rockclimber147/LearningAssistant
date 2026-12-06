import { TestBed } from '@angular/core/testing';
import { MonitoringApiService } from './api/monitoring-api.service';
import { App } from './app';

describe('App', () => {
  let checkHealth: () => Promise<void>;

  beforeEach(async () => {
    checkHealth = async () => {};

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: MonitoringApiService,
          useValue: {
            checkHealth: () => checkHealth(),
          },
        },
      ],
    }).compileComponents();
  });

  it('checks API health on startup and displays success', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('API is healthy');
    expect(root.querySelector('[role="alert"]')).toBeNull();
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
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root.textContent).toContain('API is healthy');
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });
});
