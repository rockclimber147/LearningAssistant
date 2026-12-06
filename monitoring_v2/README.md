# Monitoring v2

The replacement backend is being built independently from `monitoring/azurefunctions` so the Python implementation remains available for comparison until the C# version is validated.

## Health endpoint

The first endpoint is an anonymous `GET /api/health` Azure Functions route. It returns HTTP 200 with `{"status":"ok"}`. The `/api` prefix is the Azure Functions default route prefix. The existing `/api/ping` response is retained as a deployment smoke check.

The project is a .NET 8 isolated-worker Function App in `azurefunctions`. It is currently deployed to the existing `function-smoke-test` Function App using the `function-smoke-test` GitHub Actions environment. This intentionally reuses existing infrastructure; it does not provision monitoring resources or configure authentication, Application Insights, or Log Analytics.

Run **Deploy monitoring v2 health endpoint** from GitHub Actions. The workflow publishes the project and deploys the published output using OIDC. It uses the existing environment variables `FUNCTION_SMOKE_APP_NAME`, `FUNCTION_SMOKE_DEPLOY_CLIENT_ID`, `FUNCTION_SMOKE_TENANT_ID`, and `FUNCTION_SMOKE_SUBSCRIPTION_ID`.

After deployment, verify both routes:

- `https://<function-app-name>.azurewebsites.net/api/health` returns `{"status":"ok"}`.
- `https://<function-app-name>.azurewebsites.net/api/ping` returns `pong`.
