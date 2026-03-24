
/*
  MAIN ORCHESTRATION FILE
*/
param env string
param location string
param projectName string
param tags object

var prefix = '${projectName}-${env}'

module log './modules/logAnalytics.bicep' = {
  name: 'log'
  params: {
    name: 'log-${prefix}'
    location: location
    tags: tags
  }
}

module acaEnv './modules/containerAppsEnv.bicep' = {
  name: 'acaEnv'
  params: {
    name: 'aca-env-${prefix}'
    location: location
    logAnalyticsId: log.outputs.workspaceId
    tags: tags
  }
}

module api './modules/containerApp.bicep' = {
  name: 'api'
  params: {
    name: 'api-${prefix}'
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
    envId: acaEnv.outputs.envId
    image: 'python:3.11'
    env: env
    tags: tags
  }
}

module frontend './modules/staticWebApp.bicep' = {
  name: 'frontend'
  params: {
    name: 'swa-${prefix}'
    location: location
    env: env
    tags: tags
  }
}
