import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('Overview');
    expect(compiled.textContent).toContain('API not connected');
  });

  it('switches to the resources placeholder when selected', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const resourcesTab = root.querySelector<HTMLButtonElement>('[data-section="resources"]');
    resourcesTab?.click();
    fixture.detectChanges();

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Resources');
    expect(resourcesTab?.getAttribute('aria-current')).toBe('page');
  });
});
