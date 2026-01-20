We are working on smooth-setup, a CLI tool that lives within a project-hub structure. The tool needs to support two modes:

1. Project Root Setup (npm run setup:project) - Creates new project-root folders from a template
2. Instance Setup (npm run setup:instance) - Creates development instances within existing project-roots (current functionality)

Our Location

project-hub/
├── coordination/
│   └── smooth-setup/          <- YOU ARE HERE
├── _meta/
│   └── templates/
│       └── project-root/      <- Template for Mode 1
└── projects/
    └── <group>/<project>-root/
        └── 6-instances/       <- Target for Mode 2

Files to Read First

1. README.md - Already updated with the new dual-mode documentation
2. ../../_meta/templates/project-root/ - The template that Mode 1 should copy
3. ../../coordination/PROJECTS.md - Where Mode 1 should optionally register projects
4. ../../coordination/PORTS.json - Where Mode 1 should optionally allocate ports
Requirements for Mode 1 (Project Root Setup)
Implement npm run setup:project with the following behavior:

Core functionality:

* Copy ../../_meta/templates/project-root/ to ../../projects/<group>/<name>-root/
* Create the group folder if it doesn't exist
* Prompt for group and name if not provided via CLI flags

CLI flags:

* --group <group> - Target group folder (e.g., work, personal)
* --name <name> - Project name (folder becomes <name>-root)
* --register - Also add entry to ../../coordination/PROJECTS.md
* --allocate-ports - Also allocate ports in ../../coordination/PORTS.json
* --dry-run - Show what would be done without executing

Optional enhancements:

* Interactive mode when flags are missing
* Validate that project doesn't already exist
* After copying, prompt user to edit CONTEXT.md

Requirements for Mode 2 (Instance Setup)

This is the existing functionality. Changes needed:

* Rename command from npm run setup to npm run setup:instance
* Keep npm run setup as alias for backwards compatibility

Package.json Scripts

Add/update these scripts:

{
  "scripts": {
    "setup": "ts-node src/index.ts instance",
    "setup:project": "ts-node src/index.ts project",
    "setup:instance": "ts-node src/index.ts instance"
  }
}

Implementation Notes

* The tool runs from coordination/smooth-setup/ and needs to navigate to ../../ for project-hub root
* Use existing path resolution patterns from the instance setup code
* Keep the code modular - separate functions for project vs instance setup

Testing

After implementation:

1. npm run setup:project -- --group test --name demo --dry-run should show the plan
2. npm run setup:project -- --group test --name demo should create projects/test/demo-root/
3. npm run setup:instance -- --project <existing> should still work as before



===========

## additional remarks by human (potential overrides)

Lets have a simple command for setup where the user is asked everything step by step.

1. select existing or new project (based on project-hub/coordination/projects.md) -> new project ask for name and add to projets.md

2. select create project-root or instance - avoid creation of root if it already exists

3. ... 