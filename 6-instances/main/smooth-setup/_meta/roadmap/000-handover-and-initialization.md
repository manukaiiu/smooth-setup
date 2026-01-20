# 000 - Handover and Initialization

**Status**: Active
**Created**: 2026-01-09

## Context

This document captures the essential information for initializing smooth-setup as a standalone repository, extracted from the design conversations that shaped the project-hub ecosystem.

## What is smooth-setup?

A CLI tool for creating isolated development instances within a project-hub. It:

- Reads project-kits from `project-kits/<group>/<project>-kit/`
- Creates instances in `<project-hub>/projects/<group>/<project>-root/6-instances/`
- Manages port allocation via `PORTS.json` at project-hub root
- Supports both human and AI-agent workflows with separate port ranges

## Architecture Decisions

### 1. Expected Location

smooth-setup is designed to live at:
```
<project-hub>/coordination/smooth-setup/
```

Path resolution in `src/index.ts` calculates project-hub root as two levels up from the tool root.

### 2. Group Layer for Project-Kits

The `project-kits/<group>/` layer enables:
- **Public sharing**: `_example/` group ships with the repo
- **Private company kits**: Company-specific groups can be separate repos (gitignored)
- **Personal kits**: Organize by client/project type

Example:
```
project-kits/
├── _example/           # Ships with repo
│   └── example-kit/
├── acme-corp/          # Private, separate repo (gitignored)
│   └── internal-app-kit/
└── personal/           # Personal projects
    └── side-project-kit/
```

### 3. Port Schema

Ports are per-instance with human/agent separation:

```json
{
  "projects": {
    "<project>": {
      "group": "<group>",
      "instances": {
        "<instance>": {
          "human": { "db": 5432, "backend": 3000, "frontend": 4000 },
          "agent": { "db": 5433, "backend": 3001, "frontend": 4001 }
        }
      }
    }
  }
}
```

Port ranges:
- **Databases**: 5432-5999
- **Backends**: 3000-3999
- **Frontends**: 4000-4999

### 4. Kit Configuration

Each kit needs `smooth-setup/smooth-setup-config.json`:

```json
{
  "name": "project-name",
  "display_name": "Human Readable Name",
  "group": "group-name",
  "repo_url": "https://github.com/org/repo.git",
  "instance_template": "project-kit/instance-template",
  "instance_base_name": "dev",
  "project_root_name": "project-app",
  "sub_projects": ["backend", "frontend"],
  "skip_clone": false,
  "post_setup_todos": ["Setup instructions..."]
}
```

### 5. Template Variables

In kit templates, these placeholders get replaced:
- `{PROJECT}` - project name
- `{VARIANT}` - instance name (e.g., "dev", "staging")
- `{INSTANCE_PATH}` - full path to instance
- `{DB_PORT}`, `{BACKEND_PORT}`, `{FRONTEND_PORT}` - allocated ports

## Initialization Checklist

When setting up smooth-setup as a new repo:

- [ ] Initialize git repository
- [ ] Run `npm install`
- [ ] Verify TypeScript compiles: `npm run typecheck`
- [ ] Test with example kit: `npm run setup`
- [ ] Update README.md with any repo-specific info
- [ ] Add private group folders to `.gitignore` if needed
- [ ] Create first real project-kit

## Integration with project-hub

smooth-setup is part of the 3-repo model:

1. **project-hub** - Main workspace with `_meta/`, `coordination/`, `projects/`
2. **smooth-setup** - This tool, lives in `coordination/smooth-setup/`
3. **ai-workflow** - AI collaboration docs, lives in `ai-workflow/`

Each can be versioned independently while working together.

## Future Development

See other files in `_meta/roadmap/` for planned enhancements:
- Port allocation automation
- Kit scaffolding commands
- Instance cleanup utilities

---

*This document serves as the initialization reference. Once the repo is established, it can be archived or kept as historical context.*
