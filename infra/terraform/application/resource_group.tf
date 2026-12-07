resource "azurerm_resource_group" "application" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    application = "learning-assistant"
    description = "Groups the production LearningAssistant apps, container images, file data, secrets, and telemetry."
    environment = "production"
    managed-by  = "terraform"
  }
}
