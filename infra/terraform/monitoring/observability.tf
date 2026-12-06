resource "azurerm_log_analytics_workspace" "monitoring" {
  name                = "law-learningassistant-monitoring-${random_string.function_suffix.result}"
  location            = azurerm_resource_group.monitoring.location
  resource_group_name = azurerm_resource_group.monitoring.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
  daily_quota_gb      = 0.1

  tags = azurerm_resource_group.monitoring.tags
}

resource "azurerm_application_insights" "monitoring_api" {
  name                 = "appi-learningassistant-monitoring-${random_string.function_suffix.result}"
  location             = azurerm_resource_group.monitoring.location
  resource_group_name  = azurerm_resource_group.monitoring.name
  application_type     = "web"
  workspace_id         = azurerm_log_analytics_workspace.monitoring.id
  daily_data_cap_in_gb = 0.1
  retention_in_days    = 30

  tags = azurerm_resource_group.monitoring.tags
}

resource "azurerm_monitor_diagnostic_setting" "monitoring_api" {
  name                           = "diag-monitoring-function-logs"
  target_resource_id             = azurerm_function_app_flex_consumption.monitoring_api.id
  log_analytics_workspace_id     = azurerm_log_analytics_workspace.monitoring.id
  log_analytics_destination_type = "Dedicated"

  enabled_log {
    category = "FunctionAppLogs"
  }
}
