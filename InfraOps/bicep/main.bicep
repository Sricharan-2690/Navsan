
/*
  MAIN ORCHESTRATION FILE
*/
param env string
param location string
param projectName string
param tags object
param vnetResourceGroup string
param vnetName string
param postgresAdminUser string
@secure()
param postgresAdminPassword string

var prefix = '${projectName}-${env}'

// Reference existing VNet subnets (pre-provisioned, see InfraOps README)
var backendSubnetId = resourceId(vnetResourceGroup, 'Microsoft.Network/virtualNetworks/subnets', vnetName, 'snet-backend-${env}')
var databaseSubnetId = resourceId(vnetResourceGroup, 'Microsoft.Network/virtualNetworks/subnets', vnetName, 'snet-database-${env}')
var vnetId = resourceId(vnetResourceGroup, 'Microsoft.Network/virtualNetworks', vnetName)

module log './modules/logAnalytics.bicep' = {
  name: 'log'
  params: {
    name: 'log-${prefix}'
    location: location
    env: env
    tags: tags
  }
}

module acaEnv './modules/containerAppsEnv.bicep' = {
  name: 'acaEnv'
  params: {
    name: 'aca-env-${prefix}'
    location: location
    logAnalyticsId: log.outputs.workspaceId
    infrastructureSubnetId: backendSubnetId
    tags: tags
  }
}

module acr './modules/containerRegistry.bicep' = {
  name: 'acr'
  params: {
    name: toLower('tbtalentbridge${env}acr01')
    location: location
    env: env
    tags: tags
  }
}

module api './modules/containerApp.bicep' = {
  name: 'api'
  params: {
    name: 'api-${prefix}'
    location: location
    envId: acaEnv.outputs.envId
    image: 'nginx'
    env: env
    tags: tags
  }
}

module ai './modules/containerApp.bicep' = {
  name: 'ai'
  params: {
    name: 'ai-${prefix}'
    location: location
    envId: acaEnv.outputs.envId
    image: 'python:3.11'
    env: env
    externalIngress: false
    tags: tags
  }
}

module frontend './modules/staticWebApp.bicep' = {
  name: 'frontend'
  params: {
    name: 'swa-${prefix}'
    location: 'eastasia'         // Static Web Apps not available in centralindia
    env: env
    tags: tags
  }
}

module postgres './modules/postgres.bicep' = {
  name: 'postgres'
  params: {
    name: 'tb-db-${env}-pg-01'
    location: location
    adminUser: postgresAdminUser
    adminPassword: postgresAdminPassword
    env: env
    delegatedSubnetId: databaseSubnetId
    vnetId: vnetId
    tags: tags
  }
}

module redis './modules/redis.bicep' = {
  name: 'redis'
  params: {
    name: 'tb-cache-${env}-redis-01'
    location: location
    env: env
    tags: tags
  }
}

module kv './modules/keyvault.bicep' = {
  name: 'kv'
  params: {
    name: 'tb-sec-${env}-kv-01'
    location: location
    tags: tags
  }
}

module storage './modules/storage.bicep' = {
  name: 'storage'
  params: {
    name: toLower('tbstore${env}01')
    location: location
    tags: tags
  }
}
