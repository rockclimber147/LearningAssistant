terraform {
  required_version = ">= 1.6.0"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 3.0"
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
    key                  = "monitoring-v2.terraform.tfstate"
    use_cli              = true
    use_azuread_auth     = true
  }
}

provider "azurerm" {
  features {}
}

provider "azuread" {
  tenant_id = var.entra_tenant_id
  use_cli   = true
}
