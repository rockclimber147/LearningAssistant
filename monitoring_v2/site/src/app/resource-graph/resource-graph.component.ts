import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';
import type { Core } from 'cytoscape';
import type {
  ResourceGraph,
  ResourceSummary,
} from '../api/monitoring-api.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-resource-graph',
  styleUrl: './resource-graph.component.css',
  templateUrl: './resource-graph.component.html',
})
export class ResourceGraphComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) graph!: ResourceGraph;
  @ViewChild('graphCanvas') private graphCanvas?: ElementRef<HTMLDivElement>;

  protected readonly selectedResource = signal<ResourceSummary | null>(null);
  protected readonly graphLoadError = signal<string | null>(null);
  private graphInstance?: Core;
  private renderGeneration = 0;

  ngAfterViewInit(): void {
    this.renderGraph();
  }

  ngOnChanges(): void {
    this.renderGraph();
  }

  ngOnDestroy(): void {
    this.renderGeneration += 1;
    this.graphInstance?.destroy();
  }

  protected zoomIn(): void {
    this.graphInstance?.zoom({
      level: this.graphInstance.zoom() * 1.2,
      renderedPosition: {
        x: (this.graphCanvas?.nativeElement.clientWidth ?? 0) / 2,
        y: (this.graphCanvas?.nativeElement.clientHeight ?? 0) / 2,
      },
    });
  }

  protected zoomOut(): void {
    this.graphInstance?.zoom({
      level: this.graphInstance.zoom() / 1.2,
      renderedPosition: {
        x: (this.graphCanvas?.nativeElement.clientWidth ?? 0) / 2,
        y: (this.graphCanvas?.nativeElement.clientHeight ?? 0) / 2,
      },
    });
  }

  protected fitGraph(): void {
    this.graphInstance?.fit(undefined, 36);
  }

  private renderGraph(): void {
    const container = this.graphCanvas?.nativeElement;
    if (!container || !this.graph) {
      return;
    }

    const renderGeneration = ++this.renderGeneration;
    this.graphInstance?.destroy();
    this.graphInstance = undefined;
    this.selectedResource.set(null);
    this.graphLoadError.set(null);
    void this.createGraph(container, renderGeneration);
  }

  private async createGraph(
    container: HTMLDivElement,
    renderGeneration: number,
  ): Promise<void> {
    try {
      const { default: createCytoscape } = await import('cytoscape');
      if (renderGeneration !== this.renderGeneration) {
        return;
      }

      const graph = this.graph;
      this.graphInstance = createCytoscape({
        container,
        elements: [
          ...graph.nodes.map((resource) => ({
            data: {
              id: resource.id,
              label: resource.name,
              type: resource.type,
            },
          })),
          ...graph.edges.map((edge, index) => ({
            data: {
              id: `relationship-${index}`,
              source: edge.source,
              target: edge.target,
              label: edge.relationship,
            },
          })),
        ],
        layout: {
          name: 'cose',
          animate: false,
          nodeRepulsion: 6000,
          idealEdgeLength: 150,
          padding: 36,
        },
        minZoom: 0.2,
        maxZoom: 3,
        style: [
          {
            selector: 'node',
            style: {
              label: 'data(label)',
              'text-wrap': 'wrap',
              'text-max-width': '110px',
              'text-valign': 'center',
              'text-halign': 'center',
              'font-size': 10,
              color: '#e1e4e9',
              'background-color': '#35557d',
              'border-color': '#7099c9',
              'border-width': 1,
              shape: 'round-rectangle',
              width: 130,
              height: 46,
              'text-outline-color': '#25282e',
              'text-outline-width': 1,
            },
          },
          {
            selector: 'edge',
            style: {
              label: 'data(label)',
              width: 1.5,
              'line-color': '#66758a',
              'target-arrow-color': '#8296b1',
              'target-arrow-shape': 'triangle',
              'curve-style': 'bezier',
              color: '#c4ccd7',
              'font-size': 8,
              'text-background-color': '#25282e',
              'text-background-opacity': 1,
              'text-background-padding': '2px',
            },
          },
          {
            selector: 'node:selected',
            style: {
              'background-color': '#537eaf',
              'border-color': '#b5d3fa',
              'border-width': 2,
            },
          },
        ],
      });

      const resourcesById = new Map(
        graph.nodes.map((resource) => [resource.id.toLowerCase(), resource]),
      );
      this.graphInstance.on('tap', 'node', (event) => {
        const resource = resourcesById.get(event.target.id().toLowerCase()) ?? null;
        this.selectedResource.set(resource);
      });
    } catch (error) {
      if (renderGeneration === this.renderGeneration) {
        this.graphLoadError.set(
          error instanceof Error
            ? `The graph renderer could not be loaded: ${error.message}`
            : 'The graph renderer could not be loaded.',
        );
      }
    }
  }
}
