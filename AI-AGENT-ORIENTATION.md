<!-- template-version: 1.5.0 -->
<!-- template-source: project-hub/_meta/templates/project-root/AI-AGENT-ORIENTATION.md -->

# AI Agent Orientation

Welcome! This file tells you everything you need to know to work effectively in this project.

## Quick Start

1. **Read the workflow system:** `../../../ai-workflow/CORE.md` (methodology + `>>commands`)
2. **Read project context:** `CONTEXT.md` (in this folder)
3. **Check active work:** `5-work/` for ongoing tasks

## System Overview

This project lives within **project-hub**, a centralized structure for managing multiple projects with AI collaboration.

```
project-hub/
├── ai-workflow/          <- Shared workflow system (READ-ONLY)
│   └── CORE.md           <- Start here for methodology
├── coordination/         <- Cross-project coordination
│   ├── PROJECTS.md       <- List of all projects
│   └── PORTS.json        <- Port allocations
└── projects/
    └── <group>/
        └── <project>-root/   <- YOU ARE HERE
            ├── AI-AGENT-ORIENTATION.md  <- This file
            ├── CONTEXT.md               <- Project-specific context
            ├── 1-concepts/              <- Finalized designs
            ├── 2-knowledge/             <- Project knowledge base
            ├── 3-inbox/                 <- Incoming items
            ├── 4-workplans/             <- Approved work plans
            ├── 5-work/                  <- Active work items
            ├── 6-automation/             <- Release, workflows, config
            │   └── release.yaml
            └── 7-artifacts/             <- Project outputs
                └── <instance>/
                    ├── DB/
                    └── <source>/        <- Actual code repo
```

## Critical Rules

### 1. ai-workflow/ is READ-ONLY (with one exception)

The workflow system at `../../../ai-workflow/` is shared across ALL projects.

- **DO read** `ai-workflow/CORE.md` for methodology and protocols
- **DO NOT write** knowledge, work items, or project data to `ai-workflow/`

**Exception - Feedback:** You MAY write to `../../../ai-workflow/feedback/` to suggest improvements to the workflow system itself. This is the designated channel for agents across all projects to contribute feedback.

**Search tool note:** `ai-workflow/` is gitignored by project-hub. Search tools (grep/ripgrep) will not find content there when searching from the project-hub root. Always search within `ai-workflow/` directly, e.g., use path `../../../ai-workflow/`.

### 2. Project Data Stays Here

All project-specific information belongs in THIS project-root folder:

| What | Where | Notes |
|------|-------|-------|
| Knowledge & learnings | `2-knowledge/` | Architecture, decisions, domain info |
| Work items & context | `5-work/` | Active tasks with their own context |
| Concepts & designs | `1-concepts/` | Finalized specifications |
| Incoming items | `3-inbox/` | Bug reports, ideas, requirements |
| Work plans | `4-workplans/` | Approved implementation plans |
| Automation | `6-automation/` | Release targets, project workflows |

### 3. Source Code Lives in Artifacts

The actual code repository is in `7-artifacts/<instance>/<source>/`. This is typically a separate git repo.

## Command System

The workflow uses `>>command` triggers (e.g., `>>sync-template`, `>>start`, `>>backlog`). These are defined in `ai-workflow/CORE.md` and link to protocol files in `ai-workflow/protocols/`. Read CORE.md to see the full command table.

## Workspace Modes

This project supports different workspace configurations depending on the task:

### Context-Only Mode (project-root as workspace root)

Open the project-root folder directly. Best for:
- Documentation and planning work
- Knowledge management
- Work item organization

Paths like `7-artifacts/dev-1/<source>/` will work, but VSCode extensions (ESLint, TypeScript) may not function properly for source code.

### Combined Development Mode (*.code-workspace)

Open a workspace file like `dev-1.code-workspace`. Best for:
- Active development with source code changes
- When you need VSCode extensions to work (linting, type checking)
- When you need both context files AND source code searchable

The workspace includes:
- **📁 project-context**: The project-root folder (knowledge, work items, docs)
- **Source folders**: Individual modules from the instance (backend, frontend, etc.)

**Important for Combined Mode:**
- The project-context folder IS the project-root, so paths like `CONTEXT.md` work directly
- Source code is at the module level, not nested under 7-artifacts/
- Git operations on source code work naturally since each folder is a module root

If you're unsure which mode you're in, check if the workspace has multiple root folders.

## Your Workflow

1. **Start each session** by reading:
   - `../../../ai-workflow/CORE.md` (methodology)
   - `CONTEXT.md` (project specifics, current focus)
   - `5-work/` (any active work items)

2. **During work:**
   - Write knowledge to `2-knowledge/`
   - Track work in `5-work/`
   - Code changes go in `7-artifacts/<instance>/<source>/`
   - Update `INDEX.md` in 1-concepts/, 2-knowledge/, 3-inbox/ when adding/modifying files

3. **End of session:**
   - Update relevant knowledge files
   - Leave work items in a resumable state

## Key Files to Read

| Priority | File | Purpose |
|----------|------|---------|
| 1 | `../../../ai-workflow/CORE.md` | Workflow methodology, `>>command` system |
| 2 | `CONTEXT.md` | Project context & current focus |
| 3 | `2-knowledge/architecture.md` | System architecture |
| 4 | `5-work/` | Active work items |

## Understanding the Bigger Picture

This project is part of **project-hub**, a unified system for multi-project management with AI collaboration.

### Hub-Level Documentation

If you need to understand the overall system:

| File | Purpose |
|------|---------|
| `../../../README.md` | Project-hub overview, setup instructions, how to create projects |
| `../../../STRUCTURE.md` | Complete folder structure explanation, what's tracked by git |
| `../../../coordination/PROJECTS.md` | List of all projects in this hub |
| `../../../coordination/PORTS.json` | Port allocations (check before using ports!) |

### Key Concepts

- **project-hub** is a central place managing multiple projects
- **ai-workflow** provides shared methodology (read-only for projects)
- **coordination/** contains cross-project resources (ports, project list, workspaces)
- **projects/** contains all actual project work, grouped by owner/type
- Each **project-root** is self-contained with concepts, knowledge, work, and artifacts

### Detailed Specs (if needed)

For deep dives into design decisions, see the project-hub-root knowledge base:

| Topic | Location |
|-------|----------|
| Folder structure | `../../../projects/system/project-hub-root/2-knowledge/FOLDER-STRUCTURE.md` |
| Git topology | `../../../projects/system/project-hub-root/2-knowledge/GIT-TOPOLOGY.md` |
| Port allocation | `../../../projects/system/project-hub-root/2-knowledge/PORTS.md` |
| Design decisions | `../../../projects/system/project-hub-root/2-knowledge/DECISIONS.md` |
| System overview | `../../../projects/system/project-hub-root/2-knowledge/SYSTEM-OVERVIEW.md` |
| Concepts index | `../../../projects/system/project-hub-root/2-knowledge/CONCEPTS-INDEX.md` |

---

*Now proceed to read `../../../ai-workflow/CORE.md` and then `CONTEXT.md`.*
