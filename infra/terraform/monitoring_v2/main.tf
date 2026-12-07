data "azurerm_client_config" "current" {}

data "azuread_client_config" "current" {}

resource "azurerm_resource_provider_registration" "resource_health" {
  name = "Microsoft.ResourceHealth"

  lifecycle {
    prevent_destroy = true
  }
}

resource "random_string" "suffix" {
  length  = 8
  special = false
  upper   = false
}

resource "azurerm_resource_group" "monitoring_v2" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    application = "learning-assistant"
    description = "Groups the Monitoring v2 dashboard, Functions API, deployment storage, and read-only identities."
    environment = "monitoring-v2"
  }
}

resource "azurerm_static_web_app" "monitoring_v2" {
  name                = "la-monitoring-v2-site-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.monitoring_v2.name
  location            = azurerm_resource_group.monitoring_v2.location
  sku_tier            = "Free"
  sku_size            = "Free"

  preview_environments_enabled = false

  tags = merge(
    azurerm_resource_group.monitoring_v2.tags,
    {
      description = "Hosts the Monitoring v2 dashboard for Azure resource inventory, health, and cost."
    },
  )

  lifecycle {
    ignore_changes = [repository_url, repository_branch]
  }
}

resource "azurerm_storage_account" "functions" {
  name                     = "lamonv2${random_string.suffix.result}"
  resource_group_name      = azurerm_resource_group.monitoring_v2.name
  location                 = azurerm_resource_group.monitoring_v2.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  account_kind             = "StorageV2"

  https_traffic_only_enabled      = true
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false

  tags = merge(
    azurerm_resource_group.monitoring_v2.tags,
    {
      description = "Provides host and deployment storage for the Monitoring v2 Functions API."
    },
  )
}

resource "azurerm_storage_container" "functions" {
  name                  = "functions"
  storage_account_id    = azurerm_storage_account.functions.id
  container_access_type = "private"
}

resource "azurerm_service_plan" "functions" {
  name                = "plan-la-monitoring-v2-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.monitoring_v2.name
  location            = azurerm_resource_group.monitoring_v2.location
  os_type             = "Linux"
  sku_name            = "FC1"

  tags = merge(
    azurerm_resource_group.monitoring_v2.tags,
    {
      description = "Provides the Flex Consumption compute plan for the Monitoring v2 Functions API."
    },
  )
}

resource "azurerm_function_app_flex_consumption" "monitoring_v2" {
  name                = "la-monitoring-v2-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.monitoring_v2.name
  location            = azurerm_resource_group.monitoring_v2.location
  service_plan_id     = azurerm_service_plan.functions.id

  storage_container_type      = "blobContainer"
  storage_container_endpoint  = "${azurerm_storage_account.functions.primary_blob_endpoint}${azurerm_storage_container.functions.name}"
  storage_authentication_type = "StorageAccountConnectionString"
  storage_access_key          = azurerm_storage_account.functions.primary_access_key
  app_settings = {
    AZURE_SUBSCRIPTION_ID = data.azurerm_client_config.current.subscription_id
    AZURE_CLIENT_ID       = azurerm_user_assigned_identity.inventory_reader.client_id
  }
  runtime_name                                   = "dotnet-isolated"
  runtime_version                                = "8.0"
  maximum_instance_count                         = 1
  https_only                                     = true
  webdeploy_publish_basic_authentication_enabled = false

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.inventory_reader.id]
  }

  site_config {
    minimum_tls_version = "1.2"

    cors {
      allowed_origins = [
        "https://${azurerm_static_web_app.monitoring_v2.default_host_name}",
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

  tags = merge(
    azurerm_resource_group.monitoring_v2.tags,
    {
      description = "Serves authenticated resource inventory, graph, health, and cost endpoints for Monitoring v2."
    },
  )
}

resource "azurerm_user_assigned_identity" "deployer" {
  name                = "id-la-monitoring-v2-deploy-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.monitoring_v2.name
  location            = azurerm_resource_group.monitoring_v2.location

  tags = merge(
    azurerm_resource_group.monitoring_v2.tags,
    {
      description = "Federated identity used by GitHub Actions to deploy the Monitoring v2 Functions package."
    },
  )
}

resource "azurerm_user_assigned_identity" "inventory_reader" {
  name                = "id-la-monitoring-v2-reader-${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.monitoring_v2.name
  location            = azurerm_resource_group.monitoring_v2.location

  tags = merge(
    azurerm_resource_group.monitoring_v2.tags,
    {
      description = "Runtime identity used by Monitoring v2 Functions to read Azure inventory, health, and cost data."
    },
  )
}

resource "azurerm_federated_identity_credential" "github" {
  name                      = "github-monitoring-v2"
  user_assigned_identity_id = azurerm_user_assigned_identity.deployer.id
  audience                  = ["api://AzureADTokenExchange"]
  issuer                    = "https://token.actions.githubusercontent.com"
  subject                   = "repo:rockclimber147@98131303/LearningAssistant@1485161563:environment:monitoring-v2"
}

resource "azurerm_role_assignment" "deployer" {
  scope                = azurerm_function_app_flex_consumption.monitoring_v2.id
  role_definition_name = "Website Contributor"
  principal_id         = azurerm_user_assigned_identity.deployer.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "monitoring_reader" {
  scope                = "/subscriptions/${data.azurerm_client_config.current.subscription_id}"
  role_definition_name = "Reader"
  principal_id         = azurerm_user_assigned_identity.inventory_reader.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "monitoring_cost_reader" {
  scope                = "/subscriptions/${data.azurerm_client_config.current.subscription_id}"
  role_definition_name = "Cost Management Reader"
  principal_id         = azurerm_user_assigned_identity.inventory_reader.principal_id
  principal_type       = "ServicePrincipal"
}
