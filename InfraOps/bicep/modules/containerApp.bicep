
/*
  Generic Container App (Node API / Python AI)
  - Includes environment-based scaling
*/
param name string
param location string
param envId string
param image string
param env string
param externalIngress bool = true
param tags object

var minReplicas = env == 'prod' ? 2 : 0
var maxReplicas = env == 'prod' ? 10 : 3

resource app 'Microsoft.App/containerApps@2023-05-01' = {
  name: name
  location: location
  properties: {
    managedEnvironmentId: envId
    configuration: {
      ingress: {
        external: externalIngress
        targetPort: 80
      }
    }
    template: {
      containers: [
        {
          name: name
          image: image
          resources: {
            cpu: env == 'prod' ? json('1') : json('0.5')
            memory: env == 'prod' ? '2Gi' : '1Gi'
          }
        }
      ]
      scale: {
        minReplicas: minReplicas
        maxReplicas: maxReplicas
      }
    }
  }
  tags: tags
}
