# Changelog: smooth-setup

Notable milestones and completions for this project.

---

## [1.2.0] - 2026-01-23

### Changed
- Renamed project folder `6-instances` → `7-artifacts` throughout source code and documentation
- Added backwards compatibility: smooth-setup checks for `7-artifacts/` first, falls back to `6-instances/` with deprecation warning
- Renamed own project structure to use `7-artifacts/`

---

## [1.1.0] - 2026-01-20

### Added
- `setup:workspace` command for regenerating workspace files on existing instances
- `--workpackages` flag for project-root setup (creates scoped folders and WORKPACKAGES.md)
- Source repo auto-detection in workspace generation (looks for `.git` or `package.json`)
- Interactive work packages prompt during project creation

### Changed
- Workspace files now include `📁 project-context` folder pointing to `../..`
- Workspace files include proper `files.exclude` and `search.exclude` settings
- README updated with workspace and work packages documentation

---

## [1.0.0] - 2026-01-20

### Added
- Interactive project selection/creation flow
- Project registration in PROJECTS.md
- Port allocation in PORTS.json
- Project-root creation from templates
- Dev-instance creation with database variant support
- Workspace file generation
- Git cloning with logging
- npm install for sub-projects

### Changed
- Restructured to proper project-root format (roadmap 007)
- Artifact now lives in `6-instances/main/smooth-setup/`
- Development tracked in project-root numbered folders

---

## [0.x] - Prior Development

- Initial smooth-setup development in `coordination/smooth-setup/`
- Basic project and instance setup functionality
- Project-kits system

---

*See [STATUS.md](STATUS.md) for current work in progress.*
