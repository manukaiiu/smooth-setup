# AI Agent Orientation - Smooth Setup Project Kits

Welcome! This file tells you everything you need to know to work with project kits.

## Quick Start

1. **Understand the context:** This is part of `smooth-setup`, a CLI tool for creating dev instances
2. **Read the kit README:** `../README.md` explains kit structure and configuration
3. **Read smooth-setup README:** `../../README.md` explains the overall tool

## Where You Are

```
project-hub/
├── coordination/
│   ├── smooth-setup/             <- Smooth Setup tool
│   │   ├── README.md             <- Tool documentation
│   │   ├── src/                  <- Tool source code
│   │   └── project-kits/         <- YOU ARE HERE
│   │       ├── README.md         <- Kit structure documentation
│   │       ├── _example/         <- Example/template kits (public)
│   │       │   └── example-kit/
│   │       └── <group>/          <- Group-specific kits (often private repos)
│   │           └── <project>-kit/
│   ├── PORTS.json                <- Port allocations
│   └── PROJECTS.md               <- Project list
├── ai-workflow/                  <- Shared workflow system
└── projects/                     <- Actual project work
    └── <group>/<project>-root/
        └── 6-instances/          <- Where smooth-setup creates instances
```

## What Are Project Kits?

Project kits are **templates** that define how smooth-setup creates development instances.

Each kit contains:
- **Instance template** - Files/folders copied to new instances (DB configs, .env files, etc.)
- **smooth-setup-config.json** - Configuration for the setup process

## Kit Structure

```
<project>-kit/
├── <project>-instance/           <- Template for 6-instances/<instance>/
│   └── DB/
│       ├── docker-compose.yml    <- Database container config
│       └── smooth-setup/
│           └── variant-template.env  <- Template with placeholders
└── smooth-setup/
    └── smooth-setup-config.json  <- Kit configuration
```

## Critical Rules

### 1. This is Part of smooth-setup Repo

Project kits live inside the smooth-setup repository. Changes here affect the tool itself.

- **_example/** is tracked by git (public examples)
- **<group>/** folders may be separate repos (gitignored by smooth-setup)

### 2. Kits Create Instances, Not Projects

Kits define how to populate `6-instances/` folders. They do NOT:
- Create project-root folders (use `_meta/templates/project-root/` for that)
- Manage concepts, knowledge, or work items
- Contain source code (they reference repos to clone)

### 3. Ports Come from PORTS.json

Never hardcode ports in kit files. Use placeholders:
- `{DB_PORT}` - Database port
- `{VARIANT}` - Instance name
- `{PROJECT}` - Project name
- `{INSTANCE_PATH}` - Full instance path

## Key Configuration Fields

In `smooth-setup-config.json`:

| Field | Purpose |
|-------|---------|
| `name` | Project identifier for CLI |
| `group` | Group folder (matches `projects/<group>/`) |
| `repo_url` | Git repository to clone |
| `instance_template` | Path to instance template |
| `instance_base_name` | Base name for instances (e.g., `dev`) |
| `post_setup_todos` | Instructions shown after setup |

## Relationship to project-hub

```
smooth-setup reads:
├── coordination/PORTS.json      <- For port allocations
└── project-kits/<group>/<kit>/  <- For kit configuration

smooth-setup writes to:
└── projects/<group>/<project>-root/6-instances/<instance>/
    ├── DB/                      <- From kit template
    └── <source>/                <- Cloned from repo_url
```

## Understanding the Bigger Picture

### Hub-Level Documentation

| File | Purpose |
|------|---------|
| `../../../../README.md` | Project-hub overview |
| `../../../../STRUCTURE.md` | Complete folder structure |
| `../../../../_meta/PORTS.md` | Port allocation system design |

### Smooth-Setup Documentation

| File | Purpose |
|------|---------|
| `../../README.md` | Smooth-setup tool documentation |
| `../README.md` | Project kits structure |

### AI Workflow

The workflow system at `../../../../ai-workflow/` provides methodology for AI collaboration. Read `ai-workflow/meta/CORE.md` if you need workflow guidance.

---

*For kit-specific work, focus on the README files in this repo. For project work, see the AI-AGENT-ORIENTATION.md in the relevant project-root.*
