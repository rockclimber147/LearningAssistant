resource "azurerm_resource_group" "application" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    application = "learning-assistant"
    environment = "production"
    managed-by  = "terraform"
  }
}
