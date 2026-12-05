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

locals {
  frontend_app_name = "learningassistant-frontend"
  backend_app_name  = "learningassistant-backend"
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

resource "azurerm_container_app" "frontend" {
  name                         = local.frontend_app_name
  container_app_environment_id = azurerm_container_app_environment.application.id
  resource_group_name          = azurerm_resource_group.application.name
  workload_profile_name        = "Consumption"
  revision_mode                = "Single"

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.application_runtime.id]
  }

  registry {
    server   = azurerm_container_registry.application.login_server
    identity = azurerm_user_assigned_identity.application_runtime.id
  }

  ingress {
    external_enabled           = true
    allow_insecure_connections = false
    target_port                = 80
    transport                  = "http"

    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  template {
    min_replicas = 0
    max_replicas = 1

    container {
      name   = local.frontend_app_name
      image  = "${azurerm_container_registry.application.login_server}/learningassistant-frontend:${var.frontend_image_tag}"
      cpu    = 0.25
      memory = "0.5Gi"

      env {
        name  = "LEARNING_ASSISTANT_BACKEND_URL"
        value = "http://${local.backend_app_name}"
      }

      env {
        name  = "NGINX_ENVSUBST_FILTER"
        value = "^LEARNING_ASSISTANT_BACKEND_URL$"
      }

      liveness_probe {
        transport        = "HTTP"
        port             = 80
        path             = "/"
        initial_delay    = 10
        interval_seconds = 30
        timeout          = 5
      }

      readiness_probe {
        transport        = "HTTP"
        port             = 80
        path             = "/"
        interval_seconds = 10
        timeout          = 5
      }
    }
  }

  depends_on = [
    azurerm_role_assignment.runtime_acr_pull,
  ]

  lifecycle {
    ignore_changes = [
      template[0].container[0].image,
    ]
  }

  tags = azurerm_resource_group.application.tags
}

resource "azurerm_container_app" "backend" {
  name                         = local.backend_app_name
  container_app_environment_id = azurerm_container_app_environment.application.id
  resource_group_name          = azurerm_resource_group.application.name
  workload_profile_name        = "Consumption"
  revision_mode                = "Single"

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.application_runtime.id]
  }

  registry {
    server   = azurerm_container_registry.application.login_server
    identity = azurerm_user_assigned_identity.application_runtime.id
  }

  secret {
    name                = "password-hash"
    key_vault_secret_id = format("%s/secrets/learning-assistant-password-hash", trimsuffix(azurerm_key_vault.application.vault_uri, "/"))
    identity            = azurerm_user_assigned_identity.application_runtime.id
  }

  secret {
    name                = "session-secret"
    key_vault_secret_id = format("%s/secrets/learning-assistant-session-secret", trimsuffix(azurerm_key_vault.application.vault_uri, "/"))
    identity            = azurerm_user_assigned_identity.application_runtime.id
  }

  ingress {
    external_enabled           = false
    allow_insecure_connections = true
    target_port                = 8000
    transport                  = "http"

    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  template {
    min_replicas = 0
    max_replicas = 1

    volume {
      name         = "docs"
      storage_name = azurerm_container_app_environment_storage.docs.name
      storage_type = "AzureFile"
    }

    volume {
      name         = "trash"
      storage_name = azurerm_container_app_environment_storage.trash.name
      storage_type = "AzureFile"
    }

    container {
      name   = local.backend_app_name
      image  = "${azurerm_container_registry.application.login_server}/learningassistant-backend:${var.backend_image_tag}"
      cpu    = 0.25
      memory = "0.5Gi"

      env {
        name  = "LEARNING_ASSISTANT_DOCS_DIR"
        value = "/app/data/docs"
      }

      env {
        name  = "LEARNING_ASSISTANT_TRASH_DIR"
        value = "/app/data/trash"
      }

      env {
        name  = "LEARNING_ASSISTANT_CORS_ORIGINS"
        value = "https://${azurerm_container_app.frontend.ingress[0].fqdn}"
      }

      env {
        name        = "LEARNING_ASSISTANT_PASSWORD_HASH"
        secret_name = "password-hash"
      }

      env {
        name        = "LEARNING_ASSISTANT_SESSION_SECRET"
        secret_name = "session-secret"
      }

      env {
        name  = "LEARNING_ASSISTANT_COOKIE_SECURE"
        value = "true"
      }

      env {
        name  = "LEARNING_ASSISTANT_COOKIE_SAMESITE"
        value = "lax"
      }

      volume_mounts {
        name = "docs"
        path = "/app/data/docs"
      }

      volume_mounts {
        name = "trash"
        path = "/app/data/trash"
      }

      liveness_probe {
        transport        = "HTTP"
        port             = 8000
        path             = "/health"
        initial_delay    = 10
        interval_seconds = 30
        timeout          = 5
      }

      readiness_probe {
        transport        = "HTTP"
        port             = 8000
        path             = "/health"
        interval_seconds = 10
        timeout          = 5
      }
    }
  }

  depends_on = [
    azurerm_role_assignment.runtime_acr_pull,
    azurerm_role_assignment.runtime_key_vault_secrets,
  ]

  lifecycle {
    ignore_changes = [
      template[0].container[0].image,
    ]
  }

  tags = azurerm_resource_group.application.tags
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
