#!/usr/bin/env node
/**
 * Smooth Setup - CLI for creating isolated development instances
 *
 * Designed to run from: <project-hub>/coordination/smooth-setup/
 * Creates instances in: <project-hub>/projects/<group>/<project>-root/6-instances/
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

// ============================================================
// Types
// ============================================================

interface SubProject {
  path: string;
  install_command?: string;
}

interface ProjectConfig {
  name: string;
  display_name?: string;
  group: string;
  repo_url?: string;
  instance_template: string;
  instance_base_name: string;
  project_root_name: string;
  sub_projects?: string[];
  post_setup_todos?: string[];
  skip_clone?: boolean;
  skip_install?: boolean;
}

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
  configPath?: string;
  projectName?: string;
  instanceName?: string;
  force?: boolean;
  dryRun?: boolean;
  skipClone?: boolean;
  skipInstall?: boolean;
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
    const config = await loadProjectsFromKits();

    if (config.projects.length === 0) {
      throw new Error(`No project kits found in ${KIT_DIR}/<group>/<project>-kit/`);
    }

    const project = await selectProject(config.projects, options.projectName);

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
    console.log(" SETUP PLAN");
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
      await rl.close();
      return;
    }

    // ========================================
    // PHASE 3: Execute setup
    // ========================================
    console.log(" EXECUTING SETUP\n");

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
    console.log(" SETUP COMPLETE");
    console.log("=".repeat(70));

    if (workspacePath) {
      const workspaceUrl = `file://${workspacePath}`;
      console.log(`\n Open workspace: \x1b]8;;${workspaceUrl}\x07${workspacePath}\x1b]8;;\x07`);
    }

    await printSessionSummary();
    await printPostSetupTodos(project, instancePath, projectRootPath);

    await rl.close();
  } catch (err) {
    await rl.close();
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}

// ============================================================
// Argument Parsing
// ============================================================

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--config":
        opts.configPath = argv[++i];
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
  console.log(`smooth-setup - Create isolated development instances

Usage:
  npm run setup                           Interactive setup
  npm run setup -- --project <name>       Specify project
  npm run setup -- --instance <name>      Specify instance name

Options:
  --project <name>     Project name from kit config
  --instance <name>    Instance name (e.g., dev-1, dev-2)
  --force              Skip prompts, use defaults
  --dry-run            Show plan only, don't execute
  --skip-clone         Skip git clone
  --skip-install       Skip npm install
  --help               Show this help

Project Kits:
  Kits are discovered from: ${KIT_DIR}/<group>/<project>-kit/${KIT_CONFIG_NAME}

Ports:
  Ports are read from: <project-hub>/coordination/PORTS.json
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
  const instancesDir = path.join(projectRootDir, "6-instances");

  // Ensure project-root exists
  if (!(await pathExists(projectRootDir))) {
    throw new Error(
      `Project root not found: ${projectRootDir}\n` +
      `Create it first with: cp -r _meta/templates/project-root projects/${project.group}/${project.name}-root`
    );
  }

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
  const projectRoot = path.join(instancePath, projectRootName);

  const folders: { name?: string; path: string }[] = [];

  try {
    const projectEntries = await fsp.readdir(projectRoot, { withFileTypes: true });
    const projectSubfolders = projectEntries
      .filter((e) => e.isDirectory() && !e.name.startsWith("."))
      .map((e) => ({ name: e.name, path: `${projectRootName}/${e.name}` }))
      .sort((a, b) => a.name!.localeCompare(b.name!));

    folders.push(...projectSubfolders);
  } catch {
    folders.push({ path: projectRootName });
  }

  const data = {
    folders,
    settings: {},
  };

  await fsp.writeFile(target, JSON.stringify(data, null, 2));
  console.log(` Create workspace`);
  return target;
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
// Entry Point
// ============================================================

main();
