resource "azurerm_container_app_environment" "application" {
  name                       = "cae-learningassistant-${random_string.storage_suffix.result}"
  location                   = azurerm_resource_group.application.location
  resource_group_name        = azurerm_resource_group.application.name
  logs_destination           = "log-analytics"
  log_analytics_workspace_id = azurerm_log_analytics_workspace.application.id

  workload_profile {
    name                  = "Consumption"
    workload_profile_type = "Consumption"
  }

  tags = merge(
    azurerm_resource_group.application.tags,
    {
      description = "Hosts the production LearningAssistant frontend and backend Container Apps and routes their internal traffic."
    },
  )
}
