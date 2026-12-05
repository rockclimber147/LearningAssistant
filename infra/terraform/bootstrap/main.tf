terraform {
  required_version = ">= 1.6.0"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  backend "azurerm" {
    resource_group_name = "rg-learningassistant-tfstate"
    container_name      = "tfstate"
    key                 = "bootstrap.terraform.tfstate"
    use_cli             = true
    use_azuread_auth    = true
  }
}

provider "azurerm" {
  features {
    storage {
      data_plane_available = false
    }
  }
}

data "azurerm_client_config" "current" {}

resource "azurerm_resource_group" "terraform_state" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    application = "learning-assistant"
    purpose     = "terraform-state"
    managed-by  = "terraform"
  }
}

resource "random_string" "storage_suffix" {
  length  = 8
  special = false
  upper   = false
}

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

  tags = azurerm_resource_group.terraform_state.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_role_assignment" "terraform_state_access" {
  scope                = azurerm_storage_account.terraform_state.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = data.azurerm_client_config.current.object_id
  principal_type       = "User"
}
