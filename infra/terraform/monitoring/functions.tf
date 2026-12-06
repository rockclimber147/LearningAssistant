resource "random_string" "function_suffix" {
  length  = 8
  special = false
  upper   = false
}

resource "random_string" "function_storage_suffix" {
  length  = 8
  special = false
  upper   = false
}

resource "azurerm_storage_account" "functions" {
  name                     = "lamonitor${random_string.function_storage_suffix.result}"
  resource_group_name      = azurerm_resource_group.monitoring.name
  location                 = azurerm_resource_group.monitoring.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  account_kind             = "StorageV2"

  https_traffic_only_enabled      = true
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false

  tags = azurerm_resource_group.monitoring.tags
}

resource "azurerm_storage_container" "functions" {
  name                  = "functions"
  storage_account_id    = azurerm_storage_account.functions.id
  container_access_type = "private"
}

resource "azurerm_service_plan" "functions" {
  name                = "plan-learningassistant-monitoring"
  resource_group_name = azurerm_resource_group.monitoring.name
  location            = azurerm_resource_group.monitoring.location
  os_type             = "Linux"
  sku_name            = "FC1"

  tags = azurerm_resource_group.monitoring.tags
}

resource "azurerm_function_app_flex_consumption" "monitoring_api" {
  name                = "learningassistant-mon-${random_string.function_suffix.result}"
  resource_group_name = azurerm_resource_group.monitoring.name
  location            = azurerm_resource_group.monitoring.location
  service_plan_id     = azurerm_service_plan.functions.id

  storage_container_type                         = "blobContainer"
  storage_container_endpoint                     = "${azurerm_storage_account.functions.primary_blob_endpoint}${azurerm_storage_container.functions.name}"
  storage_authentication_type                    = "StorageAccountConnectionString"
  storage_access_key                             = azurerm_storage_account.functions.primary_access_key
  runtime_name                                   = "python"
  runtime_version                                = "3.11"
  maximum_instance_count                         = 1
  https_only                                     = true
  webdeploy_publish_basic_authentication_enabled = false

  app_settings = {
    "AZURE_SUBSCRIPTION_ID"                 = data.azurerm_client_config.current.subscription_id
    "APPLICATIONINSIGHTS_CONNECTION_STRING" = azurerm_application_insights.monitoring_api.connection_string
  }

  site_config {
    minimum_tls_version = "1.2"

    cors {
      allowed_origins = [
        local.site_origin,
        "http://localhost:4200",
      ]
      support_credentials = false
    }
  }

  auth_settings_v2 {
    auth_enabled           = true
    require_authentication = true
    require_https          = true
    unauthenticated_action = "Return401"

    active_directory_v2 {
      client_id            = azuread_application.monitoring_api.client_id
      tenant_auth_endpoint = "https://login.microsoftonline.com/${var.entra_tenant_id}/v2.0"
      allowed_audiences = [
        azuread_application.monitoring_api.client_id,
        local.api_identifier_uri,
      ]
      allowed_applications = [azuread_application.monitoring_spa.client_id]
      allowed_identities   = [data.azuread_client_config.current.object_id]
    }

    login {
      token_store_enabled = false
    }
  }

  identity {
    type = "SystemAssigned"
  }

  tags = azurerm_resource_group.monitoring.tags
}

resource "azurerm_user_assigned_identity" "function_deployer" {
  name                = "id-learningassistant-monitoring-deploy"
  resource_group_name = azurerm_resource_group.monitoring.name
  location            = azurerm_resource_group.monitoring.location

  tags = azurerm_resource_group.monitoring.tags
}

resource "azurerm_federated_identity_credential" "function_deployer" {
  name                      = "github-monitoring-environment"
  user_assigned_identity_id = azurerm_user_assigned_identity.function_deployer.id
  audience                  = ["api://AzureADTokenExchange"]
  issuer                    = "https://token.actions.githubusercontent.com"
  subject                   = "repo:rockclimber147@98131303/LearningAssistant@1485161563:environment:monitoring"
}

resource "azurerm_role_assignment" "monitoring_reader" {
  scope                = "/subscriptions/${data.azurerm_client_config.current.subscription_id}"
  role_definition_name = "Reader"
  principal_id         = azurerm_function_app_flex_consumption.monitoring_api.identity[0].principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "monitoring_function_deployer" {
  scope                = azurerm_function_app_flex_consumption.monitoring_api.id
  role_definition_name = "Website Contributor"
  principal_id         = azurerm_user_assigned_identity.function_deployer.principal_id
  principal_type       = "ServicePrincipal"
}
