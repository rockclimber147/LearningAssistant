import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private readonly http = inject(HttpClient);
  private configuredApiBaseUrl: string | null = null;
  private configuredAppVersion: string | null = null;
  private configuredBuildCommit: string | null = null;

  load(): Observable<void> {
    return this.http.get<unknown>('/runtime-config.json').pipe(
      map((config) => {
        if (
          typeof config !== 'object' ||
          config === null ||
          !('apiBaseUrl' in config) ||
          typeof config.apiBaseUrl !== 'string'
        ) {
          throw new Error('runtime-config.json must contain a string apiBaseUrl.');
        }

        if (
          !('version' in config) ||
          typeof config.version !== 'string' ||
          !config.version.trim() ||
          !('commit' in config) ||
          typeof config.commit !== 'string' ||
          !config.commit.trim()
        ) {
          throw new Error('runtime-config.json must contain non-empty version and commit strings.');
        }

        this.configuredApiBaseUrl = this.validateApiBaseUrl(config.apiBaseUrl);
        this.configuredAppVersion = config.version.trim();
        this.configuredBuildCommit = config.commit.trim();
      }),
    );
  }

  get apiBaseUrl(): string {
    if (this.configuredApiBaseUrl === null) {
      throw new Error('The frontend runtime configuration has not been loaded.');
    }

    return this.configuredApiBaseUrl;
  }

  get appVersion(): string {
    if (this.configuredAppVersion === null) {
      throw new Error('The frontend runtime configuration has not been loaded.');
    }

    return this.configuredAppVersion;
  }

  get buildCommit(): string {
    if (this.configuredBuildCommit === null) {
      throw new Error('The frontend runtime configuration has not been loaded.');
    }

    return this.configuredBuildCommit;
  }

  private validateApiBaseUrl(value: string): string {
    const apiBaseUrl = value.trim().replace(/\/+$/, '');
    if (!apiBaseUrl) {
      throw new Error('The configured apiBaseUrl cannot be empty.');
    }
    if (apiBaseUrl.includes('?') || apiBaseUrl.includes('#')) {
      throw new Error('apiBaseUrl cannot include a query string or fragment.');
    }
    if (apiBaseUrl.startsWith('/') && !apiBaseUrl.startsWith('//')) {
      return apiBaseUrl;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(apiBaseUrl);
    } catch {
      throw new Error('apiBaseUrl must be an HTTP(S) URL or a root-relative path.');
    }

    if (
      !['http:', 'https:'].includes(parsedUrl.protocol) ||
      !parsedUrl.host ||
      parsedUrl.username ||
      parsedUrl.password ||
      parsedUrl.search ||
      parsedUrl.hash
    ) {
      throw new Error('apiBaseUrl must be an HTTP(S) URL or a root-relative path.');
    }

    return apiBaseUrl;
  }
}
