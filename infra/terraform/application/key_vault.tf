resource "azurerm_key_vault" "application" {
  name                       = "kvla${random_string.storage_suffix.result}"
  location                   = azurerm_resource_group.application.location
  resource_group_name        = azurerm_resource_group.application.name
  tenant_id                  = data.azurerm_client_config.current.tenant_id
  sku_name                   = "standard"
  rbac_authorization_enabled = true
  soft_delete_retention_days = 7
  purge_protection_enabled   = true

  tags = merge(
    azurerm_resource_group.application.tags,
    {
      description = "Stores application runtime secrets read by the backend container app using managed identity."
    },
  )

  lifecycle {
    prevent_destroy = true
  }
}
