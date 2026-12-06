import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

type DashboardSection = 'overview' | 'resources' | 'activity';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly activeSection = signal<DashboardSection>('overview');

  protected selectSection(section: DashboardSection): void {
    this.activeSection.set(section);
  }
}
