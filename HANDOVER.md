# Handover: smooth-setup Restructure

This document explains the structure and how to work with smooth-setup development.

---

## Structure

```
smooth-setup-root/                   <- THE GIT REPO (project-root)
├── AI-AGENT-ORIENTATION.md          <- Agent entry point
├── CONTEXT.md                       <- Project identity
├── STATUS.md                        <- Current progress
├── CHANGELOG.md                     <- Milestones
├── HANDOVER.md                      <- This file
│
├── 1-concepts/                      <- Design work for smooth-setup
├── 2-knowledge/                     <- Development knowledge
├── 3-inbox/                         <- Incoming ideas
├── 4-workplans/                     <- Development plans
├── 5-work/                          <- Active development tasks
└── 6-instances/
    └── main/
        └── smooth-setup/            <- THE ARTIFACT
            ├── README.md            <- User documentation
            ├── package.json
            ├── tsconfig.json
            ├── src/                 <- Source code
            ├── project-kits/        <- Project templates
            ├── _meta/               <- Artifact metadata
            └── node_modules/        <- Dependencies
```

## Key Concepts

### 1. Project-Root vs Artifact

- **Project-root level** (`smooth-setup-root/`): Development metadata - CONTEXT.md, STATUS.md, numbered folders
- **Artifact** (`6-instances/main/smooth-setup/`): The actual tool that gets installed

### 2. Single Repo, No Nesting

The smooth-setup-root IS the git repo. The artifact inside `6-instances/main/smooth-setup/` is just a folder, not a separate repo.

### 3. Release Process

To release changes to the installed version:

```bash
# From project-hub root
rm -rf coordination/smooth-setup
cp -r projects/system/smooth-setup-root/6-instances/main/smooth-setup coordination/smooth-setup
```

### 4. Development Workflow

1. **Read the installed ai-workflow** (`../../../ai-workflow/CORE.md`) for methodology
2. **Work on the artifact** in `6-instances/main/smooth-setup/`
3. **Track development** in `2-knowledge/`, `5-work/`
4. **Test locally** from the artifact folder (`npm run ...`)
5. **Release** by copying artifact to installed location

## Pending Work

After the restructure, these items are ready for development:

1. **Roadmap 006: Work packages support** - Add `--workpackages` flag to project-root setup
2. **Roadmap 001: Smooth-setup enhancements** - Various improvements

## Development Commands

From the artifact folder (`6-instances/main/smooth-setup/`):

```bash
npm install          # Install dependencies
npm run build        # Compile TypeScript
npm run setup:project -- --group <group> --name <name>
npm run setup:instance -- --project <name>
```

---

*This handover documents the smooth-setup development structure.*
