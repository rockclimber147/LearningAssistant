resource "azurerm_static_web_app" "monitoring_site" {
  name                = "${var.static_web_app_name_prefix}-${random_string.site_suffix.result}"
  resource_group_name = azurerm_resource_group.monitoring.name
  location            = azurerm_resource_group.monitoring.location
  sku_tier            = "Free"
  sku_size            = "Free"

  preview_environments_enabled = false

  tags = azurerm_resource_group.monitoring.tags

  lifecycle {
    ignore_changes = [
      repository_branch,
      repository_url,
    ]
  }
}
