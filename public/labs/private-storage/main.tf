# Docs checked 2026-12-16 against azurerm 5.16.0. Not yet run in a real subscription.
terraform {
  required_version = ">= 1.12"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 5.16"
    }
  }
}

provider "azurerm" {
  features {}

  # Shared keys are off, so the provider must use your identity for data.
  storage_use_azuread = true

  resource_providers_to_register = ["Microsoft.Storage"]
}

variable "location" {
  type    = string
  default = "southeastasia"
}

variable "storage_name" {
  description = "3 to 24 lower-case letters and numbers, unique across Azure."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9]{3,24}$", var.storage_name))
    error_message = "Use 3 to 24 lower-case letters and numbers."
  }
}

data "azurerm_client_config" "current" {}

resource "azurerm_resource_group" "contracts" {
  name     = "rg-contracts-dev"
  location = var.location
  tags     = { purpose = "learning" }
}

resource "azurerm_storage_account" "contracts" {
  name                     = var.storage_name
  resource_group_name      = azurerm_resource_group.contracts.name
  location                 = azurerm_resource_group.contracts.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  min_tls_version          = "TLS1_2"

  # Every request must carry a Microsoft Entra identity.
  shared_access_key_enabled       = false
  allow_nested_items_to_be_public = false
  default_to_oauth_authentication = true

  blob_properties {
    delete_retention_policy {
      days = 7
    }
  }

  tags = azurerm_resource_group.contracts.tags
}

resource "azurerm_storage_container" "contracts" {
  name                  = "contracts"
  storage_account_id    = azurerm_storage_account.contracts.id
  container_access_type = "private"
}

# Access to the data, on this one account only.
resource "azurerm_role_assignment" "me" {
  scope                = azurerm_storage_account.contracts.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = data.azurerm_client_config.current.object_id
  principal_type       = "User"
}

output "storage_name" {
  value = azurerm_storage_account.contracts.name
}
