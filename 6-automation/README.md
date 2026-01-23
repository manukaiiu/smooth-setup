<!-- template-version: 2.0.0 -->
# Automation

Project-level automation: release configuration, project-specific workflows, and tooling.

## Files

| File | Purpose |
|------|---------|
| `release.yaml` | Release targets for artifact deployment |
| `*.workflow.md` | Project-specific workflow extensions (future) |

## release.yaml

Configures how to deploy this project's artifact to its installed location.

```yaml
releases:
  [target-name]:
    method: rsync | npm-publish | custom
    source: [relative path from project-root]
    target: [absolute or relative target path]
    exclude: [list of patterns to exclude]
    migrate: [list of files needing content-aware merge]
```

**migrate** files contain both template structure and user content. During release, the agent extracts user data from the target and applies it into the new template structure rather than overwriting.

See `ai-workflow/protocols/release.md` for full documentation.
