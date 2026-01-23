<!-- version: 1.0.0 -->
# Maintenance Work: Folder Rename (6-instances → 7-artifacts, 7-config → 6-automation)

**Type**: Maintenance
**Status**: Complete
**Created**: 2026-01-23
**Last Updated**: 2026-01-23
**Version**: v1

---

## Quick Context
<!-- For context recovery - read this section first after any break -->
The project-root template is renaming two folders. smooth-setup has hardcoded `"6-instances"` in its source code and documentation that must be updated.

**Upstream**: project-hub-root work item 005, ai-workflow work item 010

## Summary

### Source Code Changes (index.ts)

4 occurrences of `"6-instances"` in `src/index.ts`:

| Line | Context | Change |
|------|---------|--------|
| ~6 | Comment: "Creates instances in: .../6-instances/" | Update to `7-artifacts/` |
| ~485 | `const instancesDir = path.join(projectRootDir, "6-instances")` | Change to `"7-artifacts"` |
| ~903 | `const instancesDir = path.join(rootPath, "6-instances")` | Change to `"7-artifacts"` |
| ~905 | Error: `` `No 6-instances folder found` `` | Change to `"7-artifacts"` |

### Documentation Changes

| File | References | Change |
|------|-----------|--------|
| `README.md` | "Numbered folders (1-concepts through 6-instances)", instance folder path, directory structure | Update all |
| Project kits `_example/AI-AGENT-ORIENTATION.md` | Folder tree, instance references | Update all |

### Backwards Compatibility Consideration

Existing projects still have `6-instances/` folders. Options:
- A) smooth-setup checks for both `7-artifacts/` and `6-instances/` (fallback)
- B) smooth-setup only supports new name, users must rename first
- C) smooth-setup detects old name and offers to rename

Recommended: Option A (check both, prefer new name) with a deprecation warning when old name is found.

### Also Update Own Project Structure

This project (smooth-setup-root) uses:
- `6-instances/main/smooth-setup/` → rename to `7-artifacts/main/smooth-setup/`
- Add `6-automation/` folder if needed (currently no release.yaml here since smooth-setup is released via cp)

## Next Actions
1. Update source code references
2. Add backwards compatibility (check both folder names)
3. Update documentation
4. Rename own project folders
5. Update installed artifact at `coordination/smooth-setup/`
6. Bump version

## Blockers
- Should coordinate with ai-workflow 010 to align on timing

## File Index

| File | Type | Purpose |
|------|------|---------|
| 00-OVERVIEW.md | Core | Status and navigation (this file) |

*Update this table when creating new files*
