
/*
  Azure Static Web App
  - Hosts React frontend
*/
param name string
param location string
param env string
param tags object

var sku = env == 'prod' ? 'Standard' : 'Free'

resource swa 'Microsoft.Web/staticSites@2022-09-01' = {
  name: name
  location: location
  sku: {
    name: sku
    tier: sku
  }
  properties: {}
  tags: tags
}
