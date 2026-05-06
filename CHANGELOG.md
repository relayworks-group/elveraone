# Changelog

All notable changes to the Elvera platform will be documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

- **`0.x.x`** — pre-launch development
- **`1.0.0`** — production launch
- Post-launch: `MAJOR.MINOR.PATCH` (breaking.feature.fix)

---

## [0.1.0] - 2026-05-06

### Added

- Initial project scaffold: monorepo with npm workspaces
- API structure: Express modules with routes / controller / service / repository layers
- Web structure: React feature folders with shared components, hooks, layouts
- Shared package: zod schemas and helpers
- Infrastructure: Docker Compose for local MySQL, Redis, Mailhog
- Environment setup: local, staging, production with per-environment config
- CI/CD: GitHub Actions workflow placeholder
- Project documentation: README, CHANGELOG
