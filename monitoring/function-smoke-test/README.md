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

The user-assigned identity and federated credential are scoped to this environment and the Function App's `Website Contributor` role. The baseline project in this folder produced the initial successful `ping` test. The GitHub environment and Function App are now reused by the monitoring v2 project; see [monitoring v2](../../monitoring_v2/README.md) for its deployment workflow.

After deployment, call the `ping_url` Terraform output. A successful response is HTTP 200 with body `pong`. Also check the Function App's Functions list or deployment logs to verify that Azure indexed the `ping` function.

## Result and comparison with the previous deployment

The C# smoke test was deployed successfully and its endpoint returned `PONG` (the function response body is `pong`). This confirms that the subscription can run an HTTP-triggered function on Flex Consumption and that this C# package was indexed and served.

The hosting setup was similar to the previous monitoring app: Flex Consumption, Linux, Blob-based function storage, and an HTTP trigger. The important differences were:

- The smoke test uses C# on the .NET 8 isolated worker; the previous app used Python 3.11 and the Python v2 programming model.
- The smoke-test workflow explicitly runs `dotnet publish` and deploys the published output. The previous workflow passed the Python source directory to `Azure/functions-action@v1` with `remote-build: true`.
- The smoke test has one anonymous `ping` route and no Entra authentication, Azure Resource Manager calls, or Application Insights configuration. The previous app had `health` and `resources` routes, Entra authentication, Azure SDK dependencies, and Application Insights configuration.

The successful response rules out a general inability of this subscription or Flex Consumption setup to serve Functions. It does **not** identify which difference caused the old app's `0 functions found (Custom)` indexing result. The language/worker, package build and layout, app configuration, and application complexity all changed, so the result is evidence for a working baseline, not a controlled diagnosis. To isolate the Python-specific failure, compare the old app's exact deployment artifact and runtime settings or add back one variable at a time while checking function indexing.

## Cleanup

After testing, run `terraform destroy` from the same Terraform directory. Review the destroy plan and verify the target resource group is `rg-learningassistant-function-smoke`. This does not destroy the separate Terraform state backend.
