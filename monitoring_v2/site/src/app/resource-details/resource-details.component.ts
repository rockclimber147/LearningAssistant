import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  signal,
} from '@angular/core';
import type {
  ResourceCost,
  ResourceHealth,
  ResourceSummary,
} from '../api/monitoring-api.service';
import { MonitoringApiService } from '../api/monitoring-api.service';

type InsightStatus = 'loading' | 'loaded' | 'unavailable';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe],
  selector: 'app-resource-details',
  styleUrl: './resource-details.component.css',
  templateUrl: './resource-details.component.html',
})
export class ResourceDetailsComponent implements OnChanges {
  @Input({ required: true }) resource!: ResourceSummary;
  @Output() readonly closed = new EventEmitter<void>();

  protected readonly healthStatus = signal<InsightStatus>('loading');
  protected readonly health = signal<ResourceHealth | null>(null);
  protected readonly healthError = signal<string | null>(null);
  protected readonly costStatus = signal<InsightStatus>('loading');
  protected readonly cost = signal<ResourceCost | null>(null);
  protected readonly costError = signal<string | null>(null);

  private readonly monitoringApi: MonitoringApiService;
  private loadSequence = 0;

  constructor(monitoringApi: MonitoringApiService) {
    this.monitoringApi = monitoringApi;
  }

  ngOnChanges(): void {
    const sequence = ++this.loadSequence;
    this.healthStatus.set('loading');
    this.health.set(null);
    this.healthError.set(null);
    this.costStatus.set('loading');
    this.cost.set(null);
    this.costError.set(null);
    void this.loadHealth(this.resource.id, sequence);
    void this.loadCost(this.resource.id, sequence);
  }

  protected get description(): string | null {
    const tags = Object.entries(this.resource.tags ?? {});
    for (const key of ['description', 'purpose']) {
      const match = tags.find(([tagName]) => tagName.toLowerCase() === key);
      if (match?.[1].trim()) {
        return match[1].trim();
      }
    }

    return null;
  }

  protected get displayResourceGroup(): string {
    if (this.resource.resourceGroup?.trim()) {
      return this.resource.resourceGroup;
    }

    const segments = this.resource.id.split('/').filter(Boolean);
    const groupIndex = segments.findIndex(
      (segment) => segment.toLowerCase() === 'resourcegroups',
    );
    return groupIndex >= 0
      ? segments[groupIndex + 1] ?? 'No resource group'
      : 'Subscription-level resource';
  }

  protected get tags(): Array<[string, string]> {
    return Object.entries(this.resource.tags ?? {}).sort(([left], [right]) =>
      left.localeCompare(right),
    );
  }

  private async loadHealth(resourceId: string, sequence: number): Promise<void> {
    try {
      const health = await this.monitoringApi.getResourceHealth(resourceId);
      if (sequence !== this.loadSequence) {
        return;
      }

      this.health.set(health);
      this.healthStatus.set('loaded');
    } catch (error) {
      if (sequence !== this.loadSequence) {
        return;
      }

      this.healthError.set(
        getInsightErrorMessage(
          error,
          'Resource Health could not be loaded. Check the monitoring identity permissions and API logs.',
        ),
      );
      this.healthStatus.set('unavailable');
    }
  }

  private async loadCost(resourceId: string, sequence: number): Promise<void> {
    try {
      const cost = await this.monitoringApi.getResourceCost(resourceId);
      if (sequence !== this.loadSequence) {
        return;
      }

      this.cost.set(cost);
      this.costStatus.set('loaded');
    } catch (error) {
      if (sequence !== this.loadSequence) {
        return;
      }

      this.costError.set(
        getInsightErrorMessage(
          error,
          'Cost data could not be loaded. Verify the monitoring identity has Cost Management Reader access.',
        ),
      );
      this.costStatus.set('unavailable');
    }
  }
}

function getInsightErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 401) {
      return 'Your monitoring session has expired. Sign in again to view resource insights.';
    }

    if (error.status === 403) {
      return 'The monitoring identity is not authorized to read this resource insight.';
    }

    if (error.status === 429) {
      return 'Azure is temporarily rate-limiting insight requests. Try again shortly.';
    }

    return `${fallback} (HTTP ${error.status}).`;
  }

  return error instanceof Error ? error.message : fallback;
}
