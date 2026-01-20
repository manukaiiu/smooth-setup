# 002 - Kit Types and Unified Interactive Flow

**Status**: Implemented (needs testing)
**Created**: 2026-01-14

## Summary

Refactored smooth-setup to support **kit types** and a **unified interactive flow** that guides users through project and instance creation step by step.

## What Changed

### 1. Kit Type System

Kits now have a `type` field:
- `"dev-instance"` (default) - Templates for development instances
- `"project-root"` - Templates for project folder structure

```json
{
  "type": "dev-instance",
  "name": "example",
  ...
}
```

Kits without a `type` field default to `"dev-instance"` for backward compatibility.

### 2. Unified Interactive Flow

Running `npm run setup` now walks through:

1. **Select/Create Project** - Choose from PROJECTS.md or create new
2. **Register New Project** - Adds to PROJECTS.md, optionally allocates ports
3. **Create Project-Root** - Copies template or clones from kit (if root doesn't exist)
4. **Create Instance** - Uses existing instance setup (if dev-instance kit exists)

### 3. New npm Scripts

```bash
npm run setup           # Unified interactive flow (recommended)
npm run setup:project   # Jump to project creation
npm run setup:instance  # Jump to instance creation
```

### 4. New Functions Added

- `parseProjectsMd()` / `updateProjectsMd()` - Read/write PROJECTS.md
- `allocatePortsForProject()` - Auto-allocate ports in PORTS.json
- `setupProjectRoot()` - Copy template or clone repo
- `selectOrCreateProject()` / `createNewProject()` - Interactive project selection
- `loadAllKits()` - Load kits grouped by type
- `findKitForProject()` - Find matching kit for a project

### 5. Files Modified

- `src/index.ts` - Main implementation (~400 new lines)
- `package.json` - Added new scripts
- `project-kits/_example/example-kit/smooth-setup/smooth-setup-config.json` - Added `type` field

## Current State

- TypeScript compiles without errors (`npm run typecheck` passes)
- Help output works (`npm run start`)
- Interactive flow starts correctly and reads from PROJECTS.md
- **Not yet tested end-to-end** with actual project/instance creation

## Testing Needed

### 1. New Project Flow
```bash
npm run setup
# Select "Create new project"
# Enter name and group
# Verify: PROJECTS.md updated, project-root created
```

### 2. Existing Project Flow
```bash
npm run setup
# Select existing project (e.g., XR-Anatomica)
# Should detect root exists, offer instance creation
# Verify: No dev-instance kit found message (expected)
```

### 3. Port Allocation
```bash
npm run setup
# Create new project
# Say "yes" to port allocation
# Verify: PORTS.json updated with new entry
```

### 4. Dry Run
```bash
npm run setup -- --dry-run
# Walk through flow
# Verify: No files modified
```

### 5. Example Kit Instance
```bash
# First add "example" to PROJECTS.md manually, or create via setup
npm run setup
# Select "example" project
# Create instance
# Verify: Instance created in projects/_example/example-root/6-instances/
```

## Known Limitations

1. **No mode shortcuts yet** - The `--mode project` and `--mode instance` flags are parsed but the main flow doesn't use them to skip steps yet

2. **Port allocation return value** - When ports already exist, the function returns estimated values (next - 2) rather than actual allocated values. Should read from the existing entry instead.

3. **Project name matching** - Kit matching uses exact name match. May want fuzzy matching or explicit kit-to-project mapping.

## Future Enhancements

- [ ] Implement `--mode` flag to skip directly to project or instance creation
- [ ] Add validation that project name doesn't conflict with filesystem
- [ ] Support `--project` flag to pre-select project by name
- [ ] Add template update detection (see discussion in 001-new-modes.md)
- [ ] Consider generating agent-prompt files for suggested next steps
