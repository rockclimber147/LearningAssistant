import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';

interface HealthResponse {
  status: 'ok';
}

@Injectable({ providedIn: 'root' })
export class MonitoringApiService {
  constructor(
    private readonly http: HttpClient,
    private readonly auth: AuthService,
  ) {}

  async checkHealth(): Promise<void> {
    const accessToken = await this.auth.acquireAccessToken();
    const response = await firstValueFrom(
      this.http.get<unknown>(`${this.auth.apiBaseUrl}/health`, {
        cache: 'no-cache',
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
    );

    if (!isHealthResponse(response)) {
      throw new Error('The monitoring API returned an invalid health response.');
    }
  }
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return isRecord(value) && value['status'] === 'ok';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
