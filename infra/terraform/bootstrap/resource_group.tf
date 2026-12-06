resource "azurerm_resource_group" "terraform_state" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    application = "learning-assistant"
    purpose     = "terraform-state"
    managed-by  = "terraform"
  }
}
