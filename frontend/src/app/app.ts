import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { HealthCheckComponent } from './components/health-check/health-check.component';
import { WorkspaceComponent } from './workspace/workspace.component';

@Component({
  selector: 'app-root',
  imports: [HealthCheckComponent, WorkspaceComponent],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
})
export class App {
  protected readonly activeTab = signal<'workspace' | 'health'>('workspace');
}
