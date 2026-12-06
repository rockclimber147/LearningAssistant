import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  Signal,
  computed,
  effect,
  signal,
} from '@angular/core';
import { AccountInfo } from '@azure/msal-browser';
import { AuthService, AuthenticationStatus } from './auth/auth.service';
import { AzureResource, MonitoringApiService } from './api/monitoring-api.service';

type DashboardSection = 'overview' | 'resources' | 'activity';
type ApiStatus = 'disconnected' | 'loading' | 'connected' | 'error';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly authStatus: Signal<AuthenticationStatus>;
  protected readonly account: Signal<AccountInfo | null>;
  protected readonly authError: Signal<string | null>;
  protected readonly activeSection = signal<DashboardSection>('overview');
  protected readonly apiStatus = signal<ApiStatus>('disconnected');
  protected readonly apiError = signal<string | null>(null);
  protected readonly resources = signal<AzureResource[]>([]);
  protected readonly resourceCount = computed(() => this.resources().length);
  protected readonly containerAppCount = computed(
    () =>
      this.resources().filter((resource) =>
        resource.type.toLowerCase().includes('microsoft.app/containerapps'),
      ).length,
  );
  private requestId = 0;

  constructor(
    private readonly auth: AuthService,
    private readonly api: MonitoringApiService,
  ) {
    this.authStatus = this.auth.status;
    this.account = this.auth.account;
    this.authError = this.auth.error;

    effect(() => {
      if (this.auth.status() === 'signedIn') {
        void this.loadResources();
        return;
      }

      this.requestId += 1;
      this.resources.set([]);
      this.apiStatus.set('disconnected');
      this.apiError.set(null);
    });
  }

  protected selectSection(section: DashboardSection): void {
    this.activeSection.set(section);
  }

  protected signIn(): void {
    void this.auth.signIn();
  }

  protected signOut(): void {
    void this.auth.signOut();
  }

  protected retryAuthentication(): void {
    void this.auth.initialize();
  }

  protected refresh(): void {
    void this.loadResources();
  }

  private async loadResources(): Promise<void> {
    const requestId = ++this.requestId;
    this.apiStatus.set('loading');
    this.apiError.set(null);

    try {
      const resources = await this.api.listResources();
      if (requestId !== this.requestId || this.auth.status() !== 'signedIn') {
        return;
      }

      this.resources.set(resources);
      this.apiStatus.set('connected');
    } catch (error) {
      if (requestId !== this.requestId) {
        return;
      }

      this.apiError.set(getApiErrorMessage(error));
      this.apiStatus.set('error');
    }
  }
}

function getApiErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Could not reach the monitoring API. Check the network or CORS configuration.';
    }

    return `Monitoring API returned HTTP ${error.status}${error.statusText ? ` ${error.statusText}` : ''}.`;
  }

  return error instanceof Error ? error.message : 'The monitoring API request failed.';
}
