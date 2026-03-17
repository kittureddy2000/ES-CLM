# Production Environment
environment = "production"
project_id  = "REPLACE_WITH_PROD_PROJECT_ID"
region      = "us-central1"
github_repo = "kittureddy2000/ES-CLM"

# Cloud SQL — larger for production
db_tier = "db-custom-2-4096"
db_name = "es_clm_db"
db_user = "es_user"

# Cloud Run — higher resources for production
backend_cpu           = "2"
backend_memory        = "1Gi"
backend_min_instances = 1
backend_max_instances = 10

frontend_min_instances = 0
frontend_max_instances = 5

# Redis
redis_tier           = "BASIC"
redis_memory_size_gb = 2
