resource "random_string" "storage_suffix" {
  length  = 8
  special = false
  upper   = false
}
