# 001-feat-workspace-generation

## Summary

Add workspace file generation to smooth-setup CLI for project-root development workflows.

## Context

Project-roots now support workspace files inside instance folders. Each instance contains a `workspace.code-workspace` that combines the project-root (context, knowledge, work items) with instance source code in a single VSCode window.

### Current template structure:
```
project-root/
└── 6-instances/
    ├── README.md
    ├── _instance-template/           ← Template for new instances
    │   ├── workspace.code-workspace
    │   └── README.md
    └── dev-1/
        ├── workspace.code-workspace  ← Opens project-root + source
        └── <source>/
```

## Requirements

### 1. Instance Setup with Workspace

When creating an instance, automatically generate workspace:

```bash
npm run setup:instance -- --project <name> --instance dev-1
```

This should:
1. Create instance folder
2. Generate `workspace.code-workspace` with correct paths
3. Detect/prompt for source repo location

### 2. Workspace File Generation

Generate `6-instances/<instance>/workspace.code-workspace`:

```json
{
  "folders": [
    {
      "name": "📁 project-context",
      "path": "../.."
    },
    {
      "name": "source",
      "path": "<source-repo>"
    }
  ],
  "settings": {
    "files.exclude": {
      "**/.git": true,
      "**/node_modules": true
    }
  }
}
```

### 3. Source Detection

The tool should:
1. Look for existing repos in `6-instances/<instance>/`
2. Detect by presence of `.git` folder or `package.json`
3. If multiple repos (monorepo), add each as separate folder
4. Prompt user if source location unclear

### 4. Project-Root Setup Updates

When creating a new project-root (`setup:project`):
- Copy `6-instances/README.md` from template
- Copy `6-instances/_instance-template/` from template
- Optionally create first instance if `--instance` specified

### 5. Standalone Workspace Command (Optional)

For existing instances without workspace:

```bash
npm run setup:workspace -- --project <name> --instance dev-1
```

## Tasks

- [ ] Update `setup:instance` to generate workspace.code-workspace
- [ ] Implement source repo detection in instance folders
- [ ] Generate workspace JSON with proper relative paths (`../..` for project-root)
- [ ] Handle monorepo case (multiple source folders)
- [ ] Update `setup:project` to copy `_instance-template/`
- [ ] Add standalone `setup:workspace` command for existing instances
- [ ] Update README with workspace documentation

## Related

- Roadmap 006: smooth-setup work packages
- Roadmap 007: smooth-setup restructure (complete)
- Roadmap 008: workspace and gitignore improvements (complete)
- Template: `_meta/templates/project-root/6-instances/_instance-template/`

## Notes

- Workspace files live inside instance folders (tight coupling)
- Workspace files are tracked in git (shared with team)
- The `📁` emoji helps visually identify project-context in sidebar
- Path from instance to project-root is always `../..`
- Detection should handle common patterns: `source/`, `<project-name>/`, monorepo structures
