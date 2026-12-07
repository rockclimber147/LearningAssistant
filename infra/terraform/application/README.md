# Application infrastructure foundation

This Terraform root is separate from `bootstrap` and stores its state at the `application.terraform.tfstate` key in the private Azure Blob container. It prepares the shared foundation for the Learning Assistant's Container Apps deployment:

- A production application resource group in Canada Central.
- A Consumption Container Apps environment.
- A private Basic Azure Container Registry (ACR) for frontend and backend images, with registry admin credentials disabled.
- An externally reachable frontend Container App and an internal-only backend Container App.
- A user-assigned runtime identity with permission to pull from ACR and read secrets from Key Vault.
- A separate GitHub Actions deployment identity federated to this repository's `production` Environment, with image-push and Container Apps update permissions only.
- A Key Vault using Azure RBAC, soft delete, and purge protection. The signed-in operator can set secrets; Terraform does not manage secret values.
- A Log Analytics workspace with 30-day retention and a 0.1 GB/day ingestion quota.
- A dedicated Standard LRS storage account with separate 5 GB Azure Files shares for Markdown documents and trash.
- Read-write storage definitions attached to the Container Apps environment and mounted into the backend.

## Configuration files

The `.tf` files in this directory are one Terraform root module and continue to use the existing `application.terraform.tfstate` backend key. They are organized by concern: provider and version settings, resource naming, the resource group, registry, identities, Key Vault, role assignments, observability, storage, and Container Apps. This is a file-organization change only; it does not introduce child modules or move resources to a different state.

The Azure Files mount uses a storage account key because this is the currently supported AzureRM Terraform configuration. This is a separate account from the Terraform state account. The storage account has a public network endpoint so the default Container Apps environment can reach its SMB file shares; access still requires the account key, and anonymous blob access is disabled. Restricting the endpoint to a private network would require additional VNet and private-endpoint configuration.

The key is not written to Git, but Terraform state contains sensitive values and must stay in the private remote backend. Do not grant broad access to the state container.

The backend reads `learning-assistant-password-hash` and `learning-assistant-session-secret` from Key Vault through the runtime identity. Secret values are created outside Terraform and are not stored in Terraform state. Do not add password hashes, session secrets, or other secret values to Terraform variables or `.tfvars` files.

The frontend and backend image tags are controlled separately by `frontend_image_tag` and `backend_image_tag`. The frontend routes `/api` requests to the backend by its internal Container Apps name. The backend has no public ingress and only accepts traffic from within the Container Apps environment. Both apps scale to zero when idle and are capped at one replica; the first request after scaling to zero may take longer while a replica starts.

The current frontend routing fix uses the `proxy-host-fix` frontend tag; the backend remains on `bootstrap`.

Terraform ignores only each Container App's image field. GitHub Actions can therefore deploy commit-SHA-tagged images without a later Terraform apply reverting those image updates; Terraform continues to manage the rest of each app's configuration.

The Log Analytics daily quota limits ingestion into this workspace, not all Azure charges. Container Apps consumption, Azure Files storage and transactions, the ACR Basic SKU, and network egress can still incur charges. ACR has a recurring cost even when no images are being pulled. Check the Azure pricing calculator and Cost Management before applying.

## Initialize and review

Run from the repository root in PowerShell after signing in to Azure CLI and selecting the intended subscription:

```powershell
az account show --output table
$env:ARM_SUBSCRIPTION_ID = (az account show --query id --output tsv)
az provider register --namespace Microsoft.App
az provider register --namespace Microsoft.OperationalInsights
```

Provider registration is a subscription-level prerequisite, not an application resource. Check that the Container Apps provider registration has completed before applying:

```powershell
az provider show --namespace Microsoft.App --query registrationState --output tsv
```

Wait until it prints `Registered`, then continue:

```powershell
terraform -chdir="infra\terraform\application" init
terraform -chdir="infra\terraform\application" fmt -check
terraform -chdir="infra\terraform\application" validate
terraform -chdir="infra\terraform\application" plan
```

The backend uses the existing private state storage account and a distinct state key. The first `init` creates this stack's remote state; it does not migrate or overwrite the bootstrap state.

The Container Apps use the `learningassistant-frontend` and `learningassistant-backend` repositories in ACR. Ensure the image tag exists in both repositories and that both Key Vault secrets are present before applying. Review the plan before applying. Do not apply it until you are comfortable with the listed resources and estimated costs. The storage account, file shares, and Key Vault have `prevent_destroy` safeguards to reduce the risk of accidental data loss.

After applying, Terraform outputs `frontend_url` for testing. The backend's ingress is internal-only; `backend_internal_fqdn` is available for diagnostics from within the Container Apps environment.

## GitHub Actions deployment

`.github/workflows/ci.yml` validates pull requests and pushes to `main`. `.github/workflows/deploy-production.yml` runs only after a successful CI workflow for a push to `main`; it builds and pushes both images tagged with the tested commit SHA, then updates the backend followed by the frontend. Pull request and manual CI runs do not deploy.

Hovering over the LearningAssistant brand in the frontend shows `v<semantic-version>+<short-commit-SHA>`. The semantic version comes from `learningassistant_app/frontend/package.json`; bump it with `npm version patch --no-git-tag-version` or `npm version minor --no-git-tag-version` from the `learningassistant_app/frontend` directory. The deployment workflow supplies the tested commit SHA automatically.

The deployment uses GitHub OIDC through a dedicated user-assigned identity. Its federated credential uses this repository's immutable GitHub subject: `repo:rockclimber147@98131303/LearningAssistant@1485161563:environment:production`. It does not use a client secret, read Key Vault secrets, or access Terraform state. Deployments update Container App images only; the backend continues mounting the existing Azure Files shares, so deploying a new image does not replace the document or trash shares. Azure Files persistence is not a backup.

### Configure the first deployment

1. Review the Terraform changes with `terraform -chdir="infra\terraform\application" plan`. After reviewing the plan, apply them before merging the workflow so the identity, federated credential, and Azure role assignments exist.
2. In GitHub, create an Environment named `production` under **Settings > Environments**. Optionally require reviewer approval there before production deployments.
3. Add these Environment secrets using the Terraform outputs:

   | Secret | Terraform output |
   | --- | --- |
   | `AZURE_CLIENT_ID` | `github_deployment_identity_client_id` |
   | `AZURE_TENANT_ID` | `azure_tenant_id` |
   | `AZURE_SUBSCRIPTION_ID` | `azure_subscription_id` |

   Get each value from the repository root with `terraform -chdir="infra\terraform\application" output -raw <output_name>`.
4. Add these Environment variables:

   | Variable | Value |
   | --- | --- |
   | `AZURE_RESOURCE_GROUP` | `rg-learningassistant-app` |
   | `AZURE_CONTAINER_REGISTRY` | The `container_registry_name` Terraform output |
   | `AZURE_BACKEND_CONTAINER_APP` | `learningassistant-backend` |
   | `AZURE_FRONTEND_CONTAINER_APP` | `learningassistant-frontend` |

Once these prerequisites are configured, merging a commit to `main` starts CI; the deployment workflow runs only if CI succeeds. Allow a few minutes for Azure role assignments to propagate after Terraform applies.
