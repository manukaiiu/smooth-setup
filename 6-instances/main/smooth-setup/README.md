# Smooth Setup

CLI tool for scaffolding projects and development instances within a [project-hub](https://github.com/your-org/project-hub).

## Quick Start

```bash
cd coordination/smooth-setup
npm install
npm run setup
```

This launches an interactive flow that guides you through:

1. **Select or create a project** (from `coordination/PROJECTS.md`)
2. **Create project-root** (if it doesn't exist)
3. **Create development instance** (if a kit exists)

## Installation

This tool is designed to live inside a project-hub:

```bash
cd my-project-hub
git clone <smooth-setup-remote> coordination/smooth-setup
cd coordination/smooth-setup
npm install
```

## Usage

### Interactive Setup (Recommended)

```bash
npm run setup
```

The interactive flow will:
- Show existing projects from `PROJECTS.md`
- Let you create a new project (adds to `PROJECTS.md`)
- Optionally allocate ports for local services
- Create project-root folder if needed
- Create a development instance if a kit exists

### Direct Mode Commands

```bash
npm run setup:project    # Jump directly to project creation
npm run setup:instance   # Jump directly to instance creation
npm run setup:workspace  # Generate workspace for existing instance
```

### Options

```bash
npm run setup -- --dry-run        # Show plan without executing
npm run setup -- --project <name> # Pre-select a project by name
npm run setup -- --force          # Skip prompts, use defaults
npm run setup -- --skip-clone     # Skip git clone (instance setup)
npm run setup -- --skip-install   # Skip npm install (instance setup)
npm run setup -- --help           # Show all options
```

## What Gets Created

### For a New Project

1. Entry added to `coordination/PROJECTS.md`
2. Ports allocated in `coordination/PORTS.json` (if requested)
3. Project folder at `projects/<group>/<project>-root/` with:
   - `CONTEXT.md` - Project identity and setup guide
   - `STATUS.md` - Current phase and blockers
   - Numbered folders (1-concepts through 6-instances)

### For a New Instance

1. Instance folder at `projects/<group>/<project>-root/6-instances/<instance>/`
2. Cloned repository (if configured)
3. Database variant config (if DB template exists)
4. VSCode workspace file (see below)

## VSCode Workspaces

Each instance gets a `workspace.code-workspace` file that combines:
- **Project context** (`📁 project-context`): The project-root folder with documentation, knowledge, and work items
- **Source code**: Auto-detected source repositories in the instance folder

### Workspace Format

```json
{
  "folders": [
    { "name": "📁 project-context", "path": "../.." },
    { "name": "my-source-repo", "path": "my-source-repo" }
  ],
  "settings": {
    "files.exclude": { "**/.git": true, "**/node_modules": true },
    "search.exclude": { "**/node_modules": true, "**/dist": true }
  }
}
```

### Regenerating Workspaces

To regenerate a workspace for an existing instance (e.g., after adding new source repos):

```bash
npm run setup:workspace -- --project <name> --instance <instance>
```

Or run interactively:

```bash
npm run setup:workspace
```

### Source Detection

The workspace generator automatically detects source repositories by looking for:
- `.git` folder (git repositories)
- `package.json` file (Node.js projects)

It excludes `DB/`, `config/`, and hidden folders from detection.

## Work Packages (Optional)

For large projects with semi-independent components, you can organize with work packages.

### Creating a Project with Work Packages

```bash
npm run setup -- --workpackages wp1,wp2,wp3
```

Or interactively - you'll be prompted when creating a new project-root.

### What Gets Created

When work packages are specified, the setup creates:

1. **WORKPACKAGES.md** - Work package definitions and structure guide
2. **Scoped subfolders** in `1-concepts/` and `2-knowledge/`:
   ```
   1-concepts/
   ├── _root/      ← Project-wide concepts
   ├── wp1/        ← WP1 concepts
   └── wp2/        ← WP2 concepts
   ```

### Work Item Naming with Packages

Work items can use scope prefixes:
- `001-feat-[wp1]-data-pipeline` - Scoped to WP1
- `002-maint-[root]-governance` - Project-wide
- `003-bug-fix-typo` - Implicit root scope

### When to Use

Only use work packages if your project has distinct sub-projects that benefit from separate organization. Most projects don't need this.

## Project Kits

Kits define how to set up specific projects. They live in `project-kits/<group>/<project>-kit/`.

### Kit Types

| Type | Purpose |
|------|---------|
| `dev-instance` | Template for development instances (default) |
| `project-root` | Template for project folder structure |

### Kit Configuration

Each kit has `smooth-setup/smooth-setup-config.json`:

```json
{
  "type": "dev-instance",
  "name": "my-project",
  "display_name": "My Project",
  "group": "work",
  "repo_url": "git@github.com:org/my-project.git",
  "instance_template": "my-project-kit/my-project-instance",
  "instance_base_name": "dev",
  "project_root_name": "my-project",
  "post_setup_todos": [
    "Configure Portainer stack using DB variant file",
    "Run database migrations"
  ]
}
```

### Kit Structure

```
project-kits/
├── _example/                    # Public examples (included in repo)
│   └── example-kit/
│       ├── example-instance/    # Instance template
│       │   └── DB/
│       │       └── docker-compose.yml
│       └── smooth-setup/
│           └── smooth-setup-config.json
└── <group>/                     # Your groups (can be separate repos)
    └── <project>-kit/
```

### Private Kits

Keep company-specific kits private by using separate repos:

```bash
cd project-kits
git clone <private-kits-repo> work
# Add to .gitignore: project-kits/work/
```

## Port Management

Ports are managed in `coordination/PORTS.json`. When creating a new project, you can choose to allocate ports for:
- Database (5432+)
- Backend (3000+)
- Frontend (4000+)

Each project gets human and agent port ranges (+1 offset for agent).

## Directory Structure

```
<project-hub>/
├── _meta/
│   └── templates/
│       └── project-root/       # Template for new projects
├── coordination/
│   ├── PORTS.json              # Port allocations
│   ├── PROJECTS.md             # Project registry (source of truth)
│   └── smooth-setup/           # This tool
│       ├── src/
│       ├── project-kits/
│       └── ...
└── projects/
    └── <group>/
        └── <project>-root/
            └── 6-instances/
                └── <instance>/  # Created by smooth-setup
```

## Development

```bash
npm run build       # Compile TypeScript
npm run typecheck   # Type check without building
npm run start       # Show help
```

## Roadmap

See `_meta/roadmap/` for implementation history and planned features.
