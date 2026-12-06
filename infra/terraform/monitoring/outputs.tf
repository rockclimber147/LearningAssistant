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
