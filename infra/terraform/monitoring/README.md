# Monitoring site infrastructure

This Terraform root provisions the Angular monitoring site and its separately deployed API:

- A dedicated `rg-learningassistant-monitoring` resource group.
- An Azure Static Web App on the Free tier.
- An Azure Functions Flex Consumption app and a locally redundant storage account.
- Single-tenant Microsoft Entra registrations for the SPA and API, plus a user-assigned identity for GitHub OIDC deployment.
- Microsoft Entra authentication on the Functions API, restricted to the SPA and the user running Terraform.
- A system-assigned Function App identity with the Azure `Reader` role at the selected subscription scope.

The Static Web App is in Central US because Canada Central is not currently listed as a supported Static Web Apps region. The API is a separate Function App on the Flex Consumption plan, configured to scale to zero when idle and to a maximum of one instance for this single-user dashboard. The Functions API currently exposes read-only health and resource inventory endpoints; it does not perform resource changes.

The Linux Consumption (`Y1`) plan could not be created on the Azure Free Trial subscription because its Y1 quota is zero and Free Trial subscriptions can't request quota increases. This stack uses Flex Consumption (`FC1`) instead; Central US is listed as a supported Flex region. Flex Consumption is usage-based, not guaranteed to be free: executions and storage can consume trial credits, and charges may apply if credits or free allowances are exhausted. The subscription can still reject Flex creation if its available quota doesn't permit it.

The stack uses the existing private Azure Blob backend with its own `monitoring.terraform.tfstate` key. It does not share state with the application or bootstrap roots. Terraform state contains Function storage credentials and other sensitive provider state; restrict access to the state backend.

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
