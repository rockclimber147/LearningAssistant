resource "azurerm_log_analytics_workspace" "application" {
  name                = "law-learningassistant-${random_string.storage_suffix.result}"
  location            = azurerm_resource_group.application.location
  resource_group_name = azurerm_resource_group.application.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
  daily_quota_gb      = 0.1

  tags = merge(
    azurerm_resource_group.application.tags,
    {
      description = "Stores Container Apps logs for production diagnosis and operational monitoring."
    },
  )
}
