resource "azurerm_storage_account" "terraform_state" {
  name                     = "${var.storage_account_name_prefix}${random_string.storage_suffix.result}"
  resource_group_name      = azurerm_resource_group.terraform_state.name
  location                 = azurerm_resource_group.terraform_state.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  account_kind             = "StorageV2"

  allow_nested_items_to_be_public = false
  default_to_oauth_authentication = true
  https_traffic_only_enabled      = true
  local_user_enabled              = false
  min_tls_version                 = "TLS1_2"
  shared_access_key_enabled       = false

  tags = merge(
    azurerm_resource_group.terraform_state.tags,
    {
      description = "Stores Terraform state blobs for the repository's infrastructure roots."
    },
  )

  lifecycle {
    prevent_destroy = true
  }
}
