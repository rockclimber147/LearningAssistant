output "state_resource_group_name" {
  description = "Resource group containing Terraform's remote state storage."
  value       = azurerm_resource_group.terraform_state.name
}

output "state_storage_account_name" {
  description = "Storage account to use for Terraform remote state."
  value       = azurerm_storage_account.terraform_state.name
}

output "state_container_name" {
  description = "Create this private blob container in the storage account."
  value       = "tfstate"
}
