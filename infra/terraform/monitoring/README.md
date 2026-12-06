# Monitoring site infrastructure

This Terraform root provisions the Angular monitoring site and its separately deployed API:

- A dedicated `rg-learningassistant-monitoring` resource group.
- An Azure Static Web App on the Free tier.
- An Azure Functions Flex Consumption app and a locally redundant storage account.
- Workspace-based Application Insights and a Log Analytics workspace for Function diagnostics. The workspace has a 0.1 GB/day ingestion cap and 30-day retention; a diagnostic setting routes the Function App's `FunctionAppLogs` category to it.
- Single-tenant Microsoft Entra registrations for the SPA and API, plus a user-assigned identity for GitHub OIDC deployment.
- Microsoft Entra authentication on the Functions API, restricted to the SPA and the user running Terraform.
- A system-assigned Function App identity with the Azure `Reader` role at the selected subscription scope.

The Static Web App is in Central US because Canada Central is not currently listed as a supported Static Web Apps region. The API is a separate Function App on the Flex Consumption plan, configured to scale to zero when idle and to a maximum of one instance for this single-user dashboard. The Functions API currently exposes read-only health and resource inventory endpoints; it does not perform resource changes.

The Linux Consumption (`Y1`) plan could not be created on the Azure Free Trial subscription because its Y1 quota is zero and Free Trial subscriptions can't request quota increases. This stack uses Flex Consumption (`FC1`) instead; Central US is listed as a supported Flex region. Flex Consumption is usage-based, not guaranteed to be free: executions and storage can consume trial credits, and charges may apply if credits or free allowances are exhausted. The subscription can still reject Flex creation if its available quota doesn't permit it.

Application Insights is provisioned temporarily to diagnose Function startup and indexing. The Terraform configuration also defines a Function App diagnostic setting, but it does not exist in Azure until that change is applied. The workspace ingestion cap is 0.1 GB/day, and retention is 30 days, but usage can still consume Free Trial credits or incur charges. Check Azure Cost Management while diagnostics are enabled. After resolving the issue, remove the diagnostic setting, Application Insights resources, and connection-string app setting from Terraform, review the destroy plan, and apply it to stop telemetry ingestion.

## Verify the Function App in the Azure portal

Start with the portal before querying logs:

1. Open `learningassistant-mon-*` in the Azure portal and check **Overview**. The app should be running.
2. Select **Functions** in the Function App menu. The Python app defines HTTP routes for `health` and `resources` (the latter's Python function name is `list_resources`). If the Functions list is empty, the host hasn't indexed the functions; that matches the site's 404 and points to startup/indexing rather than an Angular or environment-variable issue.
3. Open **Diagnose and solve problems** and review the Function App availability, runtime, and configuration diagnostics. Azure's [Functions diagnostics guide](https://learn.microsoft.com/en-us/azure/azure-functions/functions-diagnostics) describes this portal experience.
4. Under **Monitoring > Diagnostic settings**, verify that `diag-monitoring-function-logs` exists, has **FunctionAppLogs** enabled, and sends logs to the `law-learningassistant-monitoring-*` workspace. This verifies routing configuration, not that the host emitted logs.
5. In that Log Analytics workspace, open **Tables** and look for `FunctionAppLogs`. Azure doesn't collect resource logs until a diagnostic setting routes them, and the table may not appear until matching records arrive. If it exists, select it to inspect records in the portal.

The `FunctionAppLogs` table is for Azure Functions host and app logs. Application Insights tables such as `AppTraces`, `AppExceptions`, and `AppRequests` are a separate telemetry source; don't use their absence alone to diagnose the Function App. Microsoft documents the distinction in [Monitor Azure Functions](https://learn.microsoft.com/en-us/azure/azure-functions/monitor-functions) and the [Functions monitoring data reference](https://learn.microsoft.com/en-us/azure/azure-functions/monitor-functions-reference).

The GitHub deployment log's “Successfully deployed web package” message verifies package upload, not function indexing. In the latest deployment evidence, the Functions deployment process reported `listFunctions response: []`; the portal's **Functions** list is the direct UI check for whether that has changed.

The stack uses the existing private Azure Blob backend with its own `monitoring.terraform.tfstate` key. It does not share state with the application or bootstrap roots. Terraform state contains Function storage credentials, the Application Insights connection string, and other sensitive provider state; restrict access to the state backend.

## Tear down the Azure monitoring deployment

This Terraform root manages the monitoring resource group, Static Web App, Functions app and storage, Application Insights and Log Analytics, Entra app registrations and service principals, identities, and role assignments. Destroying it deletes the hosted site and Azure resources, but leaves the source code in `monitoring\site\` and this Terraform state backend intact.

The backend is separate from the monitoring resources: it uses resource group `rg-learningassistant-tfstate`, storage account `latfstatetgotyw8e`, and state key `monitoring.terraform.tfstate`. Do not delete the backend resource group or storage account as part of this teardown; the state is needed to track this deployment and is outside this Terraform root's destroy plan.

From the repository root in PowerShell, check that Azure CLI is signed in to the intended tenant and subscription. Run each command separately:

```powershell
az account show --output table
$env:ARM_SUBSCRIPTION_ID = (az account show --query id --output tsv)
$env:TF_VAR_entra_tenant_id = (az account show --query tenantId --output tsv)
terraform -chdir="infra\terraform\monitoring" init
terraform -chdir="infra\terraform\monitoring" plan -destroy
```

Review the destroy plan. It should include the monitoring Static Web App, Function App, storage, diagnostics, workspace, Entra registrations, and role assignments; it must not include the Terraform backend. If the plan is expected, run:

```powershell
terraform -chdir="infra\terraform\monitoring" destroy
```

Terraform will ask for confirmation; type `yes` only after reviewing the plan. Do not use `-auto-approve`. A destroy plan reviewed on 2026-12-06 listed 21 resources to destroy, but always use the current plan rather than relying on that count. If resources were created manually outside this Terraform state, inspect the Azure resource group after the destroy as well.

In this teardown, the first destroy removed the 21 managed resources but left the Azure-created `Application Insights Smart Detection` action group in the resource group. It is not in Terraform state and therefore doesn't appear as a managed resource in the destroy plan. If this exact resource blocks resource-group deletion, remove only that orphan, review a fresh destroy plan, and then rerun Terraform destroy:

```powershell
az monitor action-group delete --resource-group rg-learningassistant-monitoring --name "Application Insights Smart Detection"
terraform -chdir="infra\terraform\monitoring" plan -destroy
# Review the plan; it should now show only the remaining resource group.
terraform -chdir="infra\terraform\monitoring" destroy
```

Do not disable `prevent_deletion_if_contains_resources` just to bypass this check; inspect any remaining resources and remove only those confirmed to belong to this monitoring deployment.

Terraform does not remove GitHub environment variables or secrets. After destroying Azure, remove the monitoring environment's `MONITORING_*` variables and `AZURE_STATIC_WEB_APPS_API_TOKEN` secret, or disable the deployment workflows until the infrastructure is recreated. These GitHub settings do not incur Azure charges, but leaving them can cause future deployments to fail.

## Troubleshooting retrospective: Flex Functions indexing

On 2026-12-06, the signed-in Angular monitoring site could not load resources because its Functions API returned HTTP 404. The authenticated request reached the API; unauthenticated requests returned 401 and the CORS preflight succeeded, so the evidence did not point to frontend routing, CORS, or sign-in.

The Function App was running on Flex Consumption with Python 3.11. The GitHub deployment reported that Oryx completed and the web package uploaded successfully, but the deployment log's Function Discovery Manager reported `listFunctions response: []`. The deployed package was inspected and had the expected root files (`host.json`, `function_app.py`, `requirements.txt`, the `services` package, and `.python_packages`). Setting `FUNCTIONS_WORKER_RUNTIME` was attempted and Azure rejected it for Flex Consumption; it was removed and must not be re-added.

Application Insights was linked to the expected Log Analytics workspace. `AppTraces` was not available in the portal's Logs experience, and KQL table/schema guidance was confusing. A Function App diagnostic setting was then added and verified through Azure's resource API with `FunctionAppLogs` enabled and the correct workspace destination. The portal table picker did not show the table; a query at that time returned no rows. The Function App Log Stream was more useful: it showed `hostState: Running`, successful CORS checks, and repeated `0 functions found (Custom)` / `0 functions loaded` messages during trigger synchronization.

This narrows the failure to function metadata discovery, but does not identify its root cause. No Python import exception was present in the shared log excerpt. The local project was not tested with Azure Functions Core Tools because Core Tools and the `azure-functions` package were not installed in the local environment. A future investigation should start with `func start --verbose` locally, then compare its indexing result with the deployed Flex app before repeating deployments. The monitoring frontend source remains available under `monitoring\site\` for reuse.

## Initialize and review

From the repository root in PowerShell, sign in to the personal Microsoft Entra tenant that contains your Azure subscription (not the Wärtsilä tenant), select the subscription, and pass the tenant to Terraform:

```powershell
az login --tenant "<your personal tenant ID>"
az account set --subscription "<your subscription ID>"
$env:TF_VAR_entra_tenant_id = (az account show --query tenantId --output tsv)
$env:ARM_SUBSCRIPTION_ID = (az account show --query id --output tsv)
```

The Azure CLI user running Terraform becomes the only allowed dashboard user. Creating the Entra app registrations requires permission to register applications in the tenant; applying the subscription-level Reader role also requires permission to create role assignments.

Initialize, format, validate, and review the plan:

```powershell
terraform -chdir="infra\terraform\monitoring" init
terraform -chdir="infra\terraform\monitoring" fmt -check
terraform -chdir="infra\terraform\monitoring" validate
terraform -chdir="infra\terraform\monitoring" plan
```

Review the plan carefully. It creates the Function App, its storage and Flex Consumption plan, Entra app registrations, a GitHub OIDC deployment identity, and a subscription-scoped Reader assignment. The existing Static Web App's repository metadata is left under the deployment workflow's control.

```powershell
terraform -chdir="infra\terraform\monitoring" apply
```

After applying, retrieve the site URL:

```powershell
terraform -chdir="infra\terraform\monitoring" output -raw site_url
```

Terraform provisions the hosting resource but does not publish the Angular build. Until the site files are deployed, Azure displays its default placeholder page.

## Deploy the Angular site

The `.github/workflows/deploy-monitoring-site.yml` workflow runs on pushes to `main` that change `monitoring\site\`, or can be started manually. It tests and builds the Angular app, then uploads `monitoring\site\dist\monitoring-site\browser` to Azure Static Web Apps.

Before the first deployment, add the deployment token as a secret in the GitHub `monitoring` environment:

1. Retrieve the token in PowerShell. The token is sensitive; do not paste it into chat or commit it.

   ```powershell
   $siteName = terraform -chdir="infra\terraform\monitoring" output -raw static_web_app_name
   az staticwebapp secrets list --name $siteName --resource-group rg-learningassistant-monitoring --query "properties.apiKey" --output tsv
   ```

2. In the repository's **Settings → Environments**, create or open the `monitoring` environment. Add the token as an environment secret named `AZURE_STATIC_WEB_APPS_API_TOKEN`.
3. Run **Deploy monitoring site** from the **Actions** tab, or push a change under `monitoring\site\` to `main`.

## Entra sign-in and Functions API

The Angular app uses Microsoft Authentication Library (MSAL) to sign in and request the API's delegated `user_impersonation` scope. The Function App's built-in Authentication (Easy Auth) validates the access token before the function runs, returns `401` to unauthenticated callers, and limits access to the SPA registration and the Terraform user's Entra object ID. The SPA does not contain a Function key or client secret.

The Function App's system-assigned managed identity has `Reader` at the selected subscription scope. The API uses that identity to list resources; no write operations are exposed. CORS is limited to the deployed Static Web App origin and `http://localhost:4200`.

The Static Web App serves static files publicly. The Angular app shows its dashboard only after sign-in, and the Functions API independently enforces authentication and authorization. No Azure resource data or credentials are stored in the static site.

After you review and apply the Terraform plan, set these **variables** in the GitHub `monitoring` environment. Values are public application identifiers/URLs, not secrets:

| GitHub environment variable | Terraform output |
| --- | --- |
| `MONITORING_TENANT_ID` | `entra_tenant_id` |
| `MONITORING_SUBSCRIPTION_ID` | Current Azure subscription ID from `az account show --query id --output tsv` |
| `MONITORING_SPA_CLIENT_ID` | `entra_spa_client_id` |
| `MONITORING_API_SCOPE` | `entra_api_scope` |
| `MONITORING_API_BASE_URL` | `functions_api_url` |
| `MONITORING_FUNCTION_APP_NAME` | `functions_app_name` |
| `MONITORING_FUNCTION_DEPLOY_CLIENT_ID` | `functions_deploy_client_id` |

Two independent workflows deploy the site and Functions API:

- **Deploy monitoring site** runs on changes under `monitoring\site\`. It generates `auth-config.json` from the environment variables, runs Angular tests, builds the SPA, and uploads the static output.
- **Deploy monitoring Functions** runs on changes under `monitoring\azurefunctions\`. It tests and deploys the Python functions using GitHub OIDC. The Entra federated credential is bound to this repository's immutable GitHub owner/repository IDs and the `monitoring` environment; no publishing profile or deployment password is used.

The first sign-in may ask you to consent to the read-only API scope. The Functions identity can read subscription resource metadata, but it does not receive access to resource secrets or permission to change resources.
