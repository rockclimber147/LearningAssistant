import type { ResourceGraph } from '../api/monitoring-api.service';

export const APPLICATION_FLOW_GRAPH: ResourceGraph = {
  nodes: [
    {
      id: 'learning-assistant-frontend',
      name: 'Learning Assistant frontend',
      type: 'Container App · Angular + Nginx',
      location: null,
    },
    {
      id: 'learning-assistant-backend',
      name: 'Learning Assistant backend',
      type: 'Container App · FastAPI',
      location: null,
    },
    {
      id: 'learning-assistant-docs',
      name: 'Docs share',
      type: 'Azure Files share · docs',
      location: null,
    },
    {
      id: 'learning-assistant-trash',
      name: 'Trash share',
      type: 'Azure Files share · trash',
      location: null,
    },
    {
      id: 'monitoring-site',
      name: 'Monitoring site',
      type: 'Azure Static Web App · Angular + MSAL',
      location: null,
    },
    {
      id: 'monitoring-api',
      name: 'Monitoring API',
      type: 'Azure Function App · .NET 8',
      location: null,
    },
    {
      id: 'azure-resource-manager',
      name: 'Azure Resource Manager',
      type: 'Azure subscription control plane',
      location: null,
    },
    {
      id: 'azure-resource-health',
      name: 'Azure Resource Health',
      type: 'Platform availability status API',
      location: null,
    },
    {
      id: 'azure-cost-management',
      name: 'Azure Cost Management',
      type: 'Month-to-date actual cost API',
      location: null,
    },
  ],
  edges: [
    {
      source: 'learning-assistant-frontend',
      target: 'learning-assistant-backend',
      relationship: 'Nginx /api proxy · internal HTTP',
    },
    {
      source: 'learning-assistant-backend',
      target: 'learning-assistant-docs',
      relationship: 'Reads and writes · /app/data/docs',
    },
    {
      source: 'learning-assistant-backend',
      target: 'learning-assistant-trash',
      relationship: 'Moves deleted files · /app/data/trash',
    },
    {
      source: 'monitoring-site',
      target: 'monitoring-api',
      relationship: 'HTTPS API request / JSON response · MSAL token',
    },
    {
      source: 'monitoring-api',
      target: 'azure-resource-manager',
      relationship: 'Queries inventory · managed identity Reader',
    },
    {
      source: 'monitoring-api',
      target: 'azure-resource-health',
      relationship: 'Loads selected resource health · managed identity Reader',
    },
    {
      source: 'monitoring-api',
      target: 'azure-cost-management',
      relationship: 'Loads selected resource cost · Cost Management Reader',
    },
  ],
};
