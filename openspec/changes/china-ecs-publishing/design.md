# Design

GitHub Actions builds the production site on `china-version` and publishes the
validated output on `china-dist`. A fixed Cloud Assistant command running as
`deploy` reconciles that public branch with the site's existing Nginx release
symlink. Use the production origin, a per-site lock, an atomic switch and a
local HTTPS health check. Keep the previous release available for rollback.
