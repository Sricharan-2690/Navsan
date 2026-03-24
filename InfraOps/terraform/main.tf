
provider "azurerm" {
  features {}
}

variable "env" {
  default = "dev"
}

resource "azurerm_resource_group" "rg" {
  name     = "rg-talentbridge-centralindia-${var.env}"
  location = "centralindia"
}

resource "azurerm_resource_group_template_deployment" "bicep" {
  name                = "talentbridge-deploy"
  resource_group_name = azurerm_resource_group.rg.name
  deployment_mode     = "Incremental"

  template_content   = file("../bicep/main.json")
  parameters_content = file("../bicep/params/${var.env}.json")
}
