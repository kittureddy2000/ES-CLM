output "backend_url" {
  description = "Backend Cloud Run service URL"
  value       = google_cloud_run_v2_service.backend.uri
}

output "frontend_url" {
  description = "Frontend Cloud Run service URL"
  value       = google_cloud_run_v2_service.frontend.uri
}

output "cloud_sql_connection_name" {
  description = "Cloud SQL connection name for Cloud Run"
  value       = google_sql_database_instance.postgres.connection_name
}

output "cloud_sql_ip" {
  description = "Cloud SQL public IP"
  value       = google_sql_database_instance.postgres.public_ip_address
}

output "redis_host" {
  description = "Memorystore Redis host"
  value       = google_redis_instance.cache.host
}

output "storage_bucket" {
  description = "GCS bucket name for documents"
  value       = google_storage_bucket.documents.name
}

output "artifact_registry" {
  description = "Artifact Registry repository path"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.docker.repository_id}"
}

output "wif_provider" {
  description = "Workload Identity Federation provider (for GitHub Secrets)"
  value       = google_iam_workload_identity_pool_provider.github.name
}

output "deployer_service_account" {
  description = "GitHub Actions deployer service account email (for GitHub Secrets)"
  value       = google_service_account.github_deployer.email
}

output "github_secrets_summary" {
  description = "Values to configure in GitHub repository secrets"
  value = {
    GCP_PROJECT_ID          = var.project_id
    WIF_PROVIDER            = google_iam_workload_identity_pool_provider.github.name
    WIF_SERVICE_ACCOUNT     = google_service_account.github_deployer.email
    CLOUD_SQL_CONNECTION    = google_sql_database_instance.postgres.connection_name
    GCS_BUCKET              = google_storage_bucket.documents.name
    BACKEND_URL             = google_cloud_run_v2_service.backend.uri
    FRONTEND_URL            = google_cloud_run_v2_service.frontend.uri
  }
}
