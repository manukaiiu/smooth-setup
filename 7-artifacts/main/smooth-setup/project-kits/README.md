# Project Kits

Project kits define how smooth-setup creates instances for specific projects.

## Structure

```
project-kits/
├── README.md                    # This file
├── _example/                    # Public examples (tracked by git)
│   └── example-kit/
│       ├── example-instance/    # Instance template
│       │   └── DB/
│       │       ├── docker-compose.yml
│       │       └── smooth-setup/
│       │           └── variant-template.env
│       └── smooth-setup/
│           └── smooth-setup-config.json
└── <group>/                     # Your groups (typically gitignored)
    └── <project>-kit/
        ├── <project>-instance/  # Instance template
        └── smooth-setup/
            └── smooth-setup-config.json
```

## Group Layer

The `<group>` layer mirrors the project-hub structure (`projects/<group>/...`) and enables:

1. **Privacy separation**: Company kits can be private repos
2. **Organization**: Group by client, company, or purpose
3. **Selective sharing**: Public examples vs private configs

## Adding Private Kits

To add company-specific kits:

```bash
cd project-kits
git clone git@company.com:project-kits.git work

# Add to smooth-setup/.gitignore:
# project-kits/work/
```

## Kit Configuration

Each kit requires `smooth-setup/smooth-setup-config.json`:

```json
{
  "name": "my-project",
  "display_name": "My Project",
  "group": "work",
  "repo_url": "git@github.com:org/my-project.git",
  "instance_template": "my-project-kit/my-project-instance",
  "instance_base_name": "dev",
  "project_root_name": "my-project",
  "sub_projects": ["backend", "frontend"],
  "post_setup_todos": [
    "Configure Portainer stack",
    "Run: npx prisma migrate reset"
  ]
}
```

### Config Fields

| Field | Required | Description |
|-------|----------|-------------|
| `name` | Yes | Project identifier (used in CLI) |
| `display_name` | No | Human-readable name |
| `group` | Yes | Group folder name (e.g., `work`, `personal`) |
| `repo_url` | No | Git repository to clone |
| `instance_template` | Yes | Path to instance template (relative to group folder) |
| `instance_base_name` | Yes | Base name for instances (e.g., `dev` → `dev-1`, `dev-2`) |
| `project_root_name` | Yes | Name of cloned repo folder |
| `sub_projects` | No | Subfolders with package.json for npm install |
| `post_setup_todos` | No | Instructions shown after setup |
| `skip_clone` | No | Skip git clone (for non-code projects) |
| `skip_install` | No | Skip npm install |

## Instance Template

The instance template defines what gets copied into `7-artifacts/<instance>/`:

```
<project>-instance/
├── DB/
│   ├── docker-compose.yml       # PostgreSQL container config
│   └── smooth-setup/
│       └── variant-template.env # Template for .portainer.env
├── .env.example                 # Example environment file
└── ...                          # Any other files needed
```

### Variant Template

The `variant-template.env` supports placeholders:

```env
# Replaced by smooth-setup:
VARIANT={VARIANT}
PG_PORT={DB_PORT}
VOLUME_NAME={PROJECT}_{VARIANT}
DATA_PATH={INSTANCE_PATH}/DB/data
```

Available placeholders:
- `{VARIANT}` - Instance name (e.g., `dev-1`)
- `{DB_PORT}` - Database port from PORTS.json
- `{PROJECT}` - Project name
- `{INSTANCE_PATH}` - Full path to instance folder
