import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { HealthCheckService } from '../../services/health-check.service';

@Component({
  selector: 'app-health-check',
  templateUrl: './health-check.component.html',
  styleUrl: './health-check.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HealthCheckComponent implements OnInit {
  private readonly healthCheckService = inject(HealthCheckService);

  protected readonly status = signal<'loading' | 'ok' | 'error'>('loading');
  protected readonly message = signal('Checking backend connection...');

  ngOnInit(): void {
    this.healthCheckService.getHealth().subscribe({
      next: (response) => {
        this.status.set(response.status === 'ok' ? 'ok' : 'error');
        this.message.set(response.message);
      },
      error: (error: unknown) => {
        this.status.set('error');
        this.message.set('Failed to connect to FastAPI. Check that the backend is running.');
        console.error('Health check request failed.', error);
      },
    });
  }
}
