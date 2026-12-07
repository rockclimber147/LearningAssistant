import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { ResourceSummary } from '../api/monitoring-api.service';

interface ResourceGroup {
  name: string;
  resources: ResourceSummary[];
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-resource-inventory',
  styleUrl: './resource-inventory.component.css',
  templateUrl: './resource-inventory.component.html',
})
export class ResourceInventoryComponent {
  readonly resources = input.required<ResourceSummary[]>();
  readonly selectedResourceId = input<string | null>(null);
  readonly resourceSelected = output<ResourceSummary>();
  protected readonly groups = computed(() => groupResources(this.resources()));
}

function groupResources(resources: ResourceSummary[]): ResourceGroup[] {
  const groups = new Map<string, ResourceGroup>();

  for (const resource of resources) {
    const name = getResourceGroupName(resource);
    const key = name.toLowerCase();
    const group = groups.get(key) ?? { name, resources: [] };
    group.resources.push(resource);
    groups.set(key, group);
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      resources: [...group.resources].sort((left, right) =>
        left.name.localeCompare(right.name),
      ),
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

function getResourceGroupName(resource: ResourceSummary): string {
  const explicitGroup = resource.resourceGroup?.trim();
  if (explicitGroup) {
    return explicitGroup;
  }

  const segments = resource.id.split('/').filter(Boolean);
  const resourceGroupIndex = segments.findIndex(
    (segment) => segment.toLowerCase() === 'resourcegroups',
  );
  return resourceGroupIndex >= 0
    ? segments[resourceGroupIndex + 1] ?? 'No resource group'
    : 'Subscription-level resources';
}
