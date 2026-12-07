import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const config = {
  tenantId: process.env.MONITORING_TENANT_ID,
  spaClientId: process.env.MONITORING_SPA_CLIENT_ID,
  apiScope: process.env.MONITORING_API_SCOPE,
  apiBaseUrl: process.env.MONITORING_API_BASE_URL,
};

const missingValues = Object.entries(config)
  .filter(([, value]) => typeof value !== 'string' || value.trim() === '')
  .map(([name]) => name);

if (missingValues.length > 0) {
  throw new Error(`Missing monitoring deployment configuration: ${missingValues.join(', ')}`);
}

const apiUrl = new URL(config.apiBaseUrl);
if (apiUrl.protocol !== 'https:' || !apiUrl.pathname.replace(/\/+$/, '').endsWith('/api')) {
  throw new Error('MONITORING_API_BASE_URL must be an HTTPS Azure Functions /api URL.');
}

await writeFile(
  fileURLToPath(new URL('../public/auth-config.json', import.meta.url)),
  `${JSON.stringify(config, null, 2)}\n`,
);
