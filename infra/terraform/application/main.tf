terraform {
  required_version = ">= 1.6.0"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  backend "azurerm" {
    resource_group_name  = "rg-learningassistant-tfstate"
    storage_account_name = "latfstatetgotyw8e"
    container_name       = "tfstate"
    key                  = "application.terraform.tfstate"
    use_cli              = true
    use_azuread_auth     = true
  }
}

provider "azurerm" {
  features {}
}

data "azurerm_client_config" "current" {}

resource "azurerm_resource_group" "application" {
  name     = var.resource_group_name
  location = var.location

  tags = {
    application = "learning-assistant"
    environment = "production"
    managed-by  = "terraform"
  }
}

resource "random_string" "storage_suffix" {
  length  = 8
  special = false
  upper   = false
}

resource "azurerm_container_registry" "application" {
  name                          = "laregistry${random_string.storage_suffix.result}"
  resource_group_name           = azurerm_resource_group.application.name
  location                      = azurerm_resource_group.application.location
  sku                           = "Basic"
  admin_enabled                 = false
  anonymous_pull_enabled        = false
  public_network_access_enabled = true

  tags = azurerm_resource_group.application.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_user_assigned_identity" "application_runtime" {
  name                = "id-learningassistant-runtime-${random_string.storage_suffix.result}"
  location            = azurerm_resource_group.application.location
  resource_group_name = azurerm_resource_group.application.name

  tags = azurerm_resource_group.application.tags
}

resource "azurerm_key_vault" "application" {
  name                       = "kvla${random_string.storage_suffix.result}"
  location                   = azurerm_resource_group.application.location
  resource_group_name        = azurerm_resource_group.application.name
  tenant_id                  = data.azurerm_client_config.current.tenant_id
  sku_name                   = "standard"
  rbac_authorization_enabled = true
  soft_delete_retention_days = 7
  purge_protection_enabled   = true

  tags = azurerm_resource_group.application.tags

  lifecycle {
    prevent_destroy = true
  }
}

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

resource "azurerm_role_assignment" "operator_key_vault_secrets" {
  scope                = azurerm_key_vault.application.id
  role_definition_name = "Key Vault Secrets Officer"
  principal_id         = data.azurerm_client_config.current.object_id
  principal_type       = "User"
}

resource "azurerm_log_analytics_workspace" "application" {
  name                = "law-learningassistant-${random_string.storage_suffix.result}"
  location            = azurerm_resource_group.application.location
  resource_group_name = azurerm_resource_group.application.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
  daily_quota_gb      = 0.1

  tags = azurerm_resource_group.application.tags
}

resource "azurerm_container_app_environment" "application" {
  name                       = "cae-learningassistant-${random_string.storage_suffix.result}"
  location                   = azurerm_resource_group.application.location
  resource_group_name        = azurerm_resource_group.application.name
  logs_destination           = "log-analytics"
  log_analytics_workspace_id = azurerm_log_analytics_workspace.application.id

  workload_profile {
    name                  = "Consumption"
    workload_profile_type = "Consumption"
  }

  tags = azurerm_resource_group.application.tags
}

resource "azurerm_storage_account" "application_data" {
  name                     = "${var.storage_account_name_prefix}${random_string.storage_suffix.result}"
  resource_group_name      = azurerm_resource_group.application.name
  location                 = azurerm_resource_group.application.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  account_kind             = "StorageV2"

  allow_nested_items_to_be_public = false
  default_to_oauth_authentication = true
  https_traffic_only_enabled      = true
  local_user_enabled              = false
  min_tls_version                 = "TLS1_2"
  public_network_access_enabled   = true
  shared_access_key_enabled       = true

  tags = azurerm_resource_group.application.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_share" "docs" {
  name               = "docs"
  storage_account_id = azurerm_storage_account.application_data.id
  quota              = 5

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_share" "trash" {
  name               = "trash"
  storage_account_id = azurerm_storage_account.application_data.id
  quota              = 5

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_container_app_environment_storage" "docs" {
  name                         = "learningassistant-docs"
  container_app_environment_id = azurerm_container_app_environment.application.id
  account_name                 = azurerm_storage_account.application_data.name
  share_name                   = azurerm_storage_share.docs.name
  access_key                   = azurerm_storage_account.application_data.primary_access_key
  access_mode                  = "ReadWrite"
}

resource "azurerm_container_app_environment_storage" "trash" {
  name                         = "learningassistant-trash"
  container_app_environment_id = azurerm_container_app_environment.application.id
  account_name                 = azurerm_storage_account.application_data.name
  share_name                   = azurerm_storage_share.trash.name
  access_key                   = azurerm_storage_account.application_data.primary_access_key
  access_mode                  = "ReadWrite"
}
