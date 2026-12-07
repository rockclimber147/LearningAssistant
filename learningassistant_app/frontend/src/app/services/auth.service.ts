import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { RuntimeConfigService } from './runtime-config.service';

interface SessionStatus {
  authenticated: boolean;
}

export type AuthenticationStatus = 'checking' | 'authenticated' | 'unauthenticated' | 'unavailable';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(RuntimeConfigService).apiBaseUrl;

  readonly status = signal<AuthenticationStatus>('checking');
  readonly connectionError = signal<string | null>(null);

  restoreSession(): void {
    this.status.set('checking');
    this.connectionError.set(null);
    this.http.get<SessionStatus>(`${this.apiUrl}/auth/session`).subscribe({
      next: (session) =>
        this.status.set(session.authenticated ? 'authenticated' : 'unauthenticated'),
      error: () => {
        this.connectionError.set('Unable to verify your login with the server.');
        this.status.set('unavailable');
      },
    });
  }

  login(password: string): Observable<void> {
    return this.http.post<SessionStatus>(`${this.apiUrl}/auth/login`, { password }).pipe(
      tap(() => this.status.set('authenticated')),
      map(() => undefined),
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/auth/logout`, null).pipe(
      tap(() => this.status.set('unauthenticated')),
      map(() => undefined),
    );
  }

  markUnauthenticated(): void {
    this.status.set('unauthenticated');
  }
}
