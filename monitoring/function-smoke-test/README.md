# Azure Function smoke test

This isolated test deploys one anonymous C# .NET 8 isolated-worker HTTP function to Flex Consumption. It has a separate resource group, Terraform state key, and GitHub Actions environment. It creates no Application Insights or Log Analytics resources.

The function's HTTP trigger requires no application login. Azure authentication is still needed to provision resources with Terraform and to let GitHub Actions deploy the package. Unlike the retired Python deployment, this workflow builds and publishes the .NET package in GitHub Actions, then deploys the published output.

## Provision infrastructure

From `infra/terraform/function-smoke-test`:

1. Sign in to the correct Azure subscription with `az login` and select it with `az account set`.
2. Run `terraform init`, `terraform plan`, review the resources and costs, then apply only if you approve the plan.
3. Save the outputs; use them to configure the GitHub environment variables below.

This Terraform root uses the existing `rg-learningassistant-tfstate` backend but stores state under the separate key `function-smoke-test.terraform.tfstate`. Do not delete the backend when cleaning up this test.

## Configure and deploy

Create a GitHub Actions environment named `function-smoke-test` and add these variables from Terraform outputs:

| GitHub variable | Terraform output |
| --- | --- |
| `FUNCTION_SMOKE_APP_NAME` | `function_app_name` |
| `FUNCTION_SMOKE_DEPLOY_CLIENT_ID` | `deploy_client_id` |
| `FUNCTION_SMOKE_TENANT_ID` | `tenant_id` |
| `FUNCTION_SMOKE_SUBSCRIPTION_ID` | `subscription_id` |

The user-assigned identity and federated credential are scoped to this environment and the Function App's `Website Contributor` role. Run **Deploy function smoke test** from the repository's Actions tab. The workflow publishes the project with .NET 8, then uses GitHub OIDC and `Azure/functions-action@v1` to deploy the published package.

After deployment, call the `ping_url` Terraform output. A successful response is HTTP 200 with body `pong`. Also check the Function App's Functions list or deployment logs to verify that Azure indexed the `ping` function.

## Cleanup

After testing, run `terraform destroy` from the same Terraform directory. Review the destroy plan and verify the target resource group is `rg-learningassistant-function-smoke`. This does not destroy the separate Terraform state backend.
