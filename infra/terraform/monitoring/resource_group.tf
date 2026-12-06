resource "azurerm_resource_group" "monitoring" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    application = "learning-assistant"
    component   = "monitoring"
    managed-by  = "terraform"
  }
}
