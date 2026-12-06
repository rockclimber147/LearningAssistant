resource "azurerm_role_assignment" "runtime_acr_pull" {
  scope                = azurerm_container_registry.application.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_user_assigned_identity.application_runtime.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "runtime_key_vault_secrets" {
  scope                = azurerm_key_vault.application.id
  role_definition_name = "Key Vault Secrets User"
  principal_id         = azurerm_user_assigned_identity.application_runtime.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "github_deployment_acr_push" {
  scope                = azurerm_container_registry.application.id
  role_definition_name = "AcrPush"
  principal_id         = azurerm_user_assigned_identity.github_deployment.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "operator_key_vault_secrets" {
  scope                = azurerm_key_vault.application.id
  role_definition_name = "Key Vault Secrets Officer"
  principal_id         = data.azurerm_client_config.current.object_id
  principal_type       = "User"
}

resource "azurerm_role_assignment" "github_deployment_frontend" {
  scope                = azurerm_container_app.frontend.id
  role_definition_name = "Container Apps Contributor"
  principal_id         = azurerm_user_assigned_identity.github_deployment.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "github_deployment_backend" {
  scope                = azurerm_container_app.backend.id
  role_definition_name = "Container Apps Contributor"
  principal_id         = azurerm_user_assigned_identity.github_deployment.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "github_deployment_environment_reader" {
  scope                = azurerm_container_app_environment.application.id
  role_definition_name = "Reader"
  principal_id         = azurerm_user_assigned_identity.github_deployment.principal_id
  principal_type       = "ServicePrincipal"
}
