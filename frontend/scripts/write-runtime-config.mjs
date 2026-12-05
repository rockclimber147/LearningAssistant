import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const outputDirectory = process.argv[2];
const configuredApiBaseUrl = process.env.LEARNING_ASSISTANT_API_BASE_URL?.trim();

if (!outputDirectory) {
  throw new Error('Provide the directory where runtime-config.json should be written.');
}
if (!configuredApiBaseUrl) {
  throw new Error('Set LEARNING_ASSISTANT_API_BASE_URL before generating runtime config.');
}

const apiBaseUrl = configuredApiBaseUrl.replace(/\/+$/, '');
if (!apiBaseUrl) {
  throw new Error('LEARNING_ASSISTANT_API_BASE_URL cannot be empty.');
}
if (apiBaseUrl.includes('?') || apiBaseUrl.includes('#')) {
  throw new Error('LEARNING_ASSISTANT_API_BASE_URL cannot include a query string or fragment.');
}
if (!apiBaseUrl.startsWith('/') || apiBaseUrl.startsWith('//')) {
  let parsedUrl;
  try {
    parsedUrl = new URL(apiBaseUrl);
  } catch {
    throw new Error(
      'LEARNING_ASSISTANT_API_BASE_URL must be an HTTP(S) URL or root-relative path.',
    );
  }

  if (
    !['http:', 'https:'].includes(parsedUrl.protocol) ||
    !parsedUrl.host ||
    parsedUrl.username ||
    parsedUrl.password
  ) {
    throw new Error(
      'LEARNING_ASSISTANT_API_BASE_URL must be an HTTP(S) URL or root-relative path.',
    );
  }
}

await mkdir(outputDirectory, { recursive: true });
const outputFile = resolve(outputDirectory, 'runtime-config.json');
await writeFile(outputFile, `${JSON.stringify({ apiBaseUrl }, null, 2)}\n`, 'utf8');
console.log(`Wrote frontend runtime config to ${outputFile}`);
