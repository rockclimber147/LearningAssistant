resource "random_string" "site_suffix" {
  length  = 8
  special = false
  upper   = false
}
