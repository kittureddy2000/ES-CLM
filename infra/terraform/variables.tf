variable "project_id" {
  description = "GCP project ID"
  type        = string
}

variable "region" {
  description = "GCP region"
  type        = string
  default     = "us-central1"
}

variable "environment" {
  description = "Environment name (staging or production)"
  type        = string
  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "Environment must be 'staging' or 'production'."
  }
}

variable "github_repo" {
  description = "GitHub repository in format 'owner/repo'"
  type        = string
  default     = "kittureddy2000/ES-CLM"
}

# Cloud SQL
variable "db_tier" {
  description = "Cloud SQL machine tier"
  type        = string
  default     = "db-f1-micro"
}

variable "db_name" {
  description = "Database name"
  type        = string
  default     = "es_clm_db"
}

variable "db_user" {
  description = "Database user"
  type        = string
  default     = "es_user"
}

# Cloud Run
variable "backend_cpu" {
  description = "Backend Cloud Run CPU"
  type        = string
  default     = "1"
}

variable "backend_memory" {
  description = "Backend Cloud Run memory"
  type        = string
  default     = "512Mi"
}

variable "backend_min_instances" {
  description = "Backend minimum instances"
  type        = number
  default     = 0
}

variable "backend_max_instances" {
  description = "Backend maximum instances"
  type        = number
  default     = 3
}

variable "frontend_min_instances" {
  description = "Frontend minimum instances"
  type        = number
  default     = 0
}

variable "frontend_max_instances" {
  description = "Frontend maximum instances"
  type        = number
  default     = 3
}

# Redis
variable "redis_tier" {
  description = "Memorystore Redis tier"
  type        = string
  default     = "BASIC"
}

variable "redis_memory_size_gb" {
  description = "Redis memory size in GB"
  type        = number
  default     = 1
}
