
/*
  Azure Redis Cache
*/
param name string
param location string
param env string
param tags object

var sku = env == 'prod' ? 'Premium' : 'Basic'

resource redis 'Microsoft.Cache/Redis@2023-08-01' = {
  name: name
  location: location
  properties: {
    sku: {
      name: sku
      family: env == 'prod' ? 'P' : 'C'
      capacity: env == 'prod' ? 2 : 0
    }
    enableNonSslPort: false
    minimumTlsVersion: '1.2'
    publicNetworkAccess: env == 'prod' ? 'Disabled' : 'Enabled'
  }
  tags: tags
}
