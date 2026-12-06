terraform {
  required_version = ">= 1.6.0"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  backend "azurerm" {
    resource_group_name = "rg-learningassistant-tfstate"
    container_name      = "tfstate"
    key                 = "bootstrap.terraform.tfstate"
    use_cli             = true
    use_azuread_auth    = true
  }
}
