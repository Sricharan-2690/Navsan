
/*
  Azure PostgreSQL Flexible Server
  - Env-based sizing
  - VNet integration via delegated subnet
  - Private DNS zone for VNet name resolution
*/
param name string
param location string
param adminUser string
@secure()
param adminPassword string
param env string
param delegatedSubnetId string
param vnetId string
param tags object

var sku = env == 'prod' ? 'Standard_D4s_v3' : 'Standard_B1ms'
var tier = env == 'prod' ? 'GeneralPurpose' : 'Burstable'

resource privateDnsZone 'Microsoft.Network/privateDnsZones@2020-06-01' = {
  name: '${name}.private.postgres.database.azure.com'
  location: 'global'
  tags: tags
}

resource privateDnsZoneLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2020-06-01' = {
  name: '${name}-vnet-link'
  parent: privateDnsZone
  location: 'global'
  properties: {
    virtualNetwork: { id: vnetId }
    registrationEnabled: false
  }
}

resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2023-03-01-preview' = {
  name: name
  location: location
  dependsOn: [privateDnsZoneLink]
  properties: {
    administratorLogin: adminUser
    administratorLoginPassword: adminPassword
    version: '16'
    storage: {
      storageSizeGB: env == 'prod' ? 256 : 64
    }
    network: {
      delegatedSubnetResourceId: delegatedSubnetId
      privateDnsZoneArmResourceId: privateDnsZone.id
    }
  }
  sku: {
    name: sku
    tier: tier
  }
  tags: tags
}
