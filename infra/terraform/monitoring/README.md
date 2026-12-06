# Monitoring site infrastructure

This Terraform root provisions the hosting resource for the Angular monitoring site:

- A dedicated `rg-learningassistant-monitoring` resource group.
- An Azure Static Web App on the Free tier.

The site is created in Central US because Static Web Apps is available only in selected regions; Canada Central is not currently listed for this resource. Static hosting and the monitoring API are intentionally separate. This stack does not create an Azure Functions app, configure authentication, or deploy the site files. The deployed page is currently a placeholder and contains no Azure data.

This root uses the existing private Azure Blob backend with its own `monitoring.terraform.tfstate` key. It does not share state with the application or bootstrap roots. The Static Web App deployment token is not exposed as a Terraform output; protect access to the remote state.

## Initialize and review

From the repository root in PowerShell, sign in to Azure CLI and select the intended subscription:

```powershell
az login
az account set --subscription "<your subscription name>"
$env:ARM_SUBSCRIPTION_ID = (az account show --query id --output tsv)
```

Initialize, format, validate, and review the plan:

```powershell
terraform -chdir="infra\terraform\monitoring" init
terraform -chdir="infra\terraform\monitoring" fmt -check
terraform -chdir="infra\terraform\monitoring" validate
terraform -chdir="infra\terraform\monitoring" plan
```

The first plan should create only the monitoring resource group, a random suffix, and the Free-tier Static Web App. Review the plan before applying:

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
