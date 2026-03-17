locals {
  env_suffix = var.environment == "production" ? "" : "-${var.environment}"
  services = {
    backend  = "es-clm-backend${local.env_suffix}"
    frontend = "es-clm-frontend${local.env_suffix}"
  }
}

# ------------------------------------------------------------------
# Enable Required APIs
# ------------------------------------------------------------------
resource "google_project_service" "apis" {
  for_each = toset([
    "run.googleapis.com",
    "sqladmin.googleapis.com",
    "secretmanager.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "redis.googleapis.com",
    "storage.googleapis.com",
    "aiplatform.googleapis.com",
    "vision.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "vpcaccess.googleapis.com",
    "compute.googleapis.com",
  ])

  service            = each.value
  disable_on_destroy = false
}

# ------------------------------------------------------------------
# Artifact Registry
# ------------------------------------------------------------------
resource "google_artifact_registry_repository" "docker" {
  location      = var.region
  repository_id = "es-clm"
  format        = "DOCKER"
  description   = "ES-CLM Docker images (${var.environment})"

  depends_on = [google_project_service.apis]
}

# ------------------------------------------------------------------
# Cloud SQL (PostgreSQL 15)
# ------------------------------------------------------------------
resource "random_password" "db_password" {
  length  = 32
  special = true
}

resource "google_sql_database_instance" "postgres" {
  name             = "es-clm-db${local.env_suffix}"
  database_version = "POSTGRES_15"
  region           = var.region

  settings {
    tier              = var.db_tier
    availability_type = var.environment == "production" ? "REGIONAL" : "ZONAL"
    disk_size         = 10
    disk_autoresize   = true

    database_flags {
      name  = "cloudsql.enable_pgvector"
      value = "on"
    }

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = var.environment == "production"
      start_time                     = "03:00"
    }

    ip_configuration {
      ipv4_enabled = true
    }

    insights_config {
      query_insights_enabled = var.environment == "production"
    }
  }

  deletion_protection = var.environment == "production"

  depends_on = [google_project_service.apis]
}

resource "google_sql_database" "app_db" {
  name     = var.db_name
  instance = google_sql_database_instance.postgres.name
}

resource "google_sql_user" "app_user" {
  name     = var.db_user
  instance = google_sql_database_instance.postgres.name
  password = random_password.db_password.result
}

# ------------------------------------------------------------------
# Memorystore for Redis
# ------------------------------------------------------------------
resource "google_redis_instance" "cache" {
  name           = "es-clm-redis${local.env_suffix}"
  tier           = var.redis_tier
  memory_size_gb = var.redis_memory_size_gb
  region         = var.region
  redis_version  = "REDIS_7_0"

  depends_on = [google_project_service.apis]
}

# ------------------------------------------------------------------
# VPC Connector (Cloud Run → Memorystore)
# ------------------------------------------------------------------
resource "google_vpc_access_connector" "connector" {
  name          = "es-clm-vpc${local.env_suffix}"
  region        = var.region
  ip_cidr_range = var.environment == "production" ? "10.8.0.0/28" : "10.9.0.0/28"
  network       = "default"

  depends_on = [google_project_service.apis]
}

# ------------------------------------------------------------------
# Cloud Storage (document uploads)
# ------------------------------------------------------------------
resource "google_storage_bucket" "documents" {
  name     = "es-clm-documents-${var.project_id}"
  location = var.region

  uniform_bucket_level_access = true

  versioning {
    enabled = var.environment == "production"
  }

  lifecycle_rule {
    condition {
      age = 365
    }
    action {
      type          = "SetStorageClass"
      storage_class = "NEARLINE"
    }
  }
}

# ------------------------------------------------------------------
# Secret Manager
# ------------------------------------------------------------------
resource "google_secret_manager_secret" "django_secret_key" {
  secret_id = "django_secret_key"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "random_password" "django_secret" {
  length  = 50
  special = true
}

resource "google_secret_manager_secret_version" "django_secret_key" {
  secret      = google_secret_manager_secret.django_secret_key.id
  secret_data = random_password.django_secret.result
}

resource "google_secret_manager_secret" "db_password" {
  secret_id = "db_password"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "db_password" {
  secret      = google_secret_manager_secret.db_password.id
  secret_data = random_password.db_password.result
}

resource "google_secret_manager_secret" "db_user" {
  secret_id = "db_user"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "db_user" {
  secret      = google_secret_manager_secret.db_user.id
  secret_data = var.db_user
}

resource "google_secret_manager_secret" "db_name" {
  secret_id = "db_name"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "db_name" {
  secret      = google_secret_manager_secret.db_name.id
  secret_data = var.db_name
}

resource "google_secret_manager_secret" "db_host" {
  secret_id = "db_host"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "db_host" {
  secret      = google_secret_manager_secret.db_host.id
  secret_data = "/cloudsql/${google_sql_database_instance.postgres.connection_name}"
}

resource "google_secret_manager_secret" "redis_url" {
  secret_id = "redis_url"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "redis_url" {
  secret      = google_secret_manager_secret.redis_url.id
  secret_data = "redis://${google_redis_instance.cache.host}:${google_redis_instance.cache.port}/0"
}

# Grant Cloud Run default SA access to all secrets
data "google_project" "current" {}

locals {
  cloud_run_sa = "${data.google_project.current.number}-compute@developer.gserviceaccount.com"
  secret_ids = [
    google_secret_manager_secret.django_secret_key.secret_id,
    google_secret_manager_secret.db_password.secret_id,
    google_secret_manager_secret.db_user.secret_id,
    google_secret_manager_secret.db_name.secret_id,
    google_secret_manager_secret.db_host.secret_id,
    google_secret_manager_secret.redis_url.secret_id,
  ]
}

resource "google_secret_manager_secret_iam_member" "cloud_run_access" {
  for_each  = toset(local.secret_ids)
  secret_id = each.value
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${local.cloud_run_sa}"
}

# ------------------------------------------------------------------
# Workload Identity Federation (GitHub Actions)
# ------------------------------------------------------------------
resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "github"
  display_name              = "GitHub Actions"

  depends_on = [google_project_service.apis]
}

resource "google_iam_workload_identity_pool_provider" "github" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-provider"
  display_name                       = "GitHub"

  attribute_mapping = {
    "google.subject"       = "assertion.sub"
    "attribute.repository" = "assertion.repository"
  }

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

# Service account for GitHub Actions deployments
resource "google_service_account" "github_deployer" {
  account_id   = "github-deployer"
  display_name = "GitHub Actions Deployer"
}

# IAM roles for the deployer service account
resource "google_project_iam_member" "deployer_roles" {
  for_each = toset([
    "roles/run.admin",
    "roles/artifactregistry.writer",
    "roles/iam.serviceAccountUser",
    "roles/cloudsql.client",
    "roles/storage.admin",
    "roles/secretmanager.secretAccessor",
  ])

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.github_deployer.email}"
}

# Allow GitHub repo to impersonate the service account
resource "google_service_account_iam_member" "github_wif" {
  service_account_id = google_service_account.github_deployer.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository/${var.github_repo}"
}

# ------------------------------------------------------------------
# Cloud Run Services (initial placeholder — deployed via CI/CD)
# ------------------------------------------------------------------
resource "google_cloud_run_v2_service" "backend" {
  name     = local.services.backend
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    scaling {
      min_instance_count = var.backend_min_instances
      max_instance_count = var.backend_max_instances
    }

    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.postgres.connection_name]
      }
    }

    vpc_access {
      connector = google_vpc_access_connector.connector.id
      egress    = "PRIVATE_RANGES_ONLY"
    }

    containers {
      # Placeholder image — replaced by CI/CD pipeline
      image = "us-docker.pkg.dev/cloudrun/container/hello"

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = var.backend_cpu
          memory = var.backend_memory
        }
      }

      env {
        name  = "GCP_PROJECT"
        value = var.project_id
      }
      env {
        name  = "DJANGO_SETTINGS_MODULE"
        value = "config.settings"
      }
      env {
        name  = "ENVIRONMENT"
        value = var.environment
      }
      env {
        name  = "DEBUG"
        value = "False"
      }
      env {
        name  = "CLOUD_SQL_CONNECTION_NAME"
        value = google_sql_database_instance.postgres.connection_name
      }
      env {
        name  = "USE_GCS"
        value = "True"
      }
      env {
        name  = "GS_BUCKET_NAME"
        value = google_storage_bucket.documents.name
      }
      env {
        name  = "ALLOWED_HOSTS"
        value = "*"
      }

      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }
    }
  }

  depends_on = [google_project_service.apis]
}

# Allow unauthenticated access to backend
resource "google_cloud_run_v2_service_iam_member" "backend_public" {
  name     = google_cloud_run_v2_service.backend.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service" "frontend" {
  name     = local.services.frontend
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    scaling {
      min_instance_count = var.frontend_min_instances
      max_instance_count = var.frontend_max_instances
    }

    containers {
      # Placeholder image — replaced by CI/CD pipeline
      image = "us-docker.pkg.dev/cloudrun/container/hello"

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "256Mi"
        }
      }
    }
  }

  depends_on = [google_project_service.apis]
}

# Allow unauthenticated access to frontend
resource "google_cloud_run_v2_service_iam_member" "frontend_public" {
  name     = google_cloud_run_v2_service.frontend.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# ------------------------------------------------------------------
# Grant Cloud Run SA access to Cloud Storage bucket
# ------------------------------------------------------------------
resource "google_storage_bucket_iam_member" "cloud_run_storage" {
  bucket = google_storage_bucket.documents.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${local.cloud_run_sa}"
}
