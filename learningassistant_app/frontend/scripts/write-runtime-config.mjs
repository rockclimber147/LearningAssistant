import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const outputDirectory = process.argv[2];
const configuredApiBaseUrl = process.env.LEARNING_ASSISTANT_API_BASE_URL?.trim();
const packageJson = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
);
const appVersion = packageJson.version;
const configuredCommit = process.env.LEARNING_ASSISTANT_COMMIT?.trim() || 'local';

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
if (typeof appVersion !== 'string' || !appVersion.trim()) {
  throw new Error('frontend/package.json must contain a non-empty version string.');
}
if (configuredCommit !== 'local' && !/^[a-f0-9]{7,40}$/i.test(configuredCommit)) {
  throw new Error('LEARNING_ASSISTANT_COMMIT must be a Git commit SHA.');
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
const commit = configuredCommit === 'local' ? 'local' : configuredCommit.slice(0, 7).toLowerCase();
await writeFile(
  outputFile,
  `${JSON.stringify({ apiBaseUrl, version: appVersion.trim(), commit }, null, 2)}\n`,
  'utf8',
);
console.log(`Wrote frontend runtime config to ${outputFile}`);
