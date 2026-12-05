output "resource_group_name" {
  description = "Resource group for the application resources."
  value       = azurerm_resource_group.application.name
}

output "container_app_environment_name" {
  description = "Consumption Container Apps environment for application services."
  value       = azurerm_container_app_environment.application.name
}

output "frontend_url" {
  description = "Public HTTPS URL for the frontend."
  value       = "https://${azurerm_container_app.frontend.latest_revision_fqdn}"
}

output "backend_internal_fqdn" {
  description = "Internal-only FQDN for the backend Container App."
  value       = azurerm_container_app.backend.latest_revision_fqdn
}

output "container_registry_name" {
  description = "Private Azure Container Registry for application images."
  value       = azurerm_container_registry.application.name
}

output "container_registry_login_server" {
  description = "Login server hostname for publishing application images."
  value       = azurerm_container_registry.application.login_server
}

output "key_vault_name" {
  description = "Key Vault for runtime authentication secrets."
  value       = azurerm_key_vault.application.name
}

output "runtime_identity_name" {
  description = "User-assigned identity for pulling images and reading Key Vault secrets."
  value       = azurerm_user_assigned_identity.application_runtime.name
}

output "runtime_identity_client_id" {
  description = "Client ID of the Container Apps runtime identity."
  value       = azurerm_user_assigned_identity.application_runtime.client_id
}

output "storage_account_name" {
  description = "Azure Storage account holding the application's persistent files."
  value       = azurerm_storage_account.application_data.name
}

output "docs_share_name" {
  description = "Azure Files share for Markdown documents."
  value       = azurerm_storage_share.docs.name
}

output "trash_share_name" {
  description = "Azure Files share for deleted documents."
  value       = azurerm_storage_share.trash.name
}

output "log_analytics_workspace_name" {
  description = "Log Analytics workspace for Container Apps logs."
  value       = azurerm_log_analytics_workspace.application.name
}
