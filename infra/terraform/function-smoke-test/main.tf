data "azurerm_client_config" "current" {}

resource "random_string" "suffix" {
  length  = 8
  special = false
  upper   = false
}

resource "azurerm_resource_group" "smoke_test" {
  name     = var.resource_group_name
  location = var.location
}

resource "azurerm_storage_account" "functions" {
  name                     = "lasmoke${random_string.suffix.result}"
  resource_group_name      = azurerm_resource_group.smoke_test.name
  location                 = azurerm_resource_group.smoke_test.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  account_kind             = "StorageV2"

  https_traffic_only_enabled      = true
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
}

resource "azurerm_storage_container" "functions" {
  name                  = "functions"
  storage_account_id    = azurerm_storage_account.functions.id
  container_access_type = "private"
}

resource "azurerm_service_plan" "functions" {
  name                = "plan-function-smoke-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.smoke_test.name
  location            = azurerm_resource_group.smoke_test.location
  os_type             = "Linux"
  sku_name            = "FC1"
}

resource "azurerm_function_app_flex_consumption" "smoke_test" {
  name                = "la-function-smoke-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.smoke_test.name
  location            = azurerm_resource_group.smoke_test.location
  service_plan_id     = azurerm_service_plan.functions.id

  storage_container_type                         = "blobContainer"
  storage_container_endpoint                     = "${azurerm_storage_account.functions.primary_blob_endpoint}${azurerm_storage_container.functions.name}"
  storage_authentication_type                    = "StorageAccountConnectionString"
  storage_access_key                             = azurerm_storage_account.functions.primary_access_key
  runtime_name                                   = "dotnet-isolated"
  runtime_version                                = "8.0"
  maximum_instance_count                         = 1
  https_only                                     = true
  webdeploy_publish_basic_authentication_enabled = false

  site_config {
    minimum_tls_version = "1.2"
  }
}

resource "azurerm_user_assigned_identity" "deployer" {
  name                = "id-function-smoke-deploy-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.smoke_test.name
  location            = azurerm_resource_group.smoke_test.location
}

resource "azurerm_federated_identity_credential" "github" {
  name                      = "github-function-smoke-test"
  user_assigned_identity_id = azurerm_user_assigned_identity.deployer.id
  audience                  = ["api://AzureADTokenExchange"]
  issuer                    = "https://token.actions.githubusercontent.com"
  subject                   = "repo:rockclimber147@98131303/LearningAssistant@1485161563:environment:function-smoke-test"
}

resource "azurerm_role_assignment" "deployer" {
  scope                = azurerm_function_app_flex_consumption.smoke_test.id
  role_definition_name = "Website Contributor"
  principal_id         = azurerm_user_assigned_identity.deployer.principal_id
  principal_type       = "ServicePrincipal"
}
