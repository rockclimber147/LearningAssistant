provider "azurerm" {
  features {
    storage {
      data_plane_available = false
    }
  }
}

data "azurerm_client_config" "current" {}
