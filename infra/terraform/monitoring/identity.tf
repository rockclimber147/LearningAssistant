data "azuread_client_config" "current" {}

data "azurerm_client_config" "current" {}

locals {
  api_identifier_uri = "api://${var.entra_tenant_id}/learningassistant-monitoring-api"
  api_scope          = "${local.api_identifier_uri}/user_impersonation"
  site_origin        = "https://${azurerm_static_web_app.monitoring_site.default_host_name}"
}

resource "random_uuid" "api_scope" {}

resource "azuread_application" "monitoring_api" {
  display_name     = "LearningAssistant Monitoring API"
  identifier_uris  = [local.api_identifier_uri]
  owners           = [data.azuread_client_config.current.object_id]
  sign_in_audience = "AzureADMyOrg"

  api {
    requested_access_token_version = 2

    oauth2_permission_scope {
      admin_consent_description  = "Read Azure resource inventory through the LearningAssistant monitoring API."
      admin_consent_display_name = "Read monitoring data"
      enabled                    = true
      id                         = random_uuid.api_scope.result
      type                       = "User"
      user_consent_description   = "Allow the monitoring site to read Azure resource inventory."
      user_consent_display_name  = "Read monitoring data"
      value                      = "user_impersonation"
    }
  }
}

resource "azuread_service_principal" "monitoring_api" {
  client_id = azuread_application.monitoring_api.client_id
}

resource "azuread_application" "monitoring_spa" {
  display_name     = "LearningAssistant Monitoring Site"
  owners           = [data.azuread_client_config.current.object_id]
  sign_in_audience = "AzureADMyOrg"

  single_page_application {
    redirect_uris = [
      "${local.site_origin}/",
      "http://localhost:4200/",
    ]
  }

  required_resource_access {
    resource_app_id = azuread_application.monitoring_api.client_id

    resource_access {
      id   = random_uuid.api_scope.result
      type = "Scope"
    }
  }
}

resource "azuread_service_principal" "monitoring_spa" {
  client_id = azuread_application.monitoring_spa.client_id
}

