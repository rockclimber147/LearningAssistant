import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  MonitoringApiService,
} from './api/monitoring-api.service';
import type {
  ResourceGraph,
  ResourceSummary,
} from './api/monitoring-api.service';
import { AuthService } from './auth/auth.service';
import { APPLICATION_FLOW_GRAPH } from './data/application-flow-graph';
import { ResourceDetailsComponent } from './resource-details/resource-details.component';
import { ResourceGraphComponent } from './resource-graph/resource-graph.component';
import { ResourceInventoryComponent } from './resource-inventory/resource-inventory.component';

type HealthStatus = 'checking' | 'healthy' | 'unavailable';
type ResourceStatus = 'loading' | 'loaded' | 'unavailable';
type ResourceView = 'architecture' | 'graph' | 'inventory';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ResourceDetailsComponent,
    ResourceGraphComponent,
    ResourceInventoryComponent,
  ],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly monitoringApi = inject(MonitoringApiService);

  protected readonly authenticationStatus = this.auth.status;
  protected readonly account = this.auth.account;
  protected readonly authenticationError = this.auth.error;
  protected readonly healthStatus = signal<HealthStatus>('checking');
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly lastChecked = signal<string | null>(null);
  protected readonly resourceStatus = signal<ResourceStatus>('loading');
  protected readonly resourceError = signal<string | null>(null);
  protected readonly resources = signal<ResourceSummary[]>([]);
  protected readonly selectedResource = signal<ResourceSummary | null>(null);
  protected readonly resourceGraph = signal<ResourceGraph | null>(null);
  protected readonly applicationFlowGraph = APPLICATION_FLOW_GRAPH;
  protected readonly resourceView = signal<ResourceView>('architecture');
  protected readonly graphEdgeCount = computed(
    () => this.resourceGraph()?.edges.length ?? 0,
  );
  protected readonly resourceCount = computed(() => this.resources().length);
  protected readonly resourceTypeCount = computed(
    () => new Set(this.resources().map((resource) => resource.type)).size,
  );
  protected readonly locationCount = computed(
    () =>
      new Set(
        this.resources()
          .map((resource) => resource.location)
          .filter((location): location is string => location !== null),
      ).size,
  );
  protected readonly lastUpdated = signal<string | null>(null);

  constructor() {
    if (this.auth.status() === 'signedIn') {
      void this.refreshDashboard();
    }
  }

  protected async signIn(): Promise<void> {
    await this.auth.signIn();
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
  }

  protected setResourceView(view: ResourceView): void {
    this.resourceView.set(view);
  }

  protected selectResource(resource: ResourceSummary): void {
    this.selectedResource.set(resource);
  }

  protected closeResourceDetails(): void {
    this.selectedResource.set(null);
  }

  protected async refreshDashboard(): Promise<void> {
    await Promise.all([this.checkHealth(), this.loadResources()]);
  }

  private async checkHealth(): Promise<void> {
    if (this.auth.status() !== 'signedIn') {
      return;
    }

    this.healthStatus.set('checking');
    this.errorMessage.set(null);

    try {
      await this.monitoringApi.checkHealth();
      this.healthStatus.set('healthy');
      this.lastChecked.set(new Date().toLocaleTimeString());
    } catch (error) {
      this.healthStatus.set('unavailable');
      this.errorMessage.set(getHealthErrorMessage(error));
    }
  }

  private async loadResources(): Promise<void> {
    if (this.auth.status() !== 'signedIn') {
      return;
    }

    this.resourceStatus.set('loading');
    this.resourceError.set(null);

    try {
      const graph = await this.monitoringApi.getResourceGraph();
      this.resourceGraph.set(graph);
      this.resources.set(graph.nodes);
      const selectedResourceId = this.selectedResource()?.id.toLowerCase();
      this.selectedResource.set(
        selectedResourceId
          ? graph.nodes.find(
              (resource) => resource.id.toLowerCase() === selectedResourceId,
            ) ?? null
          : null,
      );
      this.resourceStatus.set('loaded');
      this.lastUpdated.set(new Date().toLocaleTimeString());
    } catch (error) {
      this.resourceStatus.set('unavailable');
      this.resourceError.set(getResourceErrorMessage(error));
    }
  }
}

function getHealthErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Could not reach the monitoring API. Check the network and CORS configuration.';
    }

    return `Monitoring API returned HTTP ${error.status}${error.statusText ? ` ${error.statusText}` : ''}.`;
  }

  return error instanceof Error ? error.message : 'The monitoring API health check failed.';
}

function getResourceErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Could not reach the resource graph API. Check the network and CORS configuration.';
    }

    return `Resource graph returned HTTP ${error.status}${error.statusText ? ` ${error.statusText}` : ''}.`;
  }

  return error instanceof Error ? error.message : 'The Azure resource graph could not be loaded.';
}
