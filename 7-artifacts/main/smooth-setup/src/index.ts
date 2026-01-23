#!/usr/bin/env node
/**
 * Smooth Setup - CLI for creating isolated development instances
 *
 * Designed to run from: <project-hub>/coordination/smooth-setup/
 * Creates instances in: <project-hub>/projects/<group>/<project>-root/7-artifacts/
 */

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import YAML from "yaml";

// ============================================================
// Constants
// ============================================================

const KIT_DIR = "project-kits";
const KIT_CONFIG_NAME = "smooth-setup/smooth-setup-config.json";
const ARTIFACTS_DIR = "7-artifacts";
const LEGACY_ARTIFACTS_DIR = "6-instances";

// ============================================================
// Types
// ============================================================

// Kit type discriminator
type KitType = "dev-instance" | "project-root";

// Base fields shared by all kit types
interface BaseKitConfig {
  type?: KitType; // Optional for backward compatibility (defaults to "dev-instance")
  name: string;
  display_name?: string;
  group: string;
  repo_url?: string;
  post_setup_todos?: string[];
}

// For project-root kits
interface ProjectRootKitConfig extends BaseKitConfig {
  type: "project-root";
  // repo_url = URL to clone as the project-root itself
}

// For dev-instance kits (current behavior)
interface DevInstanceKitConfig extends BaseKitConfig {
  type?: "dev-instance"; // Optional for backward compatibility
  instance_template: string;
  instance_base_name: string;
  project_root_name: string;
  sub_projects?: string[];
  skip_clone?: boolean;
  skip_install?: boolean;
}

type KitConfig = ProjectRootKitConfig | DevInstanceKitConfig;

// Grouped kits by type
interface KitsByType {
  projectRoot: ProjectRootKitConfig[];
  devInstance: DevInstanceKitConfig[];
}

// Project entry from PROJECTS.md
interface ProjectEntry {
  name: string;
  group: string;
  status: string;
  notes: string;
}

// Legacy interface for backward compatibility
interface ProjectConfig extends DevInstanceKitConfig {}

interface RootConfig {
  projects: ProjectConfig[];
}

interface PortsJson {
  version: string;
  allocation: {
    next_db_port: number;
    next_backend_port: number;
    next_frontend_port: number;
    notes?: string;
  };
  projects: Record<string, {
    group: string;
    instances: Record<string, {
      human: { db: number; backend: number; frontend: number };
      agent: { db: number; backend: number; frontend: number };
    }>;
  }>;
}

interface CliOptions {
  mode?: "project" | "instance" | "workspace"; // Optional mode to jump directly to
  projectName?: string;
  instanceName?: string;
  force?: boolean;
  dryRun?: boolean;
  skipClone?: boolean;
  skipInstall?: boolean;
  workpackages?: string[]; // Optional work packages to create
}

// ============================================================
// Globals
// ============================================================

const rl = readline.createInterface({ input, output });
let sessionId: string | null = null;

// ============================================================
// Main
// ============================================================

async function main() {
  try {
    console.log("\n Smooth Setup\n");

    const options = parseArgs(process.argv.slice(2));

    // Handle workspace mode directly
    if (options.mode === "workspace") {
      await runWorkspaceSetup(options);
      await rl.close();
      return;
    }

    // Load data sources
    const existingProjects = await parseProjectsMd();
    const kits = await loadAllKits();

    // Step 1: Select or create project
    const { project, isNew } = await selectOrCreateProject(existingProjects, kits);

    // Step 2: If new project, register and optionally allocate ports
    if (isNew) {
      console.log("\n Registering new project...");
      await updateProjectsMd(project);
      console.log(`   Added to PROJECTS.md: ${project.name} (${project.group})`);

      if (await promptYesNo("\n Does this project need port allocation (for local services/databases)? [y/N] ", false)) {
        const ports = await allocatePortsForProject(project.name, project.group);
        console.log(`   Allocated ports:`);
        console.log(`     Human: db=${ports.human.db}, backend=${ports.human.backend}, frontend=${ports.human.frontend}`);
        console.log(`     Agent: db=${ports.agent.db}, backend=${ports.agent.backend}, frontend=${ports.agent.frontend}`);
      }
    }

    // Step 3: Check if project-root exists, offer to create
    const rootPath = getProjectRootPath(project.name, project.group);
    const rootExists = await pathExists(rootPath);

    if (!rootExists) {
      const rootKit = findKitForProject(kits.projectRoot, project.name, project.group);

      if (rootKit) {
        console.log(`\n Found project-root kit for ${project.name}`);
      }

      if (await promptYesNo("\n Create project-root folder? [Y/n] ", true)) {
        // Prompt for work packages if not provided via CLI and not using force mode
        let workpackages = options.workpackages;
        if (!workpackages && !options.force) {
          const wpInput = await promptInput(
            "\n Work packages (comma-separated, or empty for none): ",
            ""
          );
          if (wpInput) {
            workpackages = wpInput.split(",").map((wp) => wp.trim()).filter(Boolean);
          }
        }

        if (options.dryRun) {
          console.log(` [Dry run] Would create: ${rootPath}`);
          if (workpackages?.length) {
            console.log(` [Dry run] Would create work packages: ${workpackages.join(", ")}`);
          }
        } else {
          await setupProjectRoot(project.name, project.group, rootKit, workpackages);
          console.log(`\n Suggested next step: Edit ${rootPath}/CONTEXT.md with project details`);
        }
      } else {
        console.log("\n Skipping project-root creation.");
        await rl.close();
        return;
      }
    } else {
      console.log(`\n Project-root exists: ${rootPath}`);
    }

    // Step 4: Offer instance creation
    const instanceKit = findKitForProject(kits.devInstance, project.name, project.group);

    if (instanceKit) {
      if (await promptYesNo("\n Create a development instance? [Y/n] ", true)) {
        await runInstanceSetup(instanceKit, options);
      } else {
        console.log("\n Setup complete (no instance created).");
      }
    } else {
      console.log("\n No dev-instance kit found for this project.");
      console.log(`   To create instances, add a kit at: project-kits/${project.group}/${project.name}-kit/`);
      console.log("\n Project setup complete.");
    }

    await rl.close();
  } catch (err) {
    await rl.close();
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}

// ============================================================
// Instance Setup (existing functionality, refactored)
// ============================================================

async function runInstanceSetup(project: DevInstanceKitConfig, options: CliOptions) {
  // ========================================
  // PHASE 1: Collect all user choices
  // ========================================
  const {
    instanceName,
    instancePath,
    projectRootPath,
    ports,
  } = await prepareInstance(project, options);

  const generateDbVariant = await promptForDbVariantGeneration(instancePath, options);
  const runNpmInstall = await promptForNpmInstall(project, options);

  // ========================================
  // PHASE 2: Show plan
  // ========================================
  console.log("\n" + "=".repeat(70));
  console.log(" INSTANCE SETUP PLAN");
  console.log("=".repeat(70));
  console.log(`  Project:      ${project.display_name || project.name}`);
  console.log(`  Group:        ${project.group}`);
  console.log(`  Instance:     ${instanceName}`);
  console.log(`  Location:     ${instancePath}`);
  console.log(`  Repository:   ${project.repo_url || "(none)"}`);
  console.log(`  DB variant:   ${generateDbVariant ? "Yes" : "No"}`);
  console.log(`  npm install:  ${runNpmInstall ? "Yes" : "No"}`);
  if (ports) {
    console.log(`  Ports (human): db=${ports.human.db}, backend=${ports.human.backend}, frontend=${ports.human.frontend}`);
    console.log(`  Ports (agent): db=${ports.agent.db}, backend=${ports.agent.backend}, frontend=${ports.agent.frontend}`);
  } else {
    console.log(`  Ports:        (not allocated - add to PORTS.json)`);
  }
  console.log("=".repeat(70) + "\n");

  if (options.dryRun) {
    console.log(" Dry run only - no changes made.\n");
    return;
  }

  // ========================================
  // PHASE 3: Execute setup
  // ========================================
  console.log(" EXECUTING INSTANCE SETUP\n");

  if (generateDbVariant && ports) {
    await generateDBVariantFile(instancePath, instanceName, project, ports);
  }

  await handleClone(project, instancePath, options);

  const workspacePath = await generateWorkspaceFile(instancePath, project.project_root_name);

  if (runNpmInstall) {
    await handleInstalls(project, projectRootPath, options);
  }

  // ========================================
  // PHASE 4: Summary & next steps
  // ========================================
  console.log("\n" + "=".repeat(70));
  console.log(" INSTANCE SETUP COMPLETE");
  console.log("=".repeat(70));

  if (workspacePath) {
    const workspaceUrl = `file://${workspacePath}`;
    console.log(`\n Open workspace: \x1b]8;;${workspaceUrl}\x07${workspacePath}\x1b]8;;\x07`);
  }

  await printSessionSummary();
  await printPostSetupTodos(project, instancePath, projectRootPath);
}

// ============================================================
// Argument Parsing
// ============================================================

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--mode":
        const modeArg = argv[++i];
        if (modeArg === "project" || modeArg === "instance" || modeArg === "workspace") {
          opts.mode = modeArg;
        }
        break;
      case "project":
        // Support `ts-node src/index.ts project` syntax
        opts.mode = "project";
        break;
      case "instance":
        // Support `ts-node src/index.ts instance` syntax
        opts.mode = "instance";
        break;
      case "workspace":
        // Support `ts-node src/index.ts workspace` syntax
        opts.mode = "workspace";
        break;
      case "--project":
        opts.projectName = argv[++i];
        break;
      case "--instance":
        opts.instanceName = argv[++i];
        break;
      case "--force":
        opts.force = true;
        break;
      case "--dry-run":
        opts.dryRun = true;
        break;
      case "--skip-clone":
        opts.skipClone = true;
        break;
      case "--skip-install":
        opts.skipInstall = true;
        break;
      case "--workpackages":
        // Parse comma-separated work package names
        const wpArg = argv[++i];
        if (wpArg) {
          opts.workpackages = wpArg.split(",").map((wp) => wp.trim()).filter(Boolean);
        }
        break;
      case "--help":
        printHelp();
        process.exit(0);
      default:
        break;
    }
  }
  return opts;
}

function printHelp() {
  console.log(`smooth-setup - Scaffold projects and development instances

Usage:
  npm run setup                           Interactive setup (recommended)
  npm run setup:project                   Jump to project-root creation
  npm run setup:instance                  Jump to instance creation
  npm run setup:workspace                 Generate workspace for existing instance

Options:
  --project <name>       Pre-select project by name
  --instance <name>      Instance name (e.g., dev-1, dev-2)
  --workpackages <list>  Comma-separated work packages (e.g., wp1,wp2,wp3)
  --force                Skip prompts, use defaults
  --dry-run              Show plan only, don't execute
  --skip-clone           Skip git clone (instance setup)
  --skip-install         Skip npm install (instance setup)
  --help                 Show this help

Kit Types:
  project-root   - Template for project folder structure
  dev-instance   - Template for development instances

Kits are discovered from: ${KIT_DIR}/<group>/<project>-kit/${KIT_CONFIG_NAME}
Projects are tracked in: <project-hub>/coordination/PROJECTS.md
Ports are managed in: <project-hub>/coordination/PORTS.json
`);
}

// ============================================================
// Configuration Loading
// ============================================================

async function loadConfig(configPath: string): Promise<ProjectConfig | RootConfig> {
  const raw = await fsp.readFile(configPath, "utf8");
  if (configPath.endsWith(".yaml") || configPath.endsWith(".yml")) {
    return YAML.parse(raw);
  }
  return JSON.parse(raw);
}

async function loadProjectsFromKits(): Promise<RootConfig> {
  const kitDir = path.resolve(getToolRoot(), KIT_DIR);
  const projects: ProjectConfig[] = [];

  let groupEntries: fs.Dirent[];
  try {
    groupEntries = await fsp.readdir(kitDir, { withFileTypes: true });
  } catch {
    return { projects: [] };
  }

  // Iterate through groups
  for (const groupEntry of groupEntries) {
    if (!groupEntry.isDirectory()) continue;
    const groupName = groupEntry.name;
    const groupPath = path.join(kitDir, groupName);

    // Iterate through kits in this group
    let kitEntries: fs.Dirent[];
    try {
      kitEntries = await fsp.readdir(groupPath, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const kitEntry of kitEntries) {
      if (!kitEntry.isDirectory()) continue;
      if (!kitEntry.name.endsWith("-kit")) continue;

      const cfgPath = path.join(groupPath, kitEntry.name, KIT_CONFIG_NAME);
      if (!(await pathExists(cfgPath))) continue;

      try {
        const cfg = await loadConfig(cfgPath);
        if ((cfg as ProjectConfig).name) {
          const project = cfg as ProjectConfig;
          // Ensure group is set (can override from folder structure)
          if (!project.group) {
            project.group = groupName;
          }
          projects.push(project);
        }
      } catch (err) {
        console.warn(`Failed to load kit config ${cfgPath}: ${err instanceof Error ? err.message : err}`);
      }
    }
  }

  return { projects };
}

// ============================================================
// Project Selection
// ============================================================

async function selectProject(projects: ProjectConfig[], name?: string): Promise<ProjectConfig> {
  if (!projects.length) {
    throw new Error("No projects defined.");
  }
  if (name) {
    const found = projects.find((p) => p.name === name);
    if (!found) throw new Error(`Project ${name} not found.`);
    return found;
  }
  if (projects.length === 1) return projects[0];

  console.log("\n Select a project:");
  projects.forEach((p, idx) => {
    console.log(`  ${idx + 1}. ${p.display_name || p.name} (${p.group})`);
  });
  const answer = await rl.question(" Enter number: ");
  const idx = Number(answer) - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= projects.length) {
    throw new Error("Invalid selection.");
  }
  return projects[idx];
}

// ============================================================
// Instance Preparation
// ============================================================

async function prepareInstance(project: ProjectConfig, opts: CliOptions) {
  const projectHub = getProjectHubRoot();
  const projectRootDir = path.join(projectHub, "projects", project.group, `${project.name}-root`);

  // Ensure project-root exists
  if (!(await pathExists(projectRootDir))) {
    throw new Error(
      `Project root not found: ${projectRootDir}\n` +
      `Create it first with: cp -r _meta/templates/project-root projects/${project.group}/${project.name}-root`
    );
  }

  const instancesDir = await resolveArtifactsDir(projectRootDir);

  await ensureDir(instancesDir);

  // Determine instance name
  const baseName = project.instance_base_name || "dev";
  const { suggestedName } = await suggestIndexedName(instancesDir, baseName);

  let instanceName: string;
  if (opts.instanceName) {
    instanceName = opts.instanceName;
  } else if (opts.force) {
    instanceName = suggestedName;
  } else {
    instanceName = await promptInput(` Instance name [${suggestedName}]: `, suggestedName);
  }

  const instancePath = path.join(instancesDir, instanceName);

  // Check if instance exists
  if (await pathExists(instancePath)) {
    const reuse = opts.force || await promptYesNo(
      `\n Instance ${instanceName} already exists. Reuse it? [y/N] `,
      false
    );
    if (!reuse) {
      throw new Error("Aborted - choose a different instance name.");
    }
  } else {
    // Copy instance template
    const templatePath = await resolveInstanceTemplatePath(project);
    if (!templatePath) {
      throw new Error(`Instance template not found: ${project.instance_template}`);
    }
    await fsp.cp(templatePath, instancePath, {
      recursive: true,
      force: true,
      filter: (src) => !isGitDir(src),
    });
  }

  const projectRootPath = path.join(instancePath, project.project_root_name);

  // Load ports for this instance
  const ports = await getInstancePorts(project.name, instanceName);

  return { instanceName, instancePath, projectRootPath, ports };
}

async function resolveInstanceTemplatePath(project: ProjectConfig): Promise<string | null> {
  const toolRoot = getToolRoot();
  const templatePath = path.join(toolRoot, KIT_DIR, project.group, project.instance_template);
  if (await pathExists(templatePath)) return templatePath;
  return null;
}

// ============================================================
// Port Management
// ============================================================

async function loadPortsJson(): Promise<PortsJson | null> {
  const portsPath = path.join(getProjectHubRoot(), "coordination", "PORTS.json");
  try {
    const content = await fsp.readFile(portsPath, "utf8");
    return JSON.parse(content);
  } catch {
    return null;
  }
}

async function getInstancePorts(
  projectName: string,
  instanceName: string
): Promise<{ human: { db: number; backend: number; frontend: number }; agent: { db: number; backend: number; frontend: number } } | null> {
  const portsJson = await loadPortsJson();
  if (!portsJson) return null;

  const projectPorts = portsJson.projects[projectName];
  if (!projectPorts) return null;

  const instancePorts = projectPorts.instances[instanceName];
  if (!instancePorts) return null;

  return instancePorts;
}

// ============================================================
// Database Variant Generation
// ============================================================

async function promptForDbVariantGeneration(
  instancePath: string,
  opts: CliOptions
): Promise<boolean> {
  const dbDir = path.join(instancePath, "DB");
  const hasDbTemplate = await pathExists(dbDir);

  if (!hasDbTemplate) return false;
  if (opts.force) return true;

  console.log("\n Database Variant");
  console.log("-".repeat(50));

  const proceed = await promptYesNo(
    ` Generate DB variant configuration? [Y/n] `,
    true
  );

  if (proceed) {
    console.log(`   DB variant will be generated`);
  } else {
    console.log(`   DB variant skipped`);
  }

  return proceed;
}

async function generateDBVariantFile(
  instancePath: string,
  instanceName: string,
  project: ProjectConfig,
  ports: { human: { db: number; backend: number; frontend: number }; agent: { db: number; backend: number; frontend: number } }
): Promise<void> {
  const dbDir = path.join(instancePath, "DB");
  const templatePath = path.join(dbDir, "smooth-setup", "variant-template.env");

  if (!(await pathExists(templatePath))) {
    return;
  }

  console.log(` Generate DB variant`);

  // Read template
  const templateContent = await fsp.readFile(templatePath, "utf8");

  // Replace placeholders
  const variantContent = templateContent
    .replace(/{VARIANT}/g, instanceName)
    .replace(/{PROJECT}/g, project.name)
    .replace(/{DB_PORT}/g, String(ports.human.db))
    .replace(/{INSTANCE_PATH}/g, instancePath);

  // Create variants directory
  const variantsDir = path.join(dbDir, "variants");
  await ensureDir(variantsDir);

  // Write portainer.env file
  const portainerEnvPath = path.join(variantsDir, `${instanceName}.portainer.env`);
  await fsp.writeFile(portainerEnvPath, variantContent, "utf8");
  console.log(`   Created: ${instanceName}.portainer.env`);

  // Clean up template files
  await cleanupDbTemplateFiles(dbDir);
}

async function cleanupDbTemplateFiles(dbDir: string): Promise<void> {
  const smoothSetupDir = path.join(dbDir, "smooth-setup");
  if (await pathExists(smoothSetupDir)) {
    await fsp.rm(smoothSetupDir, { recursive: true, force: true });
  }
}

// ============================================================
// Repository Cloning
// ============================================================

async function handleClone(
  project: ProjectConfig,
  instancePath: string,
  opts: CliOptions
) {
  if (opts.skipClone || project.skip_clone) {
    console.log(" Skipping clone (flag/config).");
    return;
  }
  if (!project.repo_url) {
    console.log(" No repo_url configured; skipping clone.");
    return;
  }

  const targetPath = path.join(instancePath, project.project_root_name);
  if (await pathExists(targetPath)) {
    console.log(` Project already exists at ${project.project_root_name}/`);
    return;
  }

  const logFile = getLogFilePath("git-clone");
  console.log(` Clone repository`);

  try {
    await runCommand("git", ["clone", project.repo_url, project.project_root_name], {
      cwd: instancePath,
      silent: true,
      logFile
    });
    console.log(`   Cloned to ${project.project_root_name}/`);
  } catch (err) {
    const session = getSessionId();
    console.error(`   Failed - check logs: temporary-logs/${session}/`);
    throw err;
  }
}

// ============================================================
// Dependency Installation
// ============================================================

async function promptForNpmInstall(
  project: ProjectConfig,
  opts: CliOptions
): Promise<boolean> {
  if (opts.skipInstall || project.skip_install) return false;
  if (!project.repo_url) return false;
  if (opts.force) return true;

  console.log("\n Dependencies");
  console.log("-".repeat(50));

  const proceed = await promptYesNo(
    ` Run npm install for sub-projects? [Y/n] `,
    true
  );

  if (proceed) {
    console.log(`   Dependencies will be installed`);
  } else {
    console.log(`   npm install skipped`);
  }

  return proceed;
}

async function handleInstalls(project: ProjectConfig, projectRoot: string, opts: CliOptions) {
  if (opts.skipInstall || project.skip_install) {
    console.log(" Skipping installs (flag/config).");
    return;
  }

  // Auto-detect subfolders with package.json
  const subprojects = await findSubprojectsWithPackageJson(projectRoot);

  if (subprojects.length === 0) return;

  console.log("\n Installing Dependencies");
  console.log("-".repeat(50));

  for (const subPath of subprojects) {
    const relativePath = path.relative(projectRoot, subPath);
    const logFile = getLogFilePath(`install-${relativePath.replace(/\//g, "-")}`);
    console.log(`\n ${relativePath}...`);

    try {
      await runCommand("npm", ["install"], {
        cwd: subPath,
        silent: true,
        logFile
      });
      console.log(` ${relativePath} complete`);
    } catch (err) {
      const session = getSessionId();
      console.error(` ${relativePath} failed - check logs in: temporary-logs/${session}/`);
      throw err;
    }
  }
}

async function findSubprojectsWithPackageJson(projectRoot: string): Promise<string[]> {
  const subprojects: string[] = [];
  try {
    const entries = await fsp.readdir(projectRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.')) {
        const subPath = path.join(projectRoot, entry.name);
        const packageJsonPath = path.join(subPath, 'package.json');
        if (await pathExists(packageJsonPath)) {
          subprojects.push(subPath);
        }
      }
    }
  } catch {
    // Ignore errors
  }
  return subprojects.sort();
}

// ============================================================
// Workspace Generation
// ============================================================

async function generateWorkspaceFile(
  instancePath: string,
  projectRootName: string
): Promise<string> {
  const target = path.join(instancePath, "workspace.code-workspace");

  const folders: { name?: string; path: string }[] = [];

  // Always include project-context first (path to project-root)
  folders.push({
    name: "📁 project-context",
    path: "../..",
  });

  // Detect source repos in the instance folder
  const sourceRepos = await detectSourceRepos(instancePath);

  if (sourceRepos.length > 0) {
    for (const repo of sourceRepos) {
      folders.push({
        name: repo,
        path: repo,
      });
    }
  } else if (projectRootName) {
    // Fallback: use the expected project root name if no repos detected yet
    folders.push({
      name: projectRootName,
      path: projectRootName,
    });
  }

  const data = {
    folders,
    settings: {
      "files.exclude": {
        "**/.git": true,
        "**/node_modules": true,
      },
      "search.exclude": {
        "**/node_modules": true,
        "**/dist": true,
      },
    },
  };

  await fsp.writeFile(target, JSON.stringify(data, null, 2));
  console.log(` Create workspace`);
  return target;
}

/**
 * Detect source repositories in an instance folder.
 * Looks for directories containing .git or package.json.
 */
async function detectSourceRepos(instancePath: string): Promise<string[]> {
  const repos: string[] = [];

  try {
    const entries = await fsp.readdir(instancePath, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith(".") || entry.name === "DB" || entry.name === "config") continue;

      const dirPath = path.join(instancePath, entry.name);

      // Check for .git folder or package.json
      const hasGit = await pathExists(path.join(dirPath, ".git"));
      const hasPackageJson = await pathExists(path.join(dirPath, "package.json"));

      if (hasGit || hasPackageJson) {
        repos.push(entry.name);
      }
    }
  } catch {
    // Ignore errors
  }

  return repos.sort();
}

/**
 * Standalone workspace setup for existing instances.
 * Regenerates workspace.code-workspace in an existing instance folder.
 */
async function runWorkspaceSetup(options: CliOptions): Promise<void> {
  const existingProjects = await parseProjectsMd();

  if (existingProjects.length === 0) {
    throw new Error("No projects found in PROJECTS.md");
  }

  // Select project
  let project: ProjectEntry;
  if (options.projectName) {
    const found = existingProjects.find((p) => p.name === options.projectName);
    if (!found) {
      throw new Error(`Project "${options.projectName}" not found in PROJECTS.md`);
    }
    project = found;
  } else {
    console.log("\n Select a project:\n");
    existingProjects.forEach((p, idx) => {
      console.log(`  ${idx + 1}. ${p.name} (${p.group})`);
    });
    const answer = await rl.question("\n Enter number: ");
    const idx = Number(answer) - 1;
    if (!Number.isInteger(idx) || idx < 0 || idx >= existingProjects.length) {
      throw new Error("Invalid selection.");
    }
    project = existingProjects[idx];
  }

  // Check project-root exists
  const rootPath = getProjectRootPath(project.name, project.group);
  if (!(await pathExists(rootPath))) {
    throw new Error(`Project-root not found: ${rootPath}`);
  }

  // List instances
  const instancesDir = await resolveArtifactsDir(rootPath);
  if (!(await pathExists(instancesDir))) {
    throw new Error(`No ${ARTIFACTS_DIR} folder found in: ${rootPath}`);
  }

  const entries = await fsp.readdir(instancesDir, { withFileTypes: true });
  const instances = entries
    .filter((e) => e.isDirectory() && !e.name.startsWith("_") && !e.name.startsWith("."))
    .map((e) => e.name);

  if (instances.length === 0) {
    throw new Error("No instances found. Create an instance first.");
  }

  // Select instance
  let instanceName: string;
  if (options.instanceName) {
    if (!instances.includes(options.instanceName)) {
      throw new Error(`Instance "${options.instanceName}" not found. Available: ${instances.join(", ")}`);
    }
    instanceName = options.instanceName;
  } else {
    console.log("\n Select an instance:\n");
    instances.forEach((name, idx) => {
      console.log(`  ${idx + 1}. ${name}`);
    });
    const answer = await rl.question("\n Enter number: ");
    const idx = Number(answer) - 1;
    if (!Number.isInteger(idx) || idx < 0 || idx >= instances.length) {
      throw new Error("Invalid selection.");
    }
    instanceName = instances[idx];
  }

  const instancePath = path.join(instancesDir, instanceName);

  // Generate workspace
  console.log(`\n Generating workspace for ${project.name}/${instanceName}...`);
  const workspacePath = await generateWorkspaceFile(instancePath, "");

  console.log(`\n Workspace file created: ${workspacePath}`);
  const workspaceUrl = `file://${workspacePath}`;
  console.log(`\n Open workspace: \x1b]8;;${workspaceUrl}\x07${workspacePath}\x1b]8;;\x07`);
}

// ============================================================
// Utilities
// ============================================================

function getToolRoot(): string {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(__dirname, "..");
}

function getProjectHubRoot(): string {
  // Tool is at <project-hub>/coordination/smooth-setup/
  // So project-hub root is two levels up
  return path.resolve(getToolRoot(), "..", "..");
}

/**
 * Resolve the artifacts directory for a project-root.
 * Checks for new name (7-artifacts) first, falls back to legacy (6-instances).
 * Prints a deprecation warning when the legacy name is found.
 */
async function resolveArtifactsDir(projectRootDir: string): Promise<string> {
  const newPath = path.join(projectRootDir, ARTIFACTS_DIR);
  if (await pathExists(newPath)) {
    return newPath;
  }

  const legacyPath = path.join(projectRootDir, LEGACY_ARTIFACTS_DIR);
  if (await pathExists(legacyPath)) {
    console.warn(`\n  Warning: "${LEGACY_ARTIFACTS_DIR}/" is deprecated. Rename to "${ARTIFACTS_DIR}/".`);
    return legacyPath;
  }

  // Neither exists - return the new name (caller will create it)
  return newPath;
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await fsp.access(p);
    return true;
  } catch {
    return false;
  }
}

async function ensureDir(p: string) {
  await fsp.mkdir(p, { recursive: true });
}

function isGitDir(p: string): boolean {
  return p.split(path.sep).includes(".git");
}

async function suggestIndexedName(baseDir: string, baseName: string): Promise<{ suggestedName: string }> {
  try {
    const entries = await fsp.readdir(baseDir, { withFileTypes: true });
    const regex = new RegExp(`^${escapeRegex(baseName)}-(\\d+)$`);
    const nums = entries
      .filter((e) => e.isDirectory())
      .map((e) => {
        const m = e.name.match(regex);
        return m ? Number(m[1]) : 0;
      })
      .filter(Boolean);
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    return { suggestedName: `${baseName}-${next}` };
  } catch {
    return { suggestedName: `${baseName}-1` };
  }
}

function escapeRegex(inputStr: string): string {
  return inputStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function promptYesNo(question: string, defaultYes: boolean): Promise<boolean> {
  const answer = await rl.question(question);
  if (!answer.trim()) return defaultYes;
  const normalized = answer.trim().toLowerCase();
  if (["y", "yes"].includes(normalized)) return true;
  if (["n", "no"].includes(normalized)) return false;
  return defaultYes;
}

async function promptInput(question: string, defaultValue: string): Promise<string> {
  const answer = await rl.question(question);
  const trimmed = answer.trim();
  return trimmed || defaultValue;
}

function getSessionId(): string {
  if (!sessionId) {
    sessionId = new Date().toISOString().replace(/[:.]/g, "-").replace("T", "_");
  }
  return sessionId;
}

function getLogFilePath(operation: string): string {
  const session = getSessionId();
  const logDir = path.join(getToolRoot(), "temporary-logs", session);
  return path.join(logDir, `${operation}.log`);
}

async function runCommand(
  cmd: string,
  args: string[],
  options: { cwd?: string; silent?: boolean; logFile?: string }
): Promise<void> {
  return new Promise((resolve, reject) => {
    const stdio = options.silent ? "pipe" : "inherit";
    const child = spawn(cmd, args, {
      cwd: options.cwd,
      stdio,
    });

    let output = "";
    let errorOutput = "";

    if (options.silent) {
      if (child.stdout) {
        child.stdout.on("data", (data) => {
          output += data.toString();
        });
      }
      if (child.stderr) {
        child.stderr.on("data", (data) => {
          errorOutput += data.toString();
        });
      }
    }

    child.on("close", async (code) => {
      if (options.silent && options.logFile) {
        const timestamp = new Date().toISOString();
        const logContent = `Timestamp: ${timestamp}\nCommand: ${cmd} ${args.join(" ")}\nCWD: ${options.cwd || process.cwd()}\nExit Code: ${code}\n\n=== STDOUT ===\n${output}\n\n=== STDERR ===\n${errorOutput}\n`;
        try {
          await ensureDir(path.dirname(options.logFile));
          await fsp.writeFile(options.logFile, logContent, "utf8");
        } catch (err) {
          console.warn(`Could not write log file: ${options.logFile}`);
        }
      }

      if (code === 0) return resolve();
      reject(new Error(`${cmd} exited with code ${code}`));
    });
    child.on("error", reject);
  });
}

async function printPostSetupTodos(
  project: ProjectConfig,
  instancePath: string,
  projectRootPath: string
) {
  const todos = project.post_setup_todos || [];
  if (!todos.length) return;

  const rendered = todos.map((t) =>
    t
      .replace(/{instance}/g, instancePath)
      .replace(/{project_root}/g, projectRootPath)
  );

  console.log("\n Next Steps:\n");
  rendered.forEach((line, idx) => {
    console.log(`   ${idx + 1}. ${line}`);
  });
  console.log("");
}

async function printSessionSummary() {
  if (!sessionId) return;

  const session = getSessionId();
  const sessionDir = path.join(getToolRoot(), "temporary-logs", session);

  try {
    const files = await fsp.readdir(sessionDir);
    if (files.length > 0) {
      console.log(` Session logs saved to: temporary-logs/${session}/`);
      console.log(`   Files: ${files.join(", ")}\n`);
    }
  } catch {
    // No logs directory
  }
}

// ============================================================
// PROJECTS.md Management
// ============================================================

function getProjectsMdPath(): string {
  return path.join(getProjectHubRoot(), "coordination", "PROJECTS.md");
}

async function parseProjectsMd(): Promise<ProjectEntry[]> {
  const filePath = getProjectsMdPath();
  try {
    const content = await fsp.readFile(filePath, "utf8");
    const projects: ProjectEntry[] = [];

    // Find the Active Projects table
    const lines = content.split("\n");
    let inActiveTable = false;
    let headerPassed = false;

    for (const line of lines) {
      // Start of Active Projects section
      if (line.includes("## Active Projects")) {
        inActiveTable = true;
        continue;
      }

      // End of section (next heading or archived section)
      if (inActiveTable && (line.startsWith("## ") || line.startsWith("<!--"))) {
        break;
      }

      if (!inActiveTable) continue;

      // Skip header row and separator
      if (line.includes("| Project |") || line.includes("|---")) {
        headerPassed = true;
        continue;
      }

      // Parse table row
      if (headerPassed && line.startsWith("|") && line.trim() !== "|") {
        const cells = line.split("|").map((c) => c.trim()).filter(Boolean);
        if (cells.length >= 2 && cells[0] !== "(none yet)") {
          projects.push({
            name: cells[0],
            group: cells[1],
            status: cells[2] || "Active",
            notes: cells[3] || "",
          });
        }
      }
    }

    return projects;
  } catch {
    return [];
  }
}

async function updateProjectsMd(project: ProjectEntry): Promise<void> {
  const filePath = getProjectsMdPath();
  const content = await fsp.readFile(filePath, "utf8");
  const lines = content.split("\n");

  // Find the insertion point (after header row in Active Projects table)
  let insertIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("|---") && lines[i - 1]?.includes("| Project |")) {
      insertIndex = i + 1;
      break;
    }
  }

  if (insertIndex === -1) {
    throw new Error("Could not find Active Projects table in PROJECTS.md");
  }

  // Create new row
  const newRow = `| ${project.name} | ${project.group} | ${project.status} | ${project.notes} |`;
  lines.splice(insertIndex, 0, newRow);

  await fsp.writeFile(filePath, lines.join("\n"), "utf8");
}

function extractGroupsFromProjects(projects: ProjectEntry[]): string[] {
  const groups = new Set<string>();
  for (const p of projects) {
    if (p.group) groups.add(p.group);
  }
  return Array.from(groups).sort();
}

// ============================================================
// Port Allocation
// ============================================================

function getPortsJsonPath(): string {
  return path.join(getProjectHubRoot(), "coordination", "PORTS.json");
}

async function savePortsJson(portsJson: PortsJson): Promise<void> {
  const filePath = getPortsJsonPath();
  await fsp.writeFile(filePath, JSON.stringify(portsJson, null, 2) + "\n", "utf8");
}

async function allocatePortsForProject(
  projectName: string,
  group: string
): Promise<{ human: { db: number; backend: number; frontend: number }; agent: { db: number; backend: number; frontend: number } }> {
  const portsJson = await loadPortsJson();
  if (!portsJson) {
    throw new Error("PORTS.json not found");
  }

  // Check if project already has ports
  if (portsJson.projects[projectName]) {
    console.log(`   Ports already allocated for ${projectName}`);
    return {
      human: {
        db: portsJson.allocation.next_db_port - 2,
        backend: portsJson.allocation.next_backend_port - 2,
        frontend: portsJson.allocation.next_frontend_port - 2,
      },
      agent: {
        db: portsJson.allocation.next_db_port - 1,
        backend: portsJson.allocation.next_backend_port - 1,
        frontend: portsJson.allocation.next_frontend_port - 1,
      },
    };
  }

  // Get next available ports
  const human = {
    db: portsJson.allocation.next_db_port,
    backend: portsJson.allocation.next_backend_port,
    frontend: portsJson.allocation.next_frontend_port,
  };
  const agent = {
    db: human.db + 1,
    backend: human.backend + 1,
    frontend: human.frontend + 1,
  };

  // Update allocation counters (+2 for human+agent)
  portsJson.allocation.next_db_port += 2;
  portsJson.allocation.next_backend_port += 2;
  portsJson.allocation.next_frontend_port += 2;

  // Add project entry (instances will be added during instance setup)
  portsJson.projects[projectName] = {
    group,
    instances: {},
  };

  // Save
  await savePortsJson(portsJson);

  return { human, agent };
}

// ============================================================
// Project Root Setup
// ============================================================

function getProjectRootPath(projectName: string, group: string): string {
  return path.join(getProjectHubRoot(), "projects", group, `${projectName}-root`);
}

async function setupProjectRoot(
  projectName: string,
  group: string,
  kit: ProjectRootKitConfig | null,
  workpackages?: string[]
): Promise<string> {
  const targetPath = getProjectRootPath(projectName, group);

  // Ensure group directory exists
  await ensureDir(path.dirname(targetPath));

  if (kit?.repo_url) {
    // Clone from kit's repo_url
    console.log(` Cloning project-root from ${kit.repo_url}...`);
    const logFile = getLogFilePath("git-clone-root");
    await runCommand("git", ["clone", kit.repo_url, targetPath], {
      silent: true,
      logFile,
    });
  } else {
    // Copy generic template
    console.log(` Copying project-root template...`);
    const templatePath = path.join(getProjectHubRoot(), "_meta", "templates", "project-root");
    if (!(await pathExists(templatePath))) {
      throw new Error(`Project-root template not found at: ${templatePath}`);
    }
    await fsp.cp(templatePath, targetPath, {
      recursive: true,
      filter: (src) => !isGitDir(src),
    });
  }

  // Setup work packages if specified
  if (workpackages && workpackages.length > 0) {
    await setupWorkPackages(targetPath, workpackages);
  }

  console.log(`   Created: ${targetPath}`);
  return targetPath;
}

/**
 * Setup work packages structure in a project-root.
 * Creates scoped subfolders and WORKPACKAGES.md.
 */
async function setupWorkPackages(projectRootPath: string, workpackages: string[]): Promise<void> {
  console.log(` Setting up work packages: ${workpackages.join(", ")}`);

  // Folders that support work package scoping
  const scopedFolders = ["1-concepts", "2-knowledge"];

  // Create scoped subfolders
  for (const folder of scopedFolders) {
    const folderPath = path.join(projectRootPath, folder);

    // Create _root subfolder
    await ensureDir(path.join(folderPath, "_root"));

    // Create work package subfolders
    for (const wp of workpackages) {
      await ensureDir(path.join(folderPath, wp));
    }
  }

  // Copy and customize WORKPACKAGES.md template
  const templatePath = path.join(getProjectHubRoot(), "ai-workflow", "templates", "WORKPACKAGES.md");
  const targetPath = path.join(projectRootPath, "WORKPACKAGES.md");

  if (await pathExists(templatePath)) {
    let content = await fsp.readFile(templatePath, "utf8");

    // Generate work package definitions
    const wpDefinitions = workpackages.map((wp, idx) => {
      return `### ${wp.toUpperCase()}: [Name]
- **Lead:** [name or role]
- **Scope:** [brief description of what this WP covers]
- **Status:** Planning`;
    }).join("\n\n");

    // Replace template content with actual work packages
    const customContent = `# Work Packages

This project uses work packages to organize semi-independent components.

---

## Work Package Definitions

${wpDefinitions}

### _root
- **Scope:** Project-wide concerns, cross-cutting items, governance
- **Status:** Always present (implicit)

---

## Folder Structure

\`\`\`
${path.basename(projectRootPath)}/
├── WORKPACKAGES.md          ← This file
├── 1-concepts/
│   ├── _root/               ← Project-wide concepts
${workpackages.map((wp) => `│   └── ${wp}/`).join("\n")}
├── 2-knowledge/
│   ├── _root/
│   │   └── architecture.md  ← Overall architecture
${workpackages.map((wp) => `│   └── ${wp}/`).join("\n")}
└── 5-work/
    └── 001-feat-[${workpackages[0] || "wp"}]-example/
\`\`\`

---

## Work Item Naming

With work packages, work items use optional scope prefix:

| Pattern | Example | Scope |
|---------|---------|-------|
| \`NNN-TYPE-[scope]-name\` | \`001-feat-[${workpackages[0] || "wp1"}]-setup\` | ${workpackages[0]?.toUpperCase() || "WP1"} |
| \`NNN-TYPE-[root]-name\` | \`002-maint-[root]-governance\` | Project-wide |
| \`NNN-TYPE-name\` | \`003-bug-fix-typo\` | Implicit _root |

---

*Edit this file to describe each work package's scope and ownership.*
`;

    await fsp.writeFile(targetPath, customContent, "utf8");
    console.log(`   Created: WORKPACKAGES.md`);
  }

  console.log(`   Created work package folders: _root, ${workpackages.join(", ")}`);
}

// ============================================================
// Kit Loading (by type)
// ============================================================

async function loadAllKits(): Promise<KitsByType> {
  const kitDir = path.resolve(getToolRoot(), KIT_DIR);
  const result: KitsByType = {
    projectRoot: [],
    devInstance: [],
  };

  let groupEntries: fs.Dirent[];
  try {
    groupEntries = await fsp.readdir(kitDir, { withFileTypes: true });
  } catch {
    return result;
  }

  // Iterate through groups
  for (const groupEntry of groupEntries) {
    if (!groupEntry.isDirectory()) continue;
    const groupName = groupEntry.name;
    const groupPath = path.join(kitDir, groupName);

    // Iterate through kits in this group
    let kitEntries: fs.Dirent[];
    try {
      kitEntries = await fsp.readdir(groupPath, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const kitEntry of kitEntries) {
      if (!kitEntry.isDirectory()) continue;
      if (!kitEntry.name.endsWith("-kit")) continue;

      const cfgPath = path.join(groupPath, kitEntry.name, KIT_CONFIG_NAME);
      if (!(await pathExists(cfgPath))) continue;

      try {
        const cfg = (await loadConfig(cfgPath)) as KitConfig;
        if (!cfg.name) continue;

        // Ensure group is set
        if (!cfg.group) {
          cfg.group = groupName;
        }

        // Categorize by type (default to dev-instance for backward compatibility)
        if (cfg.type === "project-root") {
          result.projectRoot.push(cfg as ProjectRootKitConfig);
        } else {
          result.devInstance.push(cfg as DevInstanceKitConfig);
        }
      } catch (err) {
        console.warn(`Failed to load kit config ${cfgPath}: ${err instanceof Error ? err.message : err}`);
      }
    }
  }

  return result;
}

function findKitForProject<T extends KitConfig>(
  kits: T[],
  projectName: string,
  group: string
): T | null {
  // First try exact match by name and group
  let kit = kits.find((k) => k.name === projectName && k.group === group);
  if (kit) return kit;

  // Then try by name only
  kit = kits.find((k) => k.name === projectName);
  if (kit) return kit;

  return null;
}

// ============================================================
// Unified Interactive Flow
// ============================================================

async function selectOrCreateProject(
  existingProjects: ProjectEntry[],
  kits: KitsByType
): Promise<{ project: ProjectEntry; isNew: boolean }> {
  console.log("\n Select a project:\n");

  // List existing projects
  existingProjects.forEach((p, idx) => {
    console.log(`  ${idx + 1}. ${p.name} (${p.group})`);
  });
  console.log(`  ${existingProjects.length + 1}. [Create new project]`);

  const answer = await rl.question("\n Enter number: ");
  const idx = Number(answer) - 1;

  if (idx === existingProjects.length) {
    // Create new project
    return await createNewProject(existingProjects, kits);
  }

  if (!Number.isInteger(idx) || idx < 0 || idx >= existingProjects.length) {
    throw new Error("Invalid selection.");
  }

  return { project: existingProjects[idx], isNew: false };
}

async function createNewProject(
  existingProjects: ProjectEntry[],
  kits: KitsByType
): Promise<{ project: ProjectEntry; isNew: boolean }> {
  console.log("\n Create New Project\n");

  // Get project name
  const name = await promptInput(" Project name: ", "");
  if (!name) {
    throw new Error("Project name is required.");
  }

  // Check if project already exists
  if (existingProjects.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new Error(`Project "${name}" already exists in PROJECTS.md`);
  }

  // Get group
  const existingGroups = extractGroupsFromProjects(existingProjects);
  let group: string;

  if (existingGroups.length > 0) {
    console.log("\n Select a group:\n");
    existingGroups.forEach((g, idx) => {
      console.log(`  ${idx + 1}. ${g}`);
    });
    console.log(`  ${existingGroups.length + 1}. [Create new group]`);

    const groupAnswer = await rl.question("\n Enter number: ");
    const groupIdx = Number(groupAnswer) - 1;

    if (groupIdx === existingGroups.length) {
      group = await promptInput(" New group name: ", "");
      if (!group) {
        throw new Error("Group name is required.");
      }
    } else if (Number.isInteger(groupIdx) && groupIdx >= 0 && groupIdx < existingGroups.length) {
      group = existingGroups[groupIdx];
    } else {
      throw new Error("Invalid selection.");
    }
  } else {
    group = await promptInput(" Group name: ", "personal");
  }

  return {
    project: {
      name,
      group,
      status: "Active",
      notes: "Created via smooth-setup",
    },
    isNew: true,
  };
}

// ============================================================
// Entry Point
// ============================================================

main();
