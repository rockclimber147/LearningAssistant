import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-root',
  imports: [],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.css',
})
export class App implements OnInit {
  private http = inject(HttpClient);

  protected readonly status = signal<'loading' | 'ok' | 'error'>('loading');
  protected readonly message = signal('Checking backend connection...');

  ngOnInit() {
    this.http
      .get<{ status: string; message: string }>('http://localhost:8000/api/health')
      .subscribe({
        next: (res) => {
          this.status.set(res.status as 'ok' | 'error');
          this.message.set(res.message);
        },
        error: (err) => {
          this.status.set('error');
          this.message.set('Failed to connect to FastAPI. Check the console.');
          console.error(err);
        },
      });
  }
}
