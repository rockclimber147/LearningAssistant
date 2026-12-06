output "function_app_name" {
  description = "Set this as the MONITORING_V2_FUNCTION_APP_NAME GitHub environment variable."
  value       = azurerm_function_app_flex_consumption.monitoring_v2.name
}

output "health_url" {
  description = "Anonymous health endpoint URL."
  value       = "https://${azurerm_function_app_flex_consumption.monitoring_v2.default_hostname}/api/health"
}

output "ping_url" {
  description = "Anonymous smoke-test endpoint URL."
  value       = "https://${azurerm_function_app_flex_consumption.monitoring_v2.default_hostname}/api/ping"
}

output "deploy_client_id" {
  description = "Set this as the MONITORING_V2_DEPLOY_CLIENT_ID GitHub environment variable."
  value       = azurerm_user_assigned_identity.deployer.client_id
}

output "tenant_id" {
  description = "Set this as the MONITORING_V2_TENANT_ID GitHub environment variable."
  value       = data.azurerm_client_config.current.tenant_id
}

output "subscription_id" {
  description = "Set this as the MONITORING_V2_SUBSCRIPTION_ID GitHub environment variable."
  value       = data.azurerm_client_config.current.subscription_id
}
