import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { HealthCheckComponent } from './components/health-check/health-check.component';
import { LoginComponent } from './components/login/login.component';
import { AuthService } from './services/auth.service';
import { RuntimeConfigService } from './services/runtime-config.service';
import { WorkspaceComponent } from './workspace/workspace.component';

type ApplicationTab = 'workspace' | 'health';

@Component({
  selector: 'app-root',
  imports: [HealthCheckComponent, LoginComponent, WorkspaceComponent],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly runtimeConfig = inject(RuntimeConfigService);
  protected readonly activeTab = signal<ApplicationTab>(this.readActiveTab());
  protected readonly logoutError = signal<string | null>(null);

  ngOnInit(): void {
    this.auth.restoreSession();
  }

  protected selectTab(tab: ApplicationTab): void {
    this.activeTab.set(tab);
    try {
      localStorage.setItem('learning-assistant.active-tab', tab);
    } catch (error) {
      console.warn('Could not persist the selected application tab.', error);
    }
  }

  protected retrySessionCheck(): void {
    this.auth.restoreSession();
  }

  protected logout(): void {
    this.logoutError.set(null);
    this.auth.logout().subscribe({
      error: () => this.logoutError.set('Unable to sign out. Please try again.'),
    });
  }

  private readActiveTab(): ApplicationTab {
    try {
      return localStorage.getItem('learning-assistant.active-tab') === 'health'
        ? 'health'
        : 'workspace';
    } catch (error) {
      console.warn('Could not restore the selected application tab.', error);
      return 'workspace';
    }
  }
}
