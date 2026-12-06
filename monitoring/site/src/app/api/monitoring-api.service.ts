import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

interface HealthResponse {
  status: 'ok';
}

@Injectable({ providedIn: 'root' })
export class MonitoringApiService {
  private apiBaseUrlPromise: Promise<string> | null = null;

  constructor(private readonly http: HttpClient) {}

  async checkHealth(): Promise<void> {
    const apiBaseUrl = await this.getApiBaseUrl();
    const response = await firstValueFrom(
      this.http.get<unknown>(`${apiBaseUrl}/health`, { cache: 'no-cache' }),
    );

    if (!isHealthResponse(response)) {
      throw new Error('The monitoring API returned an invalid health response.');
    }
  }

  private getApiBaseUrl(): Promise<string> {
    if (!this.apiBaseUrlPromise) {
      this.apiBaseUrlPromise = this.readApiBaseUrl().catch((error: unknown) => {
        this.apiBaseUrlPromise = null;
        throw error;
      });
    }

    return this.apiBaseUrlPromise;
  }

  private async readApiBaseUrl(): Promise<string> {
    const config = await firstValueFrom(
      this.http.get<unknown>('/monitoring-config.json', { cache: 'no-cache' }),
    );

    if (!isRecord(config) || typeof config['apiBaseUrl'] !== 'string') {
      throw new Error('The monitoring API URL is not configured for this site.');
    }

    const apiBaseUrl = config['apiBaseUrl'];
    const apiUrl = new URL(apiBaseUrl);
    const apiPath = apiUrl.pathname.replace(/\/+$/, '');
    if (
      (apiUrl.protocol !== 'https:' && apiUrl.hostname !== 'localhost') ||
      !apiPath.endsWith('/api') ||
      apiUrl.search !== '' ||
      apiUrl.hash !== ''
    ) {
      throw new Error('The monitoring API URL must be an HTTPS Azure Functions /api URL.');
    }

    return apiBaseUrl.replace(/\/+$/, '');
  }
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return isRecord(value) && value['status'] === 'ok';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
