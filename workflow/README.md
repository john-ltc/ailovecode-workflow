# AILoveCode Workflow

This project uses a lightweight, file-based workflow for AI-assisted development. The detailed behavior and permission rules are in `guidelines.md`.

## Core Files

- `task.md` — user-owned source of truth; AI does not modify it unless explicitly requested.
- `implementation-plan.md` — planning, decisions, testing, and progress; AI updates it only after an explicit planning request.
- `supporting-materials/` — task-local references.
- `artifacts/` — optional AI-generated task files; created only when needed, unless the user specifies another location. Examples include documents, reports, analysis, discussion notes, tables, and diagrams.
- `reviews/` — timestamped Developer Task Review reports created only when reviews are completed.

`show-task` includes generated artifacts in text output and the JSON `artifacts.generated_artifacts` array; missing directories yield an empty array.

## Human and AI Workflow

Send these prompts to your coding agent. Include the full task-folder path when the active task is unclear. The agent follows `guidelines.md` and uses the official commands where available.

```text
Create Task → Write task.md → Understand → Plan → Implement → Validate
→ Review the Task → Commit/Push/PR → Review the PR → Merge and Clean Up
```

### 1. Create Task

**Human → AI**

```text
Create task "add-user-profile"
```

Outcome: a new task folder with a `task.md` template, an empty `implementation-plan.md`, and `supporting-materials/`.

### 2. Write Requirements

**Human**

Write your task prompt in `task.md`.

### 3. Understand the Task

**Human → AI**

```text
Understand the task.
```

Outcome: a task summary, key requirements, and clarifications. Discuss open questions in chat.

### 4. Create Plan

**Human → AI**

```text
Create plan
```

Outcome: milestones, steps, and a testing approach in `implementation-plan.md`. Review the plan and request changes before implementation. Understanding alone does not start planning or implementation.

### 5. Implement the Plan

**Human → AI**

```text
Implement it
```

Outcome: implementation changes, relevant checks, and progress updates.

### 6. Development Checkpoint

**Human**

For larger work, the AI pauses at a meaningful testable stage and provides test steps. Test it, then reply:

```text
It work. Continue.
```

If something fails, request a fix and retest. When implementation is complete, test the finished behavior against your requirements, even if no checkpoint was needed.

### 7. Review the Task

**Human → AI (Developer)**

```text
Review the task
```

Outcome: Developer Task Review findings for task alignment, plan alignment, and engineering quality, saved as a timestamped report in the task's `reviews/` folder. Request fixes separately, then review again as needed.

### 8. Commit, Push, and Create a PR

**Human → AI (Developer)**

Send each prompt separately when ready:

```text
Commit the changes
```

```text
Push the branch
```

```text
Create a pull request
```

Outcome: each requested action is performed and reported. One action does not authorize the next.

### 9. Review the PR

**Human → AI (Reviewer)**

```text
Review the PR
```

Outcome: an independent, private review with findings and a verdict. It is submitted to the PR only when you explicitly ask.

### 10. Merge and Clean Up

**Human → AI (Maintainer / Approver)**

**Code and tasks in one repository:**

```text
Merge this PR.
```

Outcome: the AI checks that the task files are saved in Git history, removes the task folder on the PR branch, commits and pushes the cleanup, re-checks, and merges. Clicking Merge in the Git host does not run this cleanup.

**Code and tasks in separate repositories:** merge the implementation PR first. Then, in the task repository:

```text
Clean up task <full-task-folder-name> in <task-repository>.
```

Then request a commit and push (or a cleanup PR) for that cleanup. The code merge and task cleanup are separate results.

Where repository policy permits, the [Direct-Merge Flow](#direct-merge-flow) can replace steps 8 to 10. See [PR Flow](#pr-flow) and [Split-Repository Workflow](#split-repository-workflow) for details.

## Commands

```bash
npx ailovecode-workflow create-task "task name"
npx ailovecode-workflow list-tasks [--all | --completed] [--json]
npx ailovecode-workflow show-task <task> [--json]
npx ailovecode-workflow review-context [base] [--json]
```

Use official commands first. Manual filesystem or Git inspection is a fallback when a command is unavailable or fails.

### List Tasks

```bash
npx ailovecode-workflow list-tasks
npx ailovecode-workflow list-tasks --all
npx ailovecode-workflow list-tasks --completed
npx ailovecode-workflow list-tasks --all --json
```

The default view lists Active task folders. `--all` shows Active, Deleted Pending Commit, Deleted Pending Push, and Historical sections. `--completed` shows all three non-active sections; it is a task-folder lifecycle view and does not prove implementation completion or merge.

JSON always contains separate `active`, `deleted_pending_commit`, `deleted_pending_push`, and `historical` arrays. The previous `completed` field is intentionally removed. Results preserve full folder names and are sorted deterministically.

Listing is read-only and never fetches. Historical means the deletion commit is reachable from the configured upstream's locally available ref. With no usable upstream, committed deletions remain Deleted Pending Push and the command warns that push state cannot be confirmed. Fetch separately when fresher remote knowledge is required.

### Show Task

```bash
npx ailovecode-workflow show-task 20260913T1015_fix-payment-validation
npx ailovecode-workflow show-task 20260913T1015_fix-payment-validation --json
```

Use `show-task <task> --json` first when inspecting, summarizing, explaining, revisiting, or casually reviewing a specific task. It returns the latest current lifecycle with stable top-level `task`, `status`, `artifacts`, and `git` fields. Active artifacts come from the working tree; deleted artifacts come from the most recent committed task package immediately before the current deletion.

Small UTF-8 text files up to 256 KiB may include content. Binary and larger files return metadata only. Active untracked and ignored files are included and marked as not Git-recoverable. Unavailable Git metadata is `null`.

The command is read-only, offline, provider-neutral, never fetches, and uses the same lifecycle classification as `list-tasks`. It retrieves context only; interpretation belongs to the coding agent, and formal Developer Task Review remains separate.

### Developer Task Review Context

```bash
npx ailovecode-workflow review-context main
npx ailovecode-workflow review-context main --json
```

The command collects `<base>...HEAD` context and task-to-report-path mappings. It does not perform a review or write a file. Developer Task Review reports remain under:

```text
workflow/tasks/<task-id>/reviews/YYYYMMDDTHHMMSS.md
```

## Roles

- **Developer** — understand, plan, implement, validate, perform Developer Task Review, commit/push, create PRs, and prepare PR summaries.
- **Reviewer** — independently review actual pull requests.
- **Maintainer / Approver** — authorize and perform final integration and destructive task cleanup.

Developer Task Review asks: “Did we implement the task correctly?” Its reports are task-local.

PR Review asks: “Is this pull request safe to merge?” It is read-only/private by default. It is submitted to the PR provider only when explicitly requested and is never stored in the task-local `reviews/` directory.

## Permission Rules

Commit, push, PR creation, PR-review submission, approval, request changes, PR merge, direct branch merge, and destructive cleanup require explicit user intent. One action never authorizes a later action or the same action in another repository.

## PR Flow

```text
Developer
Create Task → Understand → Plan → Implement → Validate
→ Developer Task Review → Commit/Push → Create PR → PR Summary

Reviewer
PR Review (read-only) → optionally submit when explicitly requested

Maintainer / Approver
Explicit merge authorization → final checks
→ same-repository task cleanup and cleanup commit/push
→ re-check → merge PR
```

Keep the task folder while the PR is open. Cleanup occurs only at final integration, after explicit authorization and preservation checks. Re-check before destructive and final steps. If cleanup succeeds but merge fails, report partial completion and do not claim integration succeeded.

## Direct-Merge Flow

```text
Developer
Create Task → Understand → Plan → Implement → Validate
→ Developer Task Review → Commit/Push

Maintainer / Approver
Explicit direct-merge authorization → repository-policy and final checks
→ same-repository task cleanup and cleanup commit/push
→ re-check → merge source into target → push target as authorized
```

Do not direct-merge when repository policy requires a PR. Direct flow has no PR summary, conversation, or PR Review history.

## Split-Repository Workflow

Configure a separate implementation repository from the workflow task repository:

```bash
npx ailovecode-workflow configure-dev "path/to/implementation-project"
```

The workflow task repository owns tasks, plans, supporting materials, Developer Task Review reports, and task cleanup. The implementation repository owns source, tests, validation, implementation Git history, and its PR/direct merge.

Implementation integration and workflow-task cleanup are separate operations:

1. Complete and verify the implementation integration under that repository's policy and explicit authorization.
2. Do not delete or manufacture a task folder in an implementation repository that does not own it.
3. With separate explicit authorization, re-check the task repository, committed history, task association, and integration result.
4. Delete, commit, push, and integrate cleanup according to the workflow repository's own policy and authorization.
5. Report both repositories' results independently.

For split Developer Task Review, collect the implementation diff in the implementation repository and combine it with the task/plan in the workflow repository. `review-context` does not automatically combine repositories.

## Legacy Cleanup

Legacy cleanup is explicit and conservative:

1. Identify an exact task using its full folder name.
2. Assess whether it appears completed, superseded, or still active.
3. Verify committed task, plan, review, and supporting-material history remains reachable.
4. Detect ignored, untracked, or uncommitted-only files that Git cannot recover.
5. Verify related integration when possible and present uncertainty.
6. Present the cleanup assessment before deletion.
7. Delete only after explicit authorization and commit the deletion.

Do not silently bundle unrelated tasks or remove uncertain candidates.

## Historical Context

```text
Current workflow/tasks/ = active or still-relevant working context
PR description         = Developer's final summary
Git history            = reachable committed task/plan/review context
PR conversation        = submitted PR Review history
```

Deleted artifacts are recoverable only when committed and still reachable. Historical task status reflects locally known upstream reachability and does not prove successful implementation or merge. No archive directory or provider-specific merge strategy is required, but agents should warn when a strategy can make historical artifacts harder to trace.
