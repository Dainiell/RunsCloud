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
}

variable "alert_email" {
  description = "The person who gets the cost emails. Never commit this value."
  type        = string
  sensitive   = true
}

variable "start_date" {
  description = "First day of the current month, for example 2026-12-01T00:00:00Z."
  type        = string
}

data "azurerm_subscription" "current" {}

# A budget sends emails. It does not stop spending.
resource "azurerm_consumption_budget_subscription" "learning" {
  name            = "budget-learning-terraform"
  subscription_id = data.azurerm_subscription.current.id
  amount          = 10
  time_grain      = "Monthly"

  time_period {
    start_date = var.start_date
  }

  dynamic "notification" {
    for_each = toset([50, 80, 100])

    content {
      enabled        = true
      operator       = "GreaterThanOrEqualTo"
      threshold      = notification.value
      threshold_type = "Actual"
      contact_emails = [var.alert_email]
    }
  }

  notification {
    enabled        = true
    operator       = "GreaterThanOrEqualTo"
    threshold      = 100
    threshold_type = "Forecasted"
    contact_emails = [var.alert_email]
  }
}
