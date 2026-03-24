
/*
  Container Apps Environment
  - MUST be connected to Log Analytics
*/
param name string
param location string
param logAnalyticsId string
param tags object

resource env 'Microsoft.App/managedEnvironments@2023-05-01' = {
  name: name
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: reference(logAnalyticsId, '2022-10-01').customerId
        sharedKey: listKeys(logAnalyticsId, '2022-10-01').primarySharedKey
      }
    }
  }
  tags: tags
}

output envId string = env.id
