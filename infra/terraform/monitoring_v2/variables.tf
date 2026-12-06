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
