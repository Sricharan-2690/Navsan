
/*
  Azure PostgreSQL Flexible Server
  - Env-based sizing
*/
param name string
param location string
param adminUser string
param adminPassword string
param env string
param tags object

var sku = env == 'prod' ? 'Standard_D4s_v3' : 'Standard_B2s'

resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2023-03-01-preview' = {
  name: name
  location: location
  properties: {
    administratorLogin: adminUser
    administratorLoginPassword: adminPassword
    version: '14'
    storage: {
      storageSizeGB: env == 'prod' ? 256 : 64
    }
  }
  sku: {
    name: sku
    tier: 'GeneralPurpose'
  }
  tags: tags
}
