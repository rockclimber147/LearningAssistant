# Azure Function smoke test (decommissioned)

This project was the initial anonymous C# .NET 8 isolated-worker deployment test. Its Azure resources in `rg-learningassistant-function-smoke` have been destroyed. The source remains as a record of the working baseline; the replacement is in `monitoring_v2`.

Its Terraform root and remote state key are retained for history, but the root now has no managed Azure resources. **Do not run `terraform apply` from this root:** its configuration would recreate the smoke-test resources. The v2 deployment uses a separate resource group, Terraform root/state key, and GitHub Actions environment. See [monitoring v2](../../monitoring_v2/README.md).

## Result and comparison with the previous deployment

The C# smoke test was deployed successfully and its endpoint returned `PONG` (the function response body was `pong`). This confirmed that the subscription could run an HTTP-triggered function on Flex Consumption and that this C# package was indexed and served.

The hosting setup was similar to the previous monitoring app: Flex Consumption, Linux, Blob-based function storage, and an HTTP trigger. The important differences were:

- The smoke test uses C# on the .NET 8 isolated worker; the previous app used Python 3.11 and the Python v2 programming model.
- The smoke-test workflow explicitly runs `dotnet publish` and deploys the published output. The previous workflow passed the Python source directory to `Azure/functions-action@v1` with `remote-build: true`.
- The smoke test has one anonymous `ping` route and no Entra authentication, Azure Resource Manager calls, or Application Insights configuration. The previous app had `health` and `resources` routes, Entra authentication, Azure SDK dependencies, and Application Insights configuration.

The successful response rules out a general inability of this subscription or Flex Consumption setup to serve Functions. It does **not** identify which difference caused the old app's `0 functions found (Custom)` indexing result. The language/worker, package build and layout, app configuration, and application complexity all changed, so the result is evidence for a working baseline, not a controlled diagnosis. To isolate the Python-specific failure, compare the old app's exact deployment artifact and runtime settings or add back one variable at a time while checking function indexing.
