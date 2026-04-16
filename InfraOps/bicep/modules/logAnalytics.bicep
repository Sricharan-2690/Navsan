
/*
  Log Analytics Workspace
  - Required for Azure Container Apps (ACA)
  - Centralized logging for all services
*/
param name string
param location string
param env string
param tags object

resource workspace 'Microsoft.OperationalInsights/workspaces@2022-10-01' = {
  name: name
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: env == 'prod' ? 90 : 30
  }
  tags: tags
}

output workspaceId string = workspace.id
output customerId string = workspace.properties.customerId
