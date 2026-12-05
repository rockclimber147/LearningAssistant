import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WorkspaceComponent } from './workspace.component';
import { RuntimeConfigService } from '../services/runtime-config.service';
import { AuthService } from '../services/auth.service';

describe('WorkspaceComponent persistence', () => {
  beforeEach(async () => {
    const storedValues = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      clear: () => storedValues.clear(),
      getItem: (key: string) => storedValues.get(key) ?? null,
      setItem: (key: string, value: string) => storedValues.set(key, value),
      removeItem: (key: string) => storedValues.delete(key),
    });
    localStorage.clear();
    localStorage.setItem('learning-assistant.selected-file', 'docs/notes.md');

    await TestBed.configureTestingModule({
      imports: [WorkspaceComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: RuntimeConfigService,
          useValue: { apiBaseUrl: 'http://localhost:8000/api' },
        },
        {
          provide: AuthService,
          useValue: { markUnauthenticated: vi.fn() },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('reopens the last selected Markdown file after loading the file tree', () => {
    const fixture = TestBed.createComponent(WorkspaceComponent);
    fixture.detectChanges();

    const httpTesting = TestBed.inject(HttpTestingController);
    httpTesting.expectOne('http://localhost:8000/api/files').flush([
      {
        name: 'docs',
        canonical_path: 'docs',
        is_folder: true,
        children: [
          {
            name: 'notes.md',
            canonical_path: 'docs/notes.md',
            is_folder: false,
            children: [],
          },
        ],
      },
    ]);

    const contentRequest = httpTesting.expectOne(
      (request) =>
        request.url === 'http://localhost:8000/api/files/content' &&
        request.params.get('path') === 'docs/notes.md',
    );
    contentRequest.flush({ path: 'docs/notes.md', content: '# Saved selection' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.document-name')?.textContent).toContain(
      'docs/notes.md',
    );
    expect(localStorage.getItem('learning-assistant.selected-file')).toBe('docs/notes.md');
  });
});
