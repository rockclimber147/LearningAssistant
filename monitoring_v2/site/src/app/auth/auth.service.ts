import { HttpClient } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import {
  AccountInfo,
  BrowserCacheLocation,
  InteractionRequiredAuthError,
  PublicClientApplication,
} from '@azure/msal-browser';
import { firstValueFrom } from 'rxjs';

export type AuthenticationStatus =
  | 'initializing'
  | 'unconfigured'
  | 'signedOut'
  | 'signedIn'
  | 'error';

interface MonitoringAuthConfig {
  tenantId: string;
  spaClientId: string;
  apiScope: string;
  apiBaseUrl: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly status = signal<AuthenticationStatus>('initializing');
  readonly account = signal<AccountInfo | null>(null);
  readonly error = signal<string | null>(null);

  private config: MonitoringAuthConfig | null = null;
  private client: PublicClientApplication | null = null;

  constructor(private readonly http: HttpClient) {}

  get apiBaseUrl(): string {
    if (!this.config) {
      throw new Error('Monitoring API configuration is not available.');
    }

    return this.config.apiBaseUrl.replace(/\/+$/, '');
  }

  async initialize(): Promise<void> {
    this.status.set('initializing');
    this.error.set(null);

    try {
      const rawConfig = await firstValueFrom(
        this.http.get<unknown>('/auth-config.json', { cache: 'no-cache' }),
      );
      const config = parseMonitoringAuthConfig(rawConfig);
      if (!config) {
        this.status.set('unconfigured');
        return;
      }

      this.config = config;
      const client = new PublicClientApplication({
        auth: {
          authority: `https://login.microsoftonline.com/${config.tenantId}`,
          clientId: config.spaClientId,
          redirectUri: `${window.location.origin}/`,
        },
        cache: {
          cacheLocation: BrowserCacheLocation.SessionStorage,
        },
      });

      await client.initialize();
      this.client = client;

      const redirectResult = await client.handleRedirectPromise();
      const account =
        redirectResult?.account ??
        client.getActiveAccount() ??
        client.getAllAccounts()[0] ??
        null;

      if (account) {
        client.setActiveAccount(account);
      }

      this.account.set(account);
      this.status.set(account ? 'signedIn' : 'signedOut');
    } catch (error) {
      this.setError(error, 'Could not initialize Microsoft sign-in.');
    }
  }

  async signIn(): Promise<void> {
    try {
      const { client, config } = this.requireConfiguration();
      this.error.set(null);
      await client.loginRedirect({
        scopes: [config.apiScope],
        redirectUri: `${window.location.origin}/`,
      });
    } catch (error) {
      this.setError(error, 'Microsoft sign-in could not be started.');
    }
  }

  async signOut(): Promise<void> {
    try {
      const { client } = this.requireConfiguration();
      this.error.set(null);
      await client.logoutRedirect({
        account: this.account() ?? undefined,
        postLogoutRedirectUri: `${window.location.origin}/`,
      });
    } catch (error) {
      this.setError(error, 'Microsoft sign-out could not be completed.');
    }
  }

  async acquireAccessToken(): Promise<string> {
    const { client, config } = this.requireConfiguration();
    const account = this.account();
    if (!account) {
      throw new Error('Sign in before requesting monitoring data.');
    }

    try {
      const result = await client.acquireTokenSilent({
        account,
        scopes: [config.apiScope],
      });
      return result.accessToken;
    } catch (error) {
      if (error instanceof InteractionRequiredAuthError) {
        const message = 'Your sign-in session needs attention. Sign in again.';
        this.error.set(message);
        this.account.set(null);
        this.status.set('signedOut');
        throw new Error(message, { cause: error });
      }

      throw error;
    }
  }

  private requireConfiguration(): {
    client: PublicClientApplication;
    config: MonitoringAuthConfig;
  } {
    if (!this.client || !this.config) {
      throw new Error('Microsoft sign-in is not configured.');
    }

    return { client: this.client, config: this.config };
  }

  private setError(error: unknown, fallback: string): void {
    this.error.set(error instanceof Error ? error.message : fallback);
    this.status.set('error');
  }
}

function parseMonitoringAuthConfig(value: unknown): MonitoringAuthConfig | null {
  if (!isRecord(value)) {
    return null;
  }

  const { tenantId, spaClientId, apiScope, apiBaseUrl } = value;
  if (
    !isNonEmptyString(tenantId) ||
    !isNonEmptyString(spaClientId) ||
    !isNonEmptyString(apiScope) ||
    !isNonEmptyString(apiBaseUrl)
  ) {
    return null;
  }

  const parsedUrl = new URL(apiBaseUrl);
  const apiPath = parsedUrl.pathname.replace(/\/+$/, '');
  if (
    (parsedUrl.protocol !== 'https:' &&
      !(parsedUrl.protocol === 'http:' && parsedUrl.hostname === 'localhost')) ||
    !apiPath.endsWith('/api') ||
    parsedUrl.search !== '' ||
    parsedUrl.hash !== ''
  ) {
    return null;
  }

  return { tenantId, spaClientId, apiScope, apiBaseUrl };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
