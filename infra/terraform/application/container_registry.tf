resource "azurerm_container_registry" "application" {
  name                          = "laregistry${random_string.storage_suffix.result}"
  resource_group_name           = azurerm_resource_group.application.name
  location                      = azurerm_resource_group.application.location
  sku                           = "Basic"
  admin_enabled                 = false
  anonymous_pull_enabled        = false
  public_network_access_enabled = true

  tags = merge(
    azurerm_resource_group.application.tags,
    {
      description = "Stores versioned production container images for the LearningAssistant frontend and backend."
    },
  )

  lifecycle {
    prevent_destroy = true
  }
}
