<!-- template-version: 1.0.0 -->
<!-- template-source: project-hub/_meta/templates/project-root/7-artifacts/_instance-template/README.md -->

# Instance Template

Copy this folder to create a new instance.

## Usage

```bash
cp -r _instance-template dev-1
cd dev-1
# Clone your source repo
# Update workspace.code-workspace with correct paths
```

## Contents

| File | Purpose |
|------|---------|
| `workspace.code-workspace` | VSCode workspace combining project-root + source |
| `README.md` | This file (delete after copying) |

## After Copying

1. Clone your source repo into this folder
2. Edit `workspace.code-workspace`:
   - Update `<SOURCE-REPO-NAME>` to your repo folder name
   - Add additional source folders if needed (monorepo)
3. Delete this README
4. Add your source repo to `.gitignore` at project-root level

## Opening the Workspace

```bash
code 7-artifacts/dev-1/workspace.code-workspace
```

Or double-click the file.
