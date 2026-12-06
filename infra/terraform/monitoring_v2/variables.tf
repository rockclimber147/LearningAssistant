variable "location" {
  description = "Azure region for the monitoring v2 Function App."
  type        = string
  default     = "centralus"
}

variable "resource_group_name" {
  description = "Resource group for monitoring v2 resources."
  type        = string
  default     = "rg-learningassistant-monitoring-v2"
}

variable "entra_tenant_id" {
  description = "Microsoft Entra tenant ID used for monitoring site and API authentication."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-fA-F-]{36}$", var.entra_tenant_id))
    error_message = "The Entra tenant ID must be a GUID."
  }
}
