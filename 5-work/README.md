<!-- template-version: 1.1.0 -->
<!-- template-source: project-hub/_meta/templates/project-root/5-work/README.md -->

# Active Work

Work items currently being implemented.

## Quick Reference

- **WORK-INDEX.md** - Overview of all work items + backlog
- **NNN-type-name/** - Individual work item folders

## Naming Convention

`NNN-type-name/` where:
- `NNN` = Three-digit number (001, 002, ...)
- `type` = Work type (feat, maint, bug, concept)
- `name` = Kebab-case description

With work packages: `NNN-type-[scope]-name/`

## Work Item Structure

Each work item folder contains:

| File | Purpose |
|------|---------|
| `00-OVERVIEW.md` | SSOT - status, navigation, next actions |
| `01-REQUIREMENTS.md` or `01-SCOPE.md` | What needs to be done |
| `02-IMPLEMENTATION-PLAN.md` | How it will be done |
| `03-PROGRESS-LOG.md` | Session notes (append-only) |

## For AI Agents

See `ai-workflow/CORE.md` for:
- Work item protocols (`>>start`, `>>continue`, `>>archive`)
- File conventions and status codes
- When to update WORK-INDEX.md vs STATUS.md
