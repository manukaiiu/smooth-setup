<!-- template-version: 1.3.0 -->
<!-- template-source: project-hub/_meta/templates/project-root/CONTEXT.md -->

# Project Context: smooth-setup

## Quick Facts

- **Client/Owner:** project-hub system
- **Stack:** TypeScript, Node.js
- **Status:** Active
- **Main Instance:** `7-artifacts/main/smooth-setup/`

## Description

**smooth-setup** is the project scaffolding tool for project-hub. It provides:

- Project-root creation with proper folder structure
- Instance setup (cloning repos, configuring databases)
- Project-kits for project-specific templates
- Automation for common setup tasks

This project develops the smooth-setup tool. The artifact lives in `7-artifacts/main/smooth-setup/` and gets copied to `project-hub/coordination/smooth-setup/` for use.

## Agent Instructions

This project lives within **project-hub**, a centralized system for managing multiple projects.

### Important: Centralized Workflow System

The workflow system (`ai-workflow/`) is **shared and read-only** for projects:

- **Location:** `../../../ai-workflow/CORE.md` (relative to this file)
- **Do NOT write to ai-workflow/** - it's a shared resource across all projects
- **Project-specific data stays HERE** in this project-root folder

### Where Things Live

| What | Where | Writable? |
|------|-------|-----------|
| Workflow methodology | `../../../ai-workflow/` | NO (read-only) |
| Project knowledge | `2-knowledge/` | YES |
| Work items & context | `5-work/` | YES |
| Concepts & designs | `1-concepts/` | YES |
| Running code | `7-artifacts/main/smooth-setup/` | YES |
| Automation | `6-automation/` | YES |

### Getting Started

1. **Read the workflow system:** `../../../ai-workflow/CORE.md`
2. **Read this file completely** for project-specific context
3. **Check active work:** `5-work/` for ongoing tasks
4. **Check knowledge base:** `2-knowledge/` for architecture and decisions

### Key Files to Know

| File | Purpose |
|------|---------|
| `2-knowledge/architecture.md` | System architecture overview |
| `7-artifacts/main/smooth-setup/src/` | Source code |
| `7-artifacts/main/smooth-setup/project-kits/` | Project templates |
| `5-work/` | Current work items (check for active tasks) |

## Current Focus

**Current priority:** Maintenance and folder rename migration (6-instances → 7-artifacts)

**Recent context:** v1.2.0 released with folder rename support. smooth-setup now checks `7-artifacts/` first, falls back to `6-instances/` with deprecation warning.

## Folder Structure

```
smooth-setup-root/
├── CONTEXT.md          ← You are here
├── AI-AGENT-ORIENTATION.md
├── STATUS.md
├── CHANGELOG.md
├── 1-concepts/         ← Finalized designs
├── 2-knowledge/        ← Project knowledge base
├── 3-inbox/            ← Incoming items (bugs, ideas)
├── 4-workplans/        ← Approved work plans
├── 5-work/             ← Active work items
├── 6-automation/       ← Release, workflows, config
│   └── release.yaml
└── 7-artifacts/        ← Project outputs
    └── main/
        └── smooth-setup/   ← THE ARTIFACT
            ├── README.md
            ├── package.json
            ├── src/
            ├── project-kits/
            └── ...
```

## Links

- **Repository:** This folder IS the repository
- **Artifact:** `7-artifacts/main/smooth-setup/`
- **Installed version:** `../../../coordination/smooth-setup/`
- **Project-hub docs:** `../../../README.md`
