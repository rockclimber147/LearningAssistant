variable "location" {
  description = "Azure region for the application resources."
  type        = string
  default     = "canadacentral"
}

variable "resource_group_name" {
  description = "Name of the application resource group."
  type        = string
  default     = "rg-learningassistant-app"
}

variable "storage_account_name_prefix" {
  description = "Lowercase alphanumeric prefix for the globally unique application data storage account."
  type        = string
  default     = "laappdata"

  validation {
    condition     = can(regex("^[a-z0-9]{3,16}$", var.storage_account_name_prefix))
    error_message = "The prefix must contain 3 to 16 lowercase letters or numbers."
  }
}

variable "frontend_image_tag" {
  description = "Tag used for the frontend image in Azure Container Registry."
  type        = string
  default     = "proxy-host-fix"
}

variable "backend_image_tag" {
  description = "Tag used for the backend image in Azure Container Registry."
  type        = string
  default     = "bootstrap"
}
