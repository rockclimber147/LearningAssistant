resource "azurerm_resource_group" "terraform_state" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    application = "learning-assistant"
    description = "Hosts the shared storage account and container used for Terraform remote state."
    purpose     = "terraform-state"
    managed-by  = "terraform"
  }
}
