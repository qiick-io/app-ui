variable "APP_VERSION" {
  default = "local"
}

group "default" {
  targets = ["app"]
}

target "app" {
  context = "."
  dockerfile = "Dockerfile"
  target = "production"
  tags = ["ghcr.io/qiick-io/__PRODUCT_REPOSITORY__:${APP_VERSION}"]
  platforms = ["linux/amd64", "linux/arm64"]
}
