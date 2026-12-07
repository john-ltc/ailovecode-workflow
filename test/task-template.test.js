const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const cli = path.resolve(__dirname, "..", "bin", "ailovecode-workflow.js");

function makeProject(t) {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "ailovecode-template-"));
  t.after(() => fs.rmSync(project, { recursive: true, force: true }));
  return project;
}

function run(project, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: project,
    encoding: "utf8",
    windowsHide: true,
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test("creates tasks with only the prompt heading and an empty plan", (t) => {
  const project = makeProject(t);
  run(project, "init");
  run(project, "create-task", "Update task prompt template");

  const tasks = path.join(project, "workflow", "tasks");
  const folders = fs.readdirSync(tasks);
  assert.equal(folders.length, 1);
  assert.match(folders[0], /^\d{8}T\d{4}_update-task-prompt-template$/);
  const task = path.join(tasks, folders[0]);
  assert.equal(fs.readFileSync(path.join(task, "task.md"), "utf8"), "# Task Prompt\n\n");
  assert.equal(fs.readFileSync(path.join(task, "implementation-plan.md"), "utf8"), "");
  assert.ok(fs.statSync(path.join(task, "supporting-materials")).isDirectory());
  assert.equal(fs.existsSync(path.join(task, "artifacts")), false);

  const model = JSON.parse(run(project, "show-task", folders[0], "--json"));
  assert.equal(model.artifacts.task_md.content, "# Task Prompt\n\n");
  assert.deepEqual(model.artifacts.generated_artifacts, []);
  assert.equal(fs.existsSync(path.join(task, "artifacts")), false);
});

test("init and update preserve and retrieve legacy and flexible task documents", (t) => {
  const project = makeProject(t);
  run(project, "init");

  const documents = [
    ["20261207T1200_legacy", "## Context\n\nExisting project.\n\n## Request\n\nKeep it working.\n\n## Reference\n\nnotes.txt\n"],
    ["20261207T1201_custom", "# Constraints\n\nKeep the API stable.\n\n## Evidence\n\nReference: notes.txt\n\n# Desired outcome\n\nAdd search.\n"],
    ["20261207T1202_free-form", "Add search. Keep the API stable.\nReference: notes.txt\nSupporting material: example payload.\n"],
  ];

  for (const [name, content] of documents) {
    const task = path.join(project, "workflow", "tasks", name);
    fs.mkdirSync(task);
    fs.writeFileSync(path.join(task, "task.md"), content);
    fs.writeFileSync(path.join(task, "implementation-plan.md"), "Existing AI plan.\n");
  }

  // Simulate previously installed guidance; update must refresh it without migrating tasks.
  const guidelines = path.join(project, "workflow", "guidelines.md");
  fs.writeFileSync(guidelines, "Old installed guidance.\n");
  run(project, "init");
  run(project, "update");
  assert.equal(
    fs.readFileSync(guidelines, "utf8"),
    fs.readFileSync(path.resolve(__dirname, "..", "workflow", "guidelines.md"), "utf8")
  );

  for (const [name, content] of documents) {
    const task = path.join(project, "workflow", "tasks", name);
    assert.equal(fs.readFileSync(path.join(task, "task.md"), "utf8"), content);
    assert.equal(fs.readFileSync(path.join(task, "implementation-plan.md"), "utf8"), "Existing AI plan.\n");
    assert.equal(fs.existsSync(path.join(task, "supporting-materials")), false);
    const model = JSON.parse(run(project, "show-task", name, "--json"));
    assert.equal(model.status, "Active");
    assert.equal(model.artifacts.task_md.content, content);
    assert.deepEqual(model.artifacts.supporting_materials, []);
    assert.deepEqual(model.artifacts.generated_artifacts, []);
    assert.equal(fs.existsSync(path.join(task, "artifacts")), false);
  }
});

test("init and update preserve existing generated artifacts", (t) => {
  const project = makeProject(t);
  run(project, "init");
  const name = "20261207T1300_generated-files";
  const task = path.join(project, "workflow", "tasks", name);
  const artifacts = path.join(task, "artifacts");
  fs.mkdirSync(artifacts, { recursive: true });
  const report = path.join(artifacts, "report.html");
  const content = "<p>Existing analysis</p>\n";
  fs.writeFileSync(report, content);

  run(project, "init");
  run(project, "update");

  assert.equal(fs.readFileSync(report, "utf8"), content);
  const model = JSON.parse(run(project, "show-task", name, "--json"));
  assert.equal(model.artifacts.generated_artifacts.length, 1);
  assert.equal(model.artifacts.generated_artifacts[0].content, content);
});
