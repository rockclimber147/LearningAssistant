import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';

interface HealthResponse {
  status: 'ok';
}

export interface ResourceSummary {
  id: string;
  name: string;
  type: string;
  location: string | null;
  resourceGroup?: string | null;
  tags?: Record<string, string>;
  kind?: string | null;
  sku?: string | null;
  provisioningState?: string | null;
}

export interface ResourceHealth {
  status: string;
  title: string | null;
  summary: string | null;
  detailedStatus: string | null;
  reportedTime: string | null;
}

export interface ResourceCost {
  timeframe: string;
  entries: ResourceCostEntry[];
}

export interface ResourceCostEntry {
  amount: number;
  currency: string;
}

export interface ResourceGraph {
  nodes: ResourceSummary[];
  edges: ResourceGraphEdge[];
}

export interface ResourceGraphEdge {
  source: string;
  target: string;
  relationship: string;
}

@Injectable({ providedIn: 'root' })
export class MonitoringApiService {
  constructor(
    private readonly http: HttpClient,
    private readonly auth: AuthService,
  ) {}

  async checkHealth(): Promise<void> {
    const response = await this.request<unknown>('/health');

    if (!isHealthResponse(response)) {
      throw new Error('The monitoring API returned an invalid health response.');
    }
  }

  async listResources(): Promise<ResourceSummary[]> {
    const response = await this.request<unknown>('/resources');

    if (!isResourceInventoryResponse(response)) {
      throw new Error('The monitoring API returned an invalid resources response.');
    }

    return response.resources;
  }

  async getResourceGraph(): Promise<ResourceGraph> {
    const response = await this.request<unknown>('/resource-graph');

    if (!isResourceGraphResponse(response)) {
      throw new Error('The monitoring API returned an invalid resource graph response.');
    }

    return normalizeResourceGraph(response);
  }

  async getResourceHealth(resourceId: string): Promise<ResourceHealth> {
    const response = await this.request<unknown>(
      '/resource-health',
      new HttpParams().set('resourceId', resourceId),
    );

    if (!isResourceHealthResponse(response)) {
      throw new Error('The monitoring API returned an invalid resource health response.');
    }

    return response.health;
  }

  async getResourceCost(resourceId: string): Promise<ResourceCost> {
    const response = await this.request<unknown>(
      '/resource-cost',
      new HttpParams().set('resourceId', resourceId),
    );

    if (!isResourceCostResponse(response)) {
      throw new Error('The monitoring API returned an invalid resource cost response.');
    }

    return response.cost;
  }

  private async request<T>(path: string, params?: HttpParams): Promise<T> {
    const accessToken = await this.auth.acquireAccessToken();
    return firstValueFrom(
      this.http.get<T>(`${this.auth.apiBaseUrl}${path}`, {
        cache: 'no-cache',
        headers: { Authorization: `Bearer ${accessToken}` },
        params,
      }),
    );
  }
}

function isResourceInventoryResponse(
  value: unknown,
): value is { resources: ResourceSummary[] } {
  return (
    isRecord(value) &&
    Array.isArray(value['resources']) &&
    value['resources'].every(isResourceSummary)
  );
}

function isResourceSummary(value: unknown): value is ResourceSummary {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    value['id'].length > 0 &&
    typeof value['name'] === 'string' &&
    value['name'].length > 0 &&
    typeof value['type'] === 'string' &&
    value['type'].length > 0 &&
    (value['location'] === null || typeof value['location'] === 'string') &&
    isOptionalNullableString(value, 'resourceGroup') &&
    (value['tags'] === undefined || isStringRecord(value['tags'])) &&
    isOptionalNullableString(value, 'kind') &&
    isOptionalNullableString(value, 'sku') &&
    isOptionalNullableString(value, 'provisioningState')
  );
}

function isResourceHealthResponse(
  value: unknown,
): value is { health: ResourceHealth } {
  return (
    isRecord(value) &&
    isRecord(value['health']) &&
    typeof value['health']['status'] === 'string' &&
    isNullableString(value['health']['title']) &&
    isNullableString(value['health']['summary']) &&
    isNullableString(value['health']['detailedStatus']) &&
    isNullableString(value['health']['reportedTime'])
  );
}

function isResourceCostResponse(
  value: unknown,
): value is { cost: ResourceCost } {
  return (
    isRecord(value) &&
    isRecord(value['cost']) &&
    typeof value['cost']['timeframe'] === 'string' &&
    Array.isArray(value['cost']['entries']) &&
    value['cost']['entries'].every(isResourceCostEntry)
  );
}

function isResourceCostEntry(value: unknown): value is ResourceCostEntry {
  return (
    isRecord(value) &&
    typeof value['amount'] === 'number' &&
    Number.isFinite(value['amount']) &&
    typeof value['currency'] === 'string' &&
    value['currency'].length > 0
  );
}

function isResourceGraphResponse(value: unknown): value is ResourceGraph {
  if (
    !isRecord(value) ||
    !Array.isArray(value['nodes']) ||
    !value['nodes'].every(isResourceSummary) ||
    !Array.isArray(value['edges']) ||
    !value['edges'].every(isResourceGraphEdge)
  ) {
    return false;
  }

  const nodeIds = new Set(value['nodes'].map((node) => node.id.toLowerCase()));
  return value['edges'].every(
    (edge) =>
      nodeIds.has(edge.source.toLowerCase()) &&
      nodeIds.has(edge.target.toLowerCase()),
  );
}

function isResourceGraphEdge(value: unknown): value is ResourceGraphEdge {
  return (
    isRecord(value) &&
    typeof value['source'] === 'string' &&
    value['source'].length > 0 &&
    typeof value['target'] === 'string' &&
    value['target'].length > 0 &&
    typeof value['relationship'] === 'string' &&
    value['relationship'].length > 0
  );
}

function normalizeResourceGraph(graph: ResourceGraph): ResourceGraph {
  const nodeIds = new Map(
    graph.nodes.map((node) => [node.id.toLowerCase(), node.id]),
  );
  const edges = graph.edges.map((edge) => {
    const source = nodeIds.get(edge.source.toLowerCase());
    const target = nodeIds.get(edge.target.toLowerCase());

    if (!source || !target) {
      throw new Error('The resource graph contains an edge to a missing node.');
    }

    return { ...edge, source, target };
  });

  return { nodes: graph.nodes, edges };
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return isRecord(value) && value['status'] === 'ok';
}

function isOptionalNullableString(
  value: Record<string, unknown>,
  key: string,
): boolean {
  return value[key] === undefined || isNullableString(value[key]);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    isRecord(value) &&
    Object.values(value).every((item) => typeof item === 'string')
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
