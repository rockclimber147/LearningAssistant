# Monitoring v2

The replacement backend is being built independently from `monitoring/azurefunctions` so the Python implementation remains available for comparison until the C# version is validated.

## Health endpoint

The first endpoint is an anonymous `GET /api/health` Azure Functions route. It returns HTTP 200 with `{"status":"ok"}`. The `/api` prefix is the Azure Functions default route prefix. The existing `/api/ping` response is retained as a deployment smoke check.

The project is a .NET 8 isolated-worker Function App in `azurefunctions`. Its infrastructure is managed independently from the retired Python backend and smoke-test stack, in `infra/terraform/monitoring_v2`, with its own Terraform state key. The smoke-test resources have been destroyed. The v2 stack now contains the resource group, Function App, Flex plan, required storage, and GitHub deployment identity. It does not configure Function App authentication, Application Insights, or Log Analytics.

The v2 resources have been applied to `rg-learningassistant-monitoring-v2`. The app infrastructure is ready, but the C# package still needs to be deployed to the new app. Terraform uses the existing state storage account but stores v2 state under `monitoring-v2.terraform.tfstate`. To manage the resources later, use the `infra/terraform/monitoring_v2` root.

Create a GitHub Actions environment named `monitoring-v2` and set these variables from Terraform outputs:

| GitHub variable | Terraform output |
| --- | --- |
| `MONITORING_V2_FUNCTION_APP_NAME` | `function_app_name` |
| `MONITORING_V2_DEPLOY_CLIENT_ID` | `deploy_client_id` |
| `MONITORING_V2_TENANT_ID` | `tenant_id` |
| `MONITORING_V2_SUBSCRIPTION_ID` | `subscription_id` |

Run **Deploy monitoring v2** from GitHub Actions. The workflow publishes the project and deploys the published output using OIDC.

After deployment, verify both routes:

- `https://<function-app-name>.azurewebsites.net/api/health` returns `{"status":"ok"}`.
- `https://<function-app-name>.azurewebsites.net/api/ping` returns `pong`.

To remove the v2 resources later, run `terraform destroy` from `infra/terraform/monitoring_v2` after reviewing the plan. This does not destroy the shared Terraform state storage account.
