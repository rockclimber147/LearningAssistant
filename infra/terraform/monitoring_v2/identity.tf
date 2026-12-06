locals {
  api_identifier_uri = "api://${var.entra_tenant_id}/learningassistant-monitoring-v2-api"
  api_scope          = "${local.api_identifier_uri}/user_impersonation"
  site_origin        = "https://${azurerm_static_web_app.monitoring_v2.default_host_name}"
}

resource "random_uuid" "api_scope" {}

resource "azuread_application" "monitoring_api" {
  display_name     = "LearningAssistant Monitoring v2 API"
  identifier_uris  = [local.api_identifier_uri]
  owners           = [data.azuread_client_config.current.object_id]
  sign_in_audience = "AzureADMyOrg"

  api {
    requested_access_token_version = 2

    oauth2_permission_scope {
      admin_consent_description  = "Allow the monitoring site to access the monitoring API."
      admin_consent_display_name = "Access monitoring API"
      enabled                    = true
      id                         = random_uuid.api_scope.result
      type                       = "User"
      user_consent_description   = "Allow the monitoring site to access the monitoring API."
      user_consent_display_name  = "Access monitoring API"
      value                      = "user_impersonation"
    }
  }
}

resource "azuread_service_principal" "monitoring_api" {
  client_id = azuread_application.monitoring_api.client_id
}

resource "azuread_application" "monitoring_spa" {
  display_name     = "LearningAssistant Monitoring v2 Site"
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
