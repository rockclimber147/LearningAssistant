provider "azurerm" {
  features {}
}

provider "azuread" {
  tenant_id = var.entra_tenant_id
  use_cli   = true
}
