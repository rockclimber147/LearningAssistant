# Terraform state bootstrap

This configuration creates only the Azure resources Terraform needs to store its state:

- A dedicated resource group in Canada Central by default.
- A Standard locally redundant StorageV2 account with anonymous blob access, shared-key authentication, and local-user access disabled; OAuth is preferred.
- A `Storage Blob Data Contributor` role assignment for the Azure CLI user running Terraform.

## Configuration files

The `.tf` files in this directory are one Terraform root module and continue to use the existing `bootstrap.terraform.tfstate` backend key. Provider/version settings, naming, the resource group, storage account, and role assignment are kept in separate files for readability; the resource addresses and state are unchanged.

The storage account name is globally unique and is generated during the first apply. The account has `prevent_destroy` enabled to guard against accidental deletion. This bootstrap disables AzureRM storage data-plane checks because the account intentionally disallows shared-key authentication. The AzureRM Blob backend uses Microsoft Entra ID through the Azure CLI session. Terraform state can contain sensitive values, so it must remain out of Git.

## Prerequisites

- Terraform 1.6 or newer.
- Azure CLI installed and signed in with an account that can create resources and role assignments in the selected subscription.
- The cost alert for the subscription is configured. Alerts notify you; they do not stop charges.

The Azure CLI is not currently installed in the development environment. Install it using the [Microsoft Azure CLI instructions](https://learn.microsoft.com/en-us/cli/azure/install-azure-cli-windows), then run these commands from the repository root in PowerShell:

```powershell
az login
az account list --output table
az account set --subscription "<your subscription name>"
$env:ARM_SUBSCRIPTION_ID = (az account show --query id --output tsv)
```

Do not share or commit your subscription ID. The environment variable is used by the AzureRM 4.x provider to select the subscription.

## Review before creating resources

Run initialization, formatting, validation, and a plan:

```powershell
terraform -chdir="infra\terraform\bootstrap" init
terraform -chdir="infra\terraform\bootstrap" fmt -check
terraform -chdir="infra\terraform\bootstrap" validate
terraform -chdir="infra\terraform\bootstrap" plan
```

Review the plan before applying it. It should contain only the resource group, random suffix, storage account, and role assignment described above. Applying it creates Azure resources and may incur storage charges.

Only after you have reviewed and approved the plan, run:

```powershell
terraform -chdir="infra\terraform\bootstrap" apply
```

## Create the private state container and migrate state

After the bootstrap apply succeeds, create the private `tfstate` blob container using your Azure CLI login. Then migrate the existing local bootstrap state into it:

```powershell
$storageAccountName = az storage account list --resource-group rg-learningassistant-tfstate --query "[0].name" --output tsv
az storage container create --account-name $storageAccountName --name tfstate --auth-mode login --public-access off
terraform -chdir="infra\terraform\bootstrap" init -migrate-state "-backend-config=storage_account_name=$storageAccountName"
terraform -chdir="infra\terraform\bootstrap" plan
```

The first command reads the storage account name directly from Azure because `terraform output` requires the backend to be initialized. If it returns an empty value, use the `state_storage_account_name` value printed by the successful bootstrap apply instead.

The backend configuration uses Azure CLI authentication and Entra ID, not a storage account key. When Terraform asks to copy the local state to Azure, confirm only if the storage account name, container, and `bootstrap.terraform.tfstate` key are correct. Keep the local state backup until the remote `plan` succeeds and reports no unexpected changes.

If creating the container returns a permission error, the role assignment may still be propagating; wait a few minutes and retry. Do not apply the application infrastructure until remote state migration is complete.

No Azure resources are created by `init`, `fmt`, `validate`, or `plan`.
