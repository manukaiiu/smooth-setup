<!-- template-version: 2.0.0 -->
<!-- template-source: project-hub/_meta/templates/project-root/7-artifacts/README.md -->

# Artifacts

Project outputs — development environments, built artifacts, and other generated content.

## Structure

```
<project>-root/
└── 7-artifacts/
    ├── README.md                 ← This file
    ├── _instance-template/       ← Template for new instances
    │   ├── workspace.code-workspace
    │   └── README.md
    ├── main/                     ← Primary artifact (releasable)
    │   └── <artifact>/           ← The built/developed output
    ├── dev-1/                    ← Development instance
    │   ├── workspace.code-workspace  ← Opens project-root + source
    │   ├── DB/                   ← Database config (tracked)
    │   └── <source-repo>/        ← Source code (GITIGNORED)
    └── dev-2/                    ← Secondary instance
```

## Artifact Types

| Type | Example | Typical Contents |
|------|---------|-----------------|
| Development instance | `dev-1/` | Source repo, DB config, workspace file |
| Releasable artifact | `main/<name>/` | Built output deployed via `>>release` |
| Documentation site | `main/docs/` | Generated docs |

## VSCode Workspaces

Each development instance contains its own `workspace.code-workspace` file that combines:
1. **Project context**: The project-root folder (documentation, knowledge, work items)
2. **Source code**: The instance source repo(s)

### Opening a workspace:

```bash
code 7-artifacts/dev-1/workspace.code-workspace
```

Or double-click the file in your file manager.

## Creating Instances

### Using smooth-setup:

```bash
cd coordination/smooth-setup
npm run setup:instance -- --project <name> --instance dev-1
```

### Manually:

1. Copy the template: `cp -r 7-artifacts/_instance-template 7-artifacts/dev-1`
2. Clone source repo into instance folder
3. Edit `workspace.code-workspace` with correct source path
4. Update `.gitignore` at project-root to exclude the source repo
5. Allocate ports in `coordination/PORTS.json`
6. Delete the template README

## What's Tracked vs Ignored

| Content | Tracked? | Why |
|---------|----------|-----|
| `workspace.code-workspace` | Yes | Shared dev setup |
| `DB/` schemas, seeds | Yes | Shared setup |
| `<source-repo>/` | **No** | Separate git repo |
| `node_modules/` | **No** | Dependencies |

The `.gitignore` at project-root level controls this.

## Port Allocation

Each instance uses ports from `coordination/PORTS.json`. Check there for available ports.
