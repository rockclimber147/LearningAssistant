output "function_app_name" {
  description = "Set this as the FUNCTION_SMOKE_APP_NAME GitHub environment variable."
  value       = azurerm_function_app_flex_consumption.smoke_test.name
}

output "ping_url" {
  description = "Anonymous endpoint to check after deployment."
  value       = "https://${azurerm_function_app_flex_consumption.smoke_test.default_hostname}/api/ping"
}

output "deploy_client_id" {
  description = "Set this as the FUNCTION_SMOKE_DEPLOY_CLIENT_ID GitHub environment variable."
  value       = azurerm_user_assigned_identity.deployer.client_id
}

output "tenant_id" {
  description = "Set this as the FUNCTION_SMOKE_TENANT_ID GitHub environment variable."
  value       = data.azurerm_client_config.current.tenant_id
}

output "subscription_id" {
  description = "Set this as the FUNCTION_SMOKE_SUBSCRIPTION_ID GitHub environment variable."
  value       = data.azurerm_client_config.current.subscription_id
}
