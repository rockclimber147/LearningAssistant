# Monitoring v2

The replacement backend is being built independently from `monitoring/azurefunctions` so the Python implementation remains available for comparison until the C# version is validated.

## Health endpoint

The anonymous `GET /api/health` Azure Functions route returns HTTP 200 with `{"status":"ok"}`. The `/api` prefix is the Azure Functions default route prefix. The anonymous `/api/ping` route remains as a deployment smoke check.

The .NET 8 isolated-worker Function App and Free-tier Static Web App are managed in `infra/terraform/monitoring_v2`, in `rg-learningassistant-monitoring-v2`. Terraform state uses the existing state storage account and the separate key `monitoring-v2.terraform.tfstate`. The frontend checks only the health endpoint; no Entra authentication, resource inventory, Application Insights, or Log Analytics is configured yet.

## Deploy the frontend

The Terraform root creates the Static Web App and allows browser requests from its exact origin plus `http://localhost:4200`. From `infra/terraform/monitoring_v2`, run `terraform plan` and review it before applying infrastructure changes.

Create or update the GitHub Actions environment named `monitoring-v2` with:

| GitHub setting | Value |
| --- | --- |
| Variable `MONITORING_V2_API_BASE_URL` | Terraform output `api_base_url` |
| Secret `MONITORING_V2_STATIC_WEB_APPS_API_TOKEN` | Terraform output `static_site_deploy_token` |

The deployment token is sensitive. Retrieve it locally with `terraform -chdir=infra/terraform/monitoring_v2 output -raw static_site_deploy_token` and add it directly as the GitHub environment secret; do not commit or share it.

The GitHub workflow **Deploy monitoring v2 static site** builds and tests the Angular site, writes runtime API configuration, and deploys it to the Static Web App. The frontend displays health status and can retry the check.

## Deploy the API

The **Deploy monitoring v2** workflow publishes the C# project and deploys it with OIDC. Its `monitoring-v2` GitHub environment also requires:

| GitHub variable | Terraform output |
| --- | --- |
| `MONITORING_V2_FUNCTION_APP_NAME` | `function_app_name` |
| `MONITORING_V2_DEPLOY_CLIENT_ID` | `deploy_client_id` |
| `MONITORING_V2_TENANT_ID` | `tenant_id` |
| `MONITORING_V2_SUBSCRIPTION_ID` | `subscription_id` |

Verify the API at `https://<function-app-name>.azurewebsites.net/api/health`, then open the Static Web App URL from Terraform output and confirm its health indicator turns green.

To remove the v2 resources later, run `terraform destroy` from `infra/terraform/monitoring_v2` after reviewing the plan. This does not destroy the shared Terraform state storage account.
