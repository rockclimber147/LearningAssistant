variable "location" {
  description = "Azure region for the isolated function smoke test."
  type        = string
  default     = "centralus"
}

variable "resource_group_name" {
  description = "Resource group containing only the function smoke-test resources."
  type        = string
  default     = "rg-learningassistant-function-smoke"
}
