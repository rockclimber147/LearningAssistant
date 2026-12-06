import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MonitoringApiService } from './api/monitoring-api.service';
import { AuthService } from './auth/auth.service';

type HealthStatus = 'checking' | 'healthy' | 'unavailable';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly monitoringApi = inject(MonitoringApiService);

  protected readonly authenticationStatus = this.auth.status;
  protected readonly account = this.auth.account;
  protected readonly authenticationError = this.auth.error;
  protected readonly healthStatus = signal<HealthStatus>('checking');
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly lastChecked = signal<string | null>(null);

  constructor() {
    if (this.auth.status() === 'signedIn') {
      void this.checkHealth();
    }
  }

  protected async signIn(): Promise<void> {
    await this.auth.signIn();
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
  }

  protected async checkHealth(): Promise<void> {
    if (this.auth.status() !== 'signedIn') {
      return;
    }

    this.healthStatus.set('checking');
    this.errorMessage.set(null);

    try {
      await this.monitoringApi.checkHealth();
      this.healthStatus.set('healthy');
      this.lastChecked.set(new Date().toLocaleTimeString());
    } catch (error) {
      this.healthStatus.set('unavailable');
      this.errorMessage.set(getHealthErrorMessage(error));
    }
  }
}

function getHealthErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Could not reach the monitoring API. Check the network and CORS configuration.';
    }

    return `Monitoring API returned HTTP ${error.status}${error.statusText ? ` ${error.statusText}` : ''}.`;
  }

  return error instanceof Error ? error.message : 'The monitoring API health check failed.';
}
