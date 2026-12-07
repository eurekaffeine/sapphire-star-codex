# Design

GitHub Actions builds the production site on `china-version` and publishes the
validated output on `china-dist`. When the owner requests a deployment, a one-time
Cloud Assistant invocation as `deploy` switches the requested site's Nginx release
symlink to the verified artifact. Use the production origin, a per-site lock, an atomic switch and a
local HTTPS health check. Keep the previous release available for rollback.
