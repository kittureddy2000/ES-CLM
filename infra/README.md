# GCP Infrastructure Setup Guide

All infrastructure is managed via **Terraform** in `infra/terraform/`.

## Prerequisites

- Google Cloud account with billing enabled
- `gcloud` CLI installed and authenticated
- Terraform >= 1.5 installed
- Two GCP projects (one for staging, one for production)

## Quick Start

### 1. Create GCP Projects & Terraform State Buckets

```bash
# Create projects
gcloud projects create es-clm-staging --name="ES-CLM Staging"
gcloud projects create es-clm-prod --name="ES-CLM Production"

# Enable billing on both projects (via Console or gcloud)

# Create Terraform state buckets
gcloud storage buckets create gs://es-clm-tf-state-staging --project=es-clm-staging --location=us-central1
gcloud storage buckets create gs://es-clm-tf-state-prod --project=es-clm-prod --location=us-central1
```

### 2. Update tfvars Files

Edit the project IDs in:
- `terraform/environments/staging.tfvars` — set `project_id`
- `terraform/environments/production.tfvars` — set `project_id`

### 3. Deploy Staging

```bash
cd infra/terraform

# Authenticate
gcloud auth application-default login

# Initialize with staging backend
terraform init \
  -backend-config="bucket=es-clm-tf-state-staging" \
  -backend-config="prefix=staging"

# Review plan
terraform plan -var-file=environments/staging.tfvars

# Apply
terraform apply -var-file=environments/staging.tfvars
```

### 4. Deploy Production

```bash
cd infra/terraform

# Re-initialize with production backend
terraform init -reconfigure \
  -backend-config="bucket=es-clm-tf-state-prod" \
  -backend-config="prefix=production"

# Review plan
terraform plan -var-file=environments/production.tfvars

# Apply
terraform apply -var-file=environments/production.tfvars
```

### 5. Configure GitHub Secrets

After `terraform apply`, the outputs will show the values needed for GitHub Actions:

```bash
terraform output github_secrets_summary
```

Configure these in GitHub repo → Settings → Secrets and variables → Actions:

#### Staging Secrets (from staging apply)
| Secret | Source |
|--------|--------|
| `GCP_PROJECT_ID_STAGING` | `terraform output -raw` → project_id |
| `WIF_PROVIDER_STAGING` | `terraform output -raw wif_provider` |
| `WIF_SERVICE_ACCOUNT_STAGING` | `terraform output -raw deployer_service_account` |
| `CLOUD_SQL_CONNECTION_STAGING` | `terraform output -raw cloud_sql_connection_name` |
| `GCS_BUCKET_STAGING` | `terraform output -raw storage_bucket` |
| `FRONTEND_URL_STAGING` | `terraform output -raw frontend_url` |
| `BACKEND_URL_STAGING` | `terraform output -raw backend_url` |
| `BACKEND_HOST_STAGING` | hostname from backend_url (without https://) |

#### Production Secrets (from production apply)
| Secret | Source |
|--------|--------|
| `GCP_PROJECT_ID_PROD` | `terraform output -raw` → project_id |
| `WIF_PROVIDER_PROD` | `terraform output -raw wif_provider` |
| `WIF_SERVICE_ACCOUNT_PROD` | `terraform output -raw deployer_service_account` |
| `CLOUD_SQL_CONNECTION_PROD` | `terraform output -raw cloud_sql_connection_name` |
| `GCS_BUCKET_PROD` | `terraform output -raw storage_bucket` |
| `FRONTEND_URL_PROD` | `terraform output -raw frontend_url` |
| `BACKEND_URL_PROD` | `terraform output -raw backend_url` |
| `BACKEND_HOST_PROD` | hostname from backend_url (without https://) |

## What Terraform Creates

| Resource | Service | Purpose |
|----------|---------|---------|
| `google_sql_database_instance` | Cloud SQL | PostgreSQL 15 with pgvector |
| `google_redis_instance` | Memorystore | Redis 7 for Celery broker |
| `google_storage_bucket` | Cloud Storage | Document uploads |
| `google_artifact_registry_repository` | Artifact Registry | Docker images |
| `google_secret_manager_secret` (x6) | Secret Manager | django_secret_key, db_password, db_user, db_name, db_host, redis_url |
| `google_vpc_access_connector` | VPC | Cloud Run → Memorystore connectivity |
| `google_cloud_run_v2_service` (x2) | Cloud Run | Backend (gunicorn) + Frontend (nginx) |
| `google_iam_workload_identity_pool` | IAM | GitHub Actions OIDC federation |
| `google_service_account` | IAM | Deployer SA for CI/CD |

## Branching & Deployment Strategy

```
main     → deploys to Production (deploy-production.yml)
staging  → deploys to Staging (deploy-staging.yml)

Feature workflow:
  feature/xyz → PR to staging → merge → auto-deploy staging
  staging     → PR to main    → merge → auto-deploy production
```

## CI/CD Pipeline (GitHub Actions)

| Workflow | Trigger | What it does |
|----------|---------|-------------|
| `ci.yml` | PR to main/staging | Run backend tests + frontend lint/build |
| `deploy-staging.yml` | Push to staging | Test → Build images → Migrate DB → Deploy to Cloud Run |
| `deploy-production.yml` | Push to main | Test → Build images → Migrate DB → Deploy to Cloud Run (with environment protection) |

## Cloud Run Services

| Service | Image | Port | Resources (staging / prod) |
|---------|-------|------|---------------------------|
| Backend | gunicorn + Django | 8080 | 512Mi 1CPU / 1Gi 2CPU |
| Frontend | nginx + React build | 8080 | 256Mi 1CPU / 256Mi 1CPU |

## Secrets Flow

1. **Terraform** creates secrets in Google Secret Manager with auto-generated strong passwords
2. **Cloud Run** backend loads secrets at startup via `GCP_PROJECT` env var → `access_secret_version()`
3. **GitHub Actions** uses Workload Identity Federation (no service account keys) → deploys to Cloud Run
4. **No secrets in code or GitHub Actions env** — all sensitive values in Secret Manager or GitHub Secrets
