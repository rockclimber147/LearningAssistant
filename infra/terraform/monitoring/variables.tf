variable "location" {
  description = "Azure region for the Static Web App. Central US is a supported Static Web Apps region."
  type        = string
  default     = "centralus"
}

variable "resource_group_name" {
  description = "Name of the resource group for monitoring resources."
  type        = string
  default     = "rg-learningassistant-monitoring"
}

variable "static_web_app_name_prefix" {
  description = "Lowercase letters, numbers, and hyphens used as the globally unique site name prefix."
  type        = string
  default     = "learningassistant-monitor"

  validation {
    condition     = can(regex("^[a-z0-9-]{2,30}$", var.static_web_app_name_prefix))
    error_message = "The prefix must contain 2 to 30 lowercase letters, numbers, or hyphens."
  }
}

variable "entra_tenant_id" {
  description = "Microsoft Entra tenant ID for the personal Azure directory."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-fA-F-]{36}$", var.entra_tenant_id))
    error_message = "The Entra tenant ID must be a GUID."
  }
}
