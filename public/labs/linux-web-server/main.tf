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

  resource_providers_to_register = ["Microsoft.Network", "Microsoft.Compute"]
}

variable "location" {
  type    = string
  default = "southeastasia"
}

variable "my_ip" {
  description = "Your public IPv4 address. Only this address may use SSH."
  type        = string

  validation {
    condition     = can(cidrhost("${var.my_ip}/32", 0))
    error_message = "Use an IPv4 address such as 203.0.113.10."
  }
}

variable "ssh_public_key_path" {
  type    = string
  default = "~/.ssh/id_rsa.pub"
}

resource "azurerm_resource_group" "status" {
  name     = "rg-status-dev"
  location = var.location
  tags     = { purpose = "learning" }
}

resource "azurerm_virtual_network" "status" {
  name                = "vnet-status"
  resource_group_name = azurerm_resource_group.status.name
  location            = azurerm_resource_group.status.location
  address_space       = ["10.20.0.0/16"]
}

resource "azurerm_subnet" "web" {
  name                 = "snet-web"
  resource_group_name  = azurerm_resource_group.status.name
  virtual_network_name = azurerm_virtual_network.status.name
  address_prefixes     = ["10.20.1.0/24"]

  # The server leaves through its own public address.
  default_outbound_access_enabled = false
}

resource "azurerm_network_security_group" "web" {
  name                = "nsg-web"
  resource_group_name = azurerm_resource_group.status.name
  location            = azurerm_resource_group.status.location

  security_rule {
    name                       = "allow-ssh-from-me"
    priority                   = 300
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "22"
    source_address_prefix      = "${var.my_ip}/32"
    destination_address_prefix = "*"
  }

  security_rule {
    name                       = "allow-http"
    priority                   = 310
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "80"
    source_address_prefix      = "Internet"
    destination_address_prefix = "*"
  }
}

resource "azurerm_subnet_network_security_group_association" "web" {
  subnet_id                 = azurerm_subnet.web.id
  network_security_group_id = azurerm_network_security_group.web.id
}

resource "azurerm_public_ip" "web" {
  name                = "pip-status"
  resource_group_name = azurerm_resource_group.status.name
  location            = azurerm_resource_group.status.location
  allocation_method   = "Static"
  sku                 = "Standard"
}

resource "azurerm_network_interface" "web" {
  name                = "nic-status"
  resource_group_name = azurerm_resource_group.status.name
  location            = azurerm_resource_group.status.location

  ip_configuration {
    name                          = "web"
    subnet_id                     = azurerm_subnet.web.id
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = azurerm_public_ip.web.id
  }
}

resource "azurerm_linux_virtual_machine" "status" {
  name                  = "vm-status"
  resource_group_name   = azurerm_resource_group.status.name
  location              = azurerm_resource_group.status.location
  size                  = "Standard_B2ats_v2"
  admin_username        = "azureuser"
  network_interface_ids = [azurerm_network_interface.web.id]
  custom_data           = filebase64("${path.module}/cloud-init.yaml")
  tags                  = azurerm_resource_group.status.tags

  admin_ssh_key {
    username   = "azureuser"
    public_key = file(pathexpand(var.ssh_public_key_path))
  }

  os_disk {
    caching              = "ReadWrite"
    storage_account_type = "StandardSSD_LRS"
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "ubuntu-24_04-lts"
    sku       = "server"
    version   = "latest"
  }

  # Never start the server before the firewall rules are attached.
  depends_on = [azurerm_subnet_network_security_group_association.web]
}

output "page" {
  value = "http://${azurerm_public_ip.web.ip_address}"
}
