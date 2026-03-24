
# TalentBridge Enterprise Infrastructure

## Features
- Azure Container Apps (API + AI)
- Log Analytics (required for ACA)
- Static Web Apps
- PostgreSQL, Redis, Storage, KeyVault
- Environment-based scaling (DEV/UAT/PROD)
- Terraform + Bicep integration

## Deploy

### Terraform
terraform init
terraform apply -var="env=dev"

### Bicep
az deployment group create \
  --resource-group rg-talentbridge-centralindia-dev \
  --template-file bicep/main.bicep \
  --parameters @bicep/params/dev.json
