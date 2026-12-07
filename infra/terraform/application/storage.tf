resource "azurerm_storage_account" "application_data" {
  name                     = "${var.storage_account_name_prefix}${random_string.storage_suffix.result}"
  resource_group_name      = azurerm_resource_group.application.name
  location                 = azurerm_resource_group.application.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  account_kind             = "StorageV2"

  allow_nested_items_to_be_public = false
  default_to_oauth_authentication = true
  https_traffic_only_enabled      = true
  local_user_enabled              = false
  min_tls_version                 = "TLS1_2"
  public_network_access_enabled   = true
  shared_access_key_enabled       = true

  tags = merge(
    azurerm_resource_group.application.tags,
    {
      description = "Holds Azure Files data shares backing LearningAssistant documents and the trash area."
    },
  )

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_share" "docs" {
  name               = "docs"
  storage_account_id = azurerm_storage_account.application_data.id
  quota              = 5

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_share" "trash" {
  name               = "trash"
  storage_account_id = azurerm_storage_account.application_data.id
  quota              = 5

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_container_app_environment_storage" "docs" {
  name                         = "learningassistant-docs"
  container_app_environment_id = azurerm_container_app_environment.application.id
  account_name                 = azurerm_storage_account.application_data.name
  share_name                   = azurerm_storage_share.docs.name
  access_key                   = azurerm_storage_account.application_data.primary_access_key
  access_mode                  = "ReadWrite"
}

resource "azurerm_container_app_environment_storage" "trash" {
  name                         = "learningassistant-trash"
  container_app_environment_id = azurerm_container_app_environment.application.id
  account_name                 = azurerm_storage_account.application_data.name
  share_name                   = azurerm_storage_share.trash.name
  access_key                   = azurerm_storage_account.application_data.primary_access_key
  access_mode                  = "ReadWrite"
}
