resource "random_string" "storage_suffix" {
  length  = 8
  special = false
  upper   = false
}

locals {
  frontend_app_name = "learningassistant-frontend"
  backend_app_name  = "learningassistant-backend"
}
