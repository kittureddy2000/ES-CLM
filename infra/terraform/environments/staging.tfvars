# Staging Environment
environment = "staging"
project_id  = "REPLACE_WITH_STAGING_PROJECT_ID"
region      = "us-central1"
github_repo = "kittureddy2000/ES-CLM"

# Cloud SQL — smaller for staging
db_tier = "db-f1-micro"
db_name = "es_clm_db"
db_user = "es_user"

# Cloud Run — lower resources for staging
backend_cpu           = "1"
backend_memory        = "512Mi"
backend_min_instances = 0
backend_max_instances = 3

frontend_min_instances = 0
frontend_max_instances = 2

# Redis
redis_tier           = "BASIC"
redis_memory_size_gb = 1
