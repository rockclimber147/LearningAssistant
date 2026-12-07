# Frontend

This project uses [Angular CLI](https://github.com/angular/angular-cli) version 22.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Deployment configuration

The frontend loads `runtime-config.json` before starting and uses its `apiBaseUrl` for backend requests. The checked-in `public/runtime-config.json` points to the local backend for development.

For deployment, set `LEARNING_ASSISTANT_API_BASE_URL` and run:

```powershell
$env:LEARNING_ASSISTANT_API_BASE_URL = "https://api.example.com/api"
npm run build:deployment
```

The deployment build writes the URL to `dist/frontend/browser/runtime-config.json`. In GitHub Actions, set `LEARNING_ASSISTANT_API_BASE_URL` as a workflow or environment variable. This value is delivered to browsers and must not contain secrets.

Set `LEARNING_ASSISTANT_CORS_ORIGINS` on the backend to a comma-separated list of exact frontend origins, such as `https://app.example.com`. Local Docker Compose defaults this to `http://localhost:4200`. Origins must include `http://` or `https://` and must not include a path.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Docker Compose

The backend now requires a password hash and session signing secret. Create the local, gitignored environment file once:

```powershell
if (-not (Test-Path .env)) {
  Copy-Item .env.example .env
}
docker compose run --build --rm --no-deps backend python scripts/generate_auth_env.py
```

Choose a password with at least 12 characters. Copy the two generated `LEARNING_ASSISTANT_*` lines into `.env`, replacing the empty values, then start the app:

```powershell
docker compose up --build
```

The generated password hash and signing secret are passed only to the backend container. The local `.env.example` sets `LEARNING_ASSISTANT_COOKIE_SECURE=false` because the development server uses HTTP; production must use HTTPS and set it to `true`. Compose defaults the setting to `true` if it is omitted. Do not reuse the development password or signing secret in production.

The frontend container uses its own `/app/node_modules` volume so Windows host dependencies are not mounted into Linux. If `package.json` or `package-lock.json` changes, renew that anonymous volume while rebuilding the frontend:

```bash
docker compose up --build --force-recreate --renew-anon-volumes frontend
```

This refreshes the frontend container's dependencies without removing the backend's volumes or the document files.

## Production-style container smoke test

The root `docker-compose.production.yml` builds the optimized Angular bundle and runs it with Nginx. Nginx serves the frontend and reverse-proxies `/api` to the backend; the backend port is not published to the host. This keeps browser requests same-origin for the session cookie.

For local HTTP testing, make sure the root `.env` has `LEARNING_ASSISTANT_COOKIE_SECURE=false`, then run this from the repository root:

```powershell
docker compose -p learningassistant-prodtest -f docker-compose.production.yml up --build
```

Open `http://localhost:8080`. Use the separate project name so its two named document volumes stay separate from the development `__files__` directory. Stop the containers with:

```powershell
docker compose -p learningassistant-prodtest -f docker-compose.production.yml down
```

The named volumes are retained by `down`; do not add `-v` unless you intend to delete this local smoke-test data. These volumes are not yet the Azure persistent-disk setup. A real deployment must mount and verify its dedicated data disk before starting the backend. In production, serve the frontend over HTTPS and keep `LEARNING_ASSISTANT_COOKIE_SECURE=true`.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
