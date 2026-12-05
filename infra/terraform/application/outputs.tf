output "resource_group_name" {
  description = "Resource group for the application resources."
  value       = azurerm_resource_group.application.name
}

output "container_app_environment_name" {
  description = "Consumption Container Apps environment for application services."
  value       = azurerm_container_app_environment.application.name
}

output "container_registry_name" {
  description = "Private Azure Container Registry for application images."
  value       = azurerm_container_registry.application.name
}

output "container_registry_login_server" {
  description = "Login server hostname for publishing application images."
  value       = azurerm_container_registry.application.login_server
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
