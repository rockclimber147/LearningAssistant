output "function_app_name" {
  description = "Set this as the MONITORING_V2_FUNCTION_APP_NAME GitHub environment variable."
  value       = azurerm_function_app_flex_consumption.monitoring_v2.name
}

output "health_url" {
  description = "Health endpoint URL; an Entra access token is required."
  value       = "https://${azurerm_function_app_flex_consumption.monitoring_v2.default_hostname}/api/health"
}

output "api_base_url" {
  description = "Set this as the MONITORING_V2_API_BASE_URL GitHub environment variable."
  value       = "https://${azurerm_function_app_flex_consumption.monitoring_v2.default_hostname}/api"
}

output "ping_url" {
  description = "Smoke-test endpoint URL; an Entra access token is required."
  value       = "https://${azurerm_function_app_flex_consumption.monitoring_v2.default_hostname}/api/ping"
}

output "static_site_name" {
  description = "Name of the Free-tier monitoring v2 Static Web App."
  value       = azurerm_static_web_app.monitoring_v2.name
}

output "static_site_url" {
  description = "Public HTTPS URL for the monitoring v2 frontend."
  value       = "https://${azurerm_static_web_app.monitoring_v2.default_host_name}"
}

output "static_site_deploy_token" {
  description = "Set this as the MONITORING_V2_STATIC_WEB_APPS_API_TOKEN GitHub environment secret."
  value       = azurerm_static_web_app.monitoring_v2.api_key
  sensitive   = true
}

output "deploy_client_id" {
  description = "Set this as the MONITORING_V2_DEPLOY_CLIENT_ID GitHub environment variable."
  value       = azurerm_user_assigned_identity.deployer.client_id
}

output "tenant_id" {
  description = "Set this as the MONITORING_V2_TENANT_ID GitHub environment variable."
  value       = data.azurerm_client_config.current.tenant_id
}

output "spa_client_id" {
  description = "Set this as the MONITORING_V2_SPA_CLIENT_ID GitHub environment variable."
  value       = azuread_application.monitoring_spa.client_id
}

output "api_client_id" {
  description = "Client ID of the Entra application representing the monitoring API."
  value       = azuread_application.monitoring_api.client_id
}

output "api_scope" {
  description = "Set this as the MONITORING_V2_API_SCOPE GitHub environment variable."
  value       = local.api_scope
}

output "subscription_id" {
  description = "Set this as the MONITORING_V2_SUBSCRIPTION_ID GitHub environment variable."
  value       = data.azurerm_client_config.current.subscription_id
}
