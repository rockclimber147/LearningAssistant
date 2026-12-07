import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const apiBaseUrl = process.env.MONITORING_API_BASE_URL;
if (typeof apiBaseUrl !== 'string' || apiBaseUrl.trim() === '') {
  throw new Error('MONITORING_API_BASE_URL must be set.');
}

const parsedUrl = new URL(apiBaseUrl);
const apiPath = parsedUrl.pathname.replace(/\/+$/, '');
if (
  (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost') ||
  !apiPath.endsWith('/api') ||
  parsedUrl.search !== '' ||
  parsedUrl.hash !== ''
) {
  throw new Error('MONITORING_API_BASE_URL must be an HTTPS Azure Functions /api URL.');
}

await writeFile(
  fileURLToPath(new URL('../public/monitoring-config.json', import.meta.url)),
  `${JSON.stringify({ apiBaseUrl: apiBaseUrl.replace(/\/+$/, '') }, null, 2)}\n`,
);
