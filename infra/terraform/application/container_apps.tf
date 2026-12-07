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

  tags = merge(
    azurerm_resource_group.application.tags,
    {
      description = "Serves the Angular LearningAssistant frontend over HTTPS and forwards API traffic to the backend."
    },
  )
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

  tags = merge(
    azurerm_resource_group.application.tags,
    {
      description = "Runs the LearningAssistant REST API and accesses the docs and trash Azure Files shares."
    },
  )
}
