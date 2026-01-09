# Smooth Setup

CLI tool for creating isolated development instances within a [project-hub](https://github.com/your-org/project-hub).

## Overview

Smooth Setup automates the creation of development environments:
- Creates instance folders in `<project-hub>/projects/<group>/<project>-root/6-instances/`
- Clones source repositories
- Configures database environments (PostgreSQL via Docker/Portainer)
- Generates VSCode workspace files
- Injects ports from the central `PORTS.json`

## Installation

This tool is designed to be cloned into a project-hub:

```bash
cd my-project-hub
git clone <smooth-setup-remote> coordination/smooth-setup
cd coordination/smooth-setup
npm install
```

## Usage

```bash
# Interactive setup
npm run setup

# Specify project
npm run setup -- --project my-project

# Specify instance name
npm run setup -- --project my-project --instance dev-2

# Dry run (show plan without executing)
npm run setup -- --project my-project --dry-run

# Skip specific steps
npm run setup -- --project my-project --skip-clone --skip-install
```

## Project Kits

Project kits define how to set up specific projects. They live in `project-kits/<group>/<project>-kit/`.

### Structure

```
project-kits/
├── README.md
├── _example/                    # Public examples (included in repo)
│   └── example-kit/
│       ├── example-instance/    # Instance template
│       │   └── DB/
│       │       ├── docker-compose.yml
│       │       └── smooth-setup/
│       │           └── variant-template.env
│       └── smooth-setup/
│           └── smooth-setup-config.json
└── <group>/                     # Your groups (can be separate repos)
    └── <project>-kit/
        └── ...
```

### Group Layer

The `<group>` layer allows you to:
- Keep company-specific kits private (separate repo, gitignored)
- Share public example kits
- Organize kits by client/company/personal

To add private kits:
```bash
cd project-kits
git clone <private-kits-repo> work
# Add to .gitignore: project-kits/work/
```

### Kit Configuration

Each kit has a `smooth-setup/smooth-setup-config.json`:

```json
{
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

## How It Works

1. **Reads PORTS.json** from `<project-hub>/coordination/PORTS.json`
2. **Finds project kit** in `project-kits/<group>/<project>-kit/`
3. **Creates instance** in `<project-hub>/projects/<group>/<project>-root/6-instances/<instance>/`
4. **Clones repo** into the instance folder
5. **Generates DB config** with ports from PORTS.json
6. **Creates workspace** file for VSCode

## Port Management

Ports are managed centrally in `<project-hub>/coordination/PORTS.json`. See the project-hub documentation for the schema.

If no ports are allocated for your instance, smooth-setup will prompt to auto-allocate them (roadmap feature).

## Directory Structure

When running from `<project-hub>/coordination/smooth-setup/`:

```
<project-hub>/
├── coordination/
│   ├── PORTS.json              # Port allocations (read by smooth-setup)
│   ├── PORTS.md                # Human-readable port reference
│   ├── PROJECTS.md             # Project list
│   └── smooth-setup/           # This tool (you are here)
│       ├── src/
│       ├── project-kits/
│       └── ...
├── projects/
│   └── <group>/
│       └── <project>-root/
│           └── 6-instances/
│               └── <instance>/  # Created by smooth-setup
└── ...
```

## Development

```bash
# Build
npm run build

# Run directly with ts-node
npm run setup

# Type check
npm run typecheck
```

## License

MIT
