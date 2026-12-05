variable "location" {
  description = "Azure region for the Terraform state resources."
  type        = string
  default     = "canadacentral"
}

variable "resource_group_name" {
  description = "Name of the dedicated resource group for Terraform state."
  type        = string
  default     = "rg-learningassistant-tfstate"
}

variable "storage_account_name_prefix" {
  description = "Lowercase alphanumeric prefix for the globally unique storage account name."
  type        = string
  default     = "latfstate"

  validation {
    condition     = can(regex("^[a-z0-9]{3,16}$", var.storage_account_name_prefix))
    error_message = "The prefix must contain 3 to 16 lowercase letters or numbers."
  }
}
