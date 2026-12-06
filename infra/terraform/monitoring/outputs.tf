output "resource_group_name" {
  description = "Resource group containing the monitoring site."
  value       = azurerm_resource_group.monitoring.name
}

output "static_web_app_name" {
  description = "Name of the Free-tier Azure Static Web App."
  value       = azurerm_static_web_app.monitoring_site.name
}

output "site_url" {
  description = "Public HTTPS URL for the monitoring site."
  value       = "https://${azurerm_static_web_app.monitoring_site.default_host_name}"
}

output "functions_app_name" {
  description = "Name of the Flex Consumption Function App."
  value       = azurerm_function_app_flex_consumption.monitoring_api.name
}

output "functions_api_url" {
  description = "Base HTTPS URL for the monitoring Functions API."
  value       = "https://${azurerm_function_app_flex_consumption.monitoring_api.default_hostname}/api"
}

output "entra_tenant_id" {
  description = "Microsoft Entra tenant used by the monitoring application."
  value       = var.entra_tenant_id
}

output "entra_spa_client_id" {
  description = "Public client ID for the monitoring Angular SPA."
  value       = azuread_application.monitoring_spa.client_id
}

output "entra_api_client_id" {
  description = "Client ID for the monitoring API registration."
  value       = azuread_application.monitoring_api.client_id
}

output "entra_api_scope" {
  description = "Delegated API scope requested by the monitoring SPA."
  value       = local.api_scope
}

output "functions_deploy_client_id" {
  description = "Client ID for the GitHub OIDC Function App deployment identity."
  value       = azurerm_user_assigned_identity.function_deployer.client_id
}
