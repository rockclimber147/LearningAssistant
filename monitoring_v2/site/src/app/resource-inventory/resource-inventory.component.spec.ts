import { TestBed } from '@angular/core/testing';
import type { ResourceSummary } from '../api/monitoring-api.service';
import { ResourceInventoryComponent } from './resource-inventory.component';

describe('ResourceInventoryComponent', () => {
  it('groups resources by resource group and orders groups and resources', async () => {
    await TestBed.configureTestingModule({
      imports: [ResourceInventoryComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ResourceInventoryComponent);
    fixture.componentRef.setInput('resources', [
      resource('zeta', 'second', 'Zeta'),
      resource('alpha', 'later', 'Alpha'),
      resource('alpha', 'first', 'Alpha'),
    ]);
    fixture.detectChanges();

    const groupRows = fixture.nativeElement.querySelectorAll(
      '.resource-group-row',
    ) as NodeListOf<HTMLTableRowElement>;
    const resourceButtons = fixture.nativeElement.querySelectorAll(
      '.resource-select',
    ) as NodeListOf<HTMLButtonElement>;
    const groupNames = Array.from(
      groupRows,
      (row) => row.querySelector('th > span:first-child')?.textContent?.trim() ?? '',
    );
    const groupCounts = Array.from(
      groupRows,
      (row) => row.querySelector('.group-count')?.textContent?.trim() ?? '',
    );
    const resourceNames = Array.from(
      resourceButtons,
      (button) => button.textContent?.trim() ?? '',
    );

    expect(groupNames).toEqual(['Alpha', 'Zeta']);
    expect(groupCounts).toEqual(['2', '1']);
    expect(resourceNames).toEqual(['first', 'later', 'second']);
  });

  it('emits the selected resource when its name is clicked', async () => {
    await TestBed.configureTestingModule({
      imports: [ResourceInventoryComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ResourceInventoryComponent);
    const selected = resource('demo', 'demo', 'Demo');
    fixture.componentRef.setInput('resources', [selected]);
    fixture.detectChanges();
    let emittedResource: ResourceSummary | undefined;
    fixture.componentInstance.resourceSelected.subscribe((value) => {
      emittedResource = value;
    });

    fixture.nativeElement.querySelector('.resource-select').click();

    expect(emittedResource).toEqual(selected);
  });
});

function resource(
  name: string,
  resourceName: string,
  resourceGroup: string,
): ResourceSummary {
  return {
    id: `/subscriptions/example/resourceGroups/${resourceGroup}/providers/Example/accounts/${resourceName}`,
    name,
    type: 'Example/accounts',
    location: 'centralus',
    resourceGroup,
    tags: {},
    kind: null,
    sku: null,
    provisioningState: null,
  };
}
