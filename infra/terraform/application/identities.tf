resource "azurerm_user_assigned_identity" "application_runtime" {
  name                = "id-learningassistant-runtime-${random_string.storage_suffix.result}"
  location            = azurerm_resource_group.application.location
  resource_group_name = azurerm_resource_group.application.name

  tags = azurerm_resource_group.application.tags
}

resource "azurerm_user_assigned_identity" "github_deployment" {
  name                = "id-learningassistant-github-deploy-${random_string.storage_suffix.result}"
  location            = azurerm_resource_group.application.location
  resource_group_name = azurerm_resource_group.application.name

  tags = azurerm_resource_group.application.tags
}

resource "azurerm_federated_identity_credential" "github_production" {
  name                      = "github-production"
  user_assigned_identity_id = azurerm_user_assigned_identity.github_deployment.id
  issuer                    = "https://token.actions.githubusercontent.com"
  subject                   = "repo:rockclimber147@98131303/LearningAssistant@1485161563:environment:production"
  audience                  = ["api://AzureADTokenExchange"]
}
