# Monitoring v2

The .NET 8 isolated-worker API and Angular monitoring site are maintained together under `monitoring_v2`: the API is in `azurefunctions/` and the site is in `site/`. The retired Python Functions implementation has been removed.

## Health, authentication, and resource inventory

`GET /api/health` returns `{"status":"ok"}`, `GET /api/ping` is a smoke check, and authenticated `GET /api/resources` returns resource IDs, names, types, locations, resource groups, tags, SKU, kind, and provisioning state. `GET /api/resource-graph` returns those safe resource summaries as graph nodes plus edges only when an ARM property, `ManagedBy` value, or user-assigned identity explicitly references another resource in the inventory. Raw resource properties and configuration are not returned.

The inventory groups resources by resource group. Selecting a resource calls `GET /api/resource-health?resourceId=...` and `GET /api/resource-cost?resourceId=...` to load Azure Resource Health and current-month actual cost on demand. Both endpoints accept only resource IDs within the configured subscription. Resource Health only reports on supported resources, so unsupported types such as Azure Container Apps show “Not reported.” Azure Cost Management can throttle queries; the API reports HTTP 429 so the dashboard can distinguish throttling from a gateway failure. Cost data requires the monitoring identity's subscription-level **Cost Management Reader** role; the Terraform plan adds that read-only role alongside **Reader**.

Resource purpose is intentionally metadata-driven rather than mapped from resource type names. The Terraform roots for the deployed application, Terraform state storage, and Monitoring v2 assign a resource-specific `description` tag to each taggable top-level resource; resource-group tags provide shared context. The detail view displays all tags and highlights `description` or `purpose` when present. Some child resources, such as file shares, role assignments, and federated credentials, do not support Azure tags through their current Terraform resource types. Tags are ordinary Azure metadata, not a place for secrets. After reviewing and applying the Terraform plans and deploying the Functions API update, refresh the inventory; tag-only changes do not require a separate static-site deployment.

Function triggers use anonymous authorization because Function App Easy Auth is the outer security boundary; unauthenticated requests to the app return HTTP 401.

The .NET 8 isolated-worker Function App, Entra app registrations, and Free-tier Static Web App are managed in `infra/terraform/monitoring_v2`, in `rg-learningassistant-monitoring-v2`. Terraform state uses the existing state storage account and the separate key `monitoring-v2.terraform.tfstate`. The frontend uses MSAL to sign in and request a delegated API token. Easy Auth restricts access to the configured tenant, SPA, and the Entra user who runs Terraform. A dedicated user-assigned identity, separate from the GitHub deployer identity, receives the subscription-level Reader and Cost Management Reader roles for ARM inventory, Resource Health, and cost queries. It grants no write access.

Set `TF_VAR_entra_tenant_id` to the personal Entra tenant ID before running Terraform. For PowerShell:

```powershell
$env:TF_VAR_entra_tenant_id = az account show --query tenantId --output tsv
```

Run Terraform from the intended Entra user account. Its object ID is used to restrict API access to that account. The first sign-in may ask you to consent to the monitoring API permission.

The inventory Function uses `DefaultAzureCredential`. Azure hosting selects the dedicated user-assigned identity attached by Terraform; for local execution, set `AZURE_SUBSCRIPTION_ID` and sign in with Azure CLI.

Terraform registers the subscription-level `Microsoft.ResourceHealth` provider required by the Resource Health API. The registration is protected from accidental destruction because unregistering it could affect other subscription workloads.

## Deploy the frontend

The Terraform root creates the Static Web App and allows browser requests from its exact origin plus `http://localhost:4200`. From `infra/terraform/monitoring_v2`, run `terraform plan` and review it before applying infrastructure changes.

Create or update the GitHub Actions environment named `monitoring-v2` with:

| GitHub setting | Value |
| --- | --- |
| Variable `MONITORING_V2_API_BASE_URL` | Terraform output `api_base_url` |
| Variable `MONITORING_V2_TENANT_ID` | Terraform output `tenant_id` |
| Variable `MONITORING_V2_SPA_CLIENT_ID` | Terraform output `spa_client_id` |
| Variable `MONITORING_V2_API_SCOPE` | Terraform output `api_scope` |
| Secret `MONITORING_V2_STATIC_WEB_APPS_API_TOKEN` | Terraform output `static_site_deploy_token` |

The deployment token is sensitive. Retrieve it locally with `terraform -chdir=infra/terraform/monitoring_v2 output -raw static_site_deploy_token` and add it directly as the GitHub environment secret; do not commit or share it.

The GitHub workflow **Deploy monitoring v2 static site** builds and tests the Angular site, writes public runtime authentication configuration, and deploys it to the Static Web App. The frontend displays an **Application flows** diagram (a curated view of the Learning Assistant frontend/backend and docs/trash shares, plus the monitoring site, Function API, Resource Health, Cost Management, and Azure Resource Manager), an Azure resource-reference graph, and an inventory grouped by resource group with selectable resource details. Application flows are documented from the app code and Terraform configuration; the Azure resource graph only shows direct ARM references. All views require sign-in and can be refreshed.

## Deploy the API

The **Deploy monitoring v2** workflow publishes the C# project and deploys it with OIDC. Its `monitoring-v2` GitHub environment also requires:

| GitHub variable | Terraform output |
| --- | --- |
| `MONITORING_V2_FUNCTION_APP_NAME` | `function_app_name` |
| `MONITORING_V2_DEPLOY_CLIENT_ID` | `deploy_client_id` |
| `MONITORING_V2_TENANT_ID` | `tenant_id` |
| `MONITORING_V2_SUBSCRIPTION_ID` | `subscription_id` |

Terraform attaches the dedicated inventory identity to the Function App and selects it through `AZURE_CLIENT_ID`. Verify that an unauthenticated request to `/api/resources` receives HTTP 401. Then open the Static Web App, sign in, and confirm the resource inventory loads.

To remove the v2 resources later, review the `terraform destroy` plan from `infra/terraform/monitoring_v2`. The subscription-wide Resource Health provider registration is protected from destruction, so a full destroy requires deliberately removing that registration resource and its safeguard first; unregistering it could affect other subscription workloads. The shared Terraform state storage account is not destroyed by this root.
