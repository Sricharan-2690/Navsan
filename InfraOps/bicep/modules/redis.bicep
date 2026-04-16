
/*
  Azure Redis Cache
*/
param name string
param location string
param env string
param tags object

var sku = env == 'prod' ? 'Standard' : 'Basic'

resource redis 'Microsoft.Cache/Redis@2023-08-01' = {
  name: name
  location: location
  properties: {
    sku: {
      name: sku
      family: 'C'
      capacity: env == 'prod' ? 2 : 0
    }
    redisVersion: '6'
    enableNonSslPort: false
    minimumTlsVersion: '1.2'
    publicNetworkAccess: 'Enabled'  // Standard SKU has no private endpoint support; secure via TLS + auth
  }
  tags: tags
}
