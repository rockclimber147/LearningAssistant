import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export interface AzureResource {
  id: string;
  name: string;
  type: string;
  location: string | null;
}

interface ResourceListResponse {
  resources: AzureResource[];
}

@Injectable({ providedIn: 'root' })
export class MonitoringApiService {
  constructor(
    private readonly http: HttpClient,
    private readonly auth: AuthService,
  ) {}

  async listResources(): Promise<AzureResource[]> {
    const token = await this.auth.acquireAccessToken();
    const response = await firstValueFrom(
      this.http.get<ResourceListResponse>(`${this.auth.apiBaseUrl}/resources`, {
        headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
      }),
    );

    return response.resources;
  }
}
