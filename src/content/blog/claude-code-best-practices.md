---
title: Claude Code best practices with an example
description: A summary of Claude Code best practices from three claude.dev articles
pubDate: 2026-12-22
tags: [anthropic, claude-code, opus-55]
draft: false
socialImage: /images/claude-code-best-practices-card.png
commentId: claude-code-opus55-best-practices
---

## Overview

I have been reading articles on the [Claude Dev blog](https://claude.dev/) and [Addy Osmani's articles on X](https://x.com/addyosmani/articles), and [this best practices article by Lydia](https://claude.dev/blog/rethinking-claude-code-best-practices/) stood out. It was insightful, considering that the Claude Code team ships software that is about 90% written by Claude itself! My engineering team is also in the same boat, so I wanted to learn the best practices for shipping with Claude Code and share them with everyone.

I asked Opus 5.5 to create a summary so that I can refer back to it whenever needed. At the end of this article there is an example and a prompt that can do all this setup.

The summary was generated from the following articles:

| Article | Authors | Published | Core idea |
| --- | --- | --- | --- |
| [Rethinking Claude Code best practices](https://claude.dev/blog/rethinking-claude-code-best-practices/) | Lydia Hallie | Dec 16, 2026 | Spend effort on the setup (instructions, permissions, sandbox, checks, CI) rather than prompt wording |
| [How the Claude Code team thinks about verification](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/) | Addy Osmani | Nov 16, 2026 | Verification loops let you delegate more; treat the checks as a system of their own |
| [How the Claude Code team does code review](https://claude.dev/blog/solving-code-review-at-anthropic/) | Addy Osmani, Morgan Westlee Lunt, Qing Wang | Oct 15, 2026 | Layered automated review, with human approval scaled to risk and revert rate as the guardrail |

> At the time of writing, Opus 5.6 has just launched. I will share my initial impressions in the next post.

The guide covers the practices in three sections (working with Claude Code, verification, code review), in the order they happen to a change. It then applies every one of them to **InvoiceHub**, a sample ASP.NET Core invoicing service, and ends with a checklist.

## Working with Claude Code: steering, approving, containing, orchestrating

Turn every human job in the loop into a setting or a check: CLAUDE.md steers, auto mode approves, deny rules and the sandbox say no, and a coordinator session starts the work. The table maps each old human job to what replaces it.

| Old human job | What replaces it |
| --- | --- |
| Steering | The model, guided by a lean CLAUDE.md |
| Approving each command | Auto mode (a classifier model) |
| Saying no | Deny rules, the sandbox, the environment |
| Checking output | Tests, hooks, CI and a fresh reviewer |
| Starting sessions | You, or a coordinator session |

### 1. Keep CLAUDE.md short and write down only what the code can’t tell Claude

Newer models follow instructions closely, so shouting in CLAUDE.md over-applies. In the best-practices article, a line like “IMPORTANT: always use the auth helper” makes Claude use the helper in places where it was never wanted.

- **Remove** descriptions of folder structure (they go stale), “think hard” (use the effort setting), ALL CAPS MUST/NEVER, step-by-step procedures (state the goal; move real procedures such as a release into a skill), and anything a linter or hook can check.
- **Keep** what is invisible in the code: the exact test command, a legacy service nothing references.
- **Explain why.** “Use the auth helper in API routes, because it refreshes expired tokens” also tells Claude where the helper isn’t needed.
- **Audit regularly.** `/doctor prompt-audit` reviews CLAUDE.md and skills against the current model and changes nothing until you approve. `/context` shows how much context the instruction files use.
- **Promote hard rules.** “Never” and “always” are still judgement calls for the model. A rule that must hold goes into a deny rule, a hook or a CI check, and a plain sentence stays in CLAUDE.md.

### 2. Let auto mode approve, and tell it what you trust

Auto mode is now the default. A second model reviews almost every action except reading and editing project files. It allows routine work such as running tests and blocks risky actions such as force pushes unless you asked for them. After three blocks in a row, or twenty in total, it asks you.

- It lowers risk without removing it. In the article’s study, about 14% of people caught a planted dangerous command and auto mode blocked 89%. Review production infrastructure changes yourself.
- **Clean out old allow rules** with `/permissions`. Auto mode ignores very broad ones such as `Bash(*)`, but specific ones skip the classifier: `Bash(git push *)` also matches `git push --force`.
- **State your trust** under `autoMode` in `~/.claude/settings.json`: `environment` (trusted repos, buckets, domains), `allow`, `soft_deny` (blocked unless asked), `hard_deny` (always blocked). Keep `"$defaults"` in each list, or you replace Anthropic’s defaults.
- Helpers: `/auto-mode-setup` drafts the config, `claude auto-mode critique` finds vague or duplicate rules, and `claude auto-mode defaults` prints the built-in ones.

### 3. Use deny rules for anything you can’t undo

The test is: if Claude gets this wrong once, can you take it back? Bad code can be reverted, so leave it to the model. A leaked key or discarded uncommitted work can’t, so it needs a rule. Deny rules are checked before the classifier, and a chat instruction such as “don’t push yet” can be lost when a long session is compacted.

- Commit team rules to `.claude/settings.json` at the repo root, and start Claude from the repo root so they load.
- Typical entries: `Read(/.env)`, `Bash(git * --hard*)`, `Bash(git clean *)`, `Bash(gh pr merge *)`, and publish or deploy commands.
- Know the gaps. Bash rules match command text only, so `sh -c '…'` and other spellings slip past to the classifier. `Read(/.env)` covers only the root file. `grep -r` or `source .env` can still expose secrets.
- Put home-folder key rules such as `Read(~/.ssh/**)` and `Read(~/.aws/**)` in your user settings, and check everything in `/permissions` in a new session.

### 4. Limit what commands can reach with the sandbox

Deny rules only see command text. A harmless-looking `dotnet test` can run a dependency that reads `.env` or sends data out. `/sandbox` has the operating system enforce which files commands may read and write and which hosts they may reach, for everything they launch.

- Recommended user settings: `enabled: true`, `failIfUnavailable: true`, `allowUnsandboxedCommands: false`, `autoAllowBashIfSandboxed: false`, and strip secret environment variables with `credentials.envVars`.
- It catches mistakes but isn’t a security boundary. Review a cloned repo’s own `.claude/settings.json`, which can loosen it. Never exclude your test runner via `sandbox.excludedCommands`. Native Windows has no sandbox; Linux and WSL2 need `bubblewrap` and `socat`.

### 5. Run long work in cloud sessions, and orchestrate with threads

- A **cloud session** gets its own machine and a fresh clone, with no `.env` or SSH keys. Network access is limited to package registries and GitHub by default. API keys go in as network secrets, which Claude can use without seeing.
- Configure the environment once: network level, a setup script (cached), test-only environment variables and network secrets. Run a setup-only session first. Push your branch before starting, or your hooks and rules won’t be there.
- Your `~/.claude/settings.json` doesn’t travel to the cloud, so state permissions you need in the prompt.
- **Orchestrate** with a coordinator session (Claude Code Projects, beta). It splits a goal into threads, each a cloud session that opens and watches its own PR. Give it only the goal and what the code can’t show. Ask it to propose threads first, run at most three at once, and keep them off the same files.
- Project threads don’t pick up the repo’s deny rules or hooks, so CI and review must catch whatever threads skip.

## Verification: checks that pass or fail, out of reach of the change

Verification loops decide how much you can delegate. Without them you can supervise one or two Claudes, because you check everything yourself; with them you can run dozens. Each run must end in a check that passes or fails, so a bad run fails early and has to find another route. The human job moves from reading every diff to defining “done” and reading the evidence.

Even a clear prompt can go several ways without checks. “Move auth over to the new API” might leave the old API in place, move only new logins, or log everyone out. In internal testing on structured file generation, adding a separate grader with a rubric raised task success by up to 10 points, mostly on the hardest problems.

### Verification means running the change

Run the app the way a user or QA engineer would: the Chrome extension for web, an iOS or Android MCP for mobile, computer use for desktop, a local service for backend work. Have Claude show the output or a screenshot instead of saying it’s done.

### Pick test types that are hard to fool

| Type | How it works | Best for |
| --- | --- | --- |
| End-to-end | Drives a real user flow and reports the failing step with a trace and screenshot | The default if you pick only one; unit tests can pass while the feature is broken |
| Property | Generates thousands of inputs to disprove a statement: round-trip, invariant, idempotency, equivalence | Edge cases that don’t share the agent’s blind spots (fast-check, Hypothesis, proptest; FsCheck or CsCheck in .NET) |
| Differential | Runs the same inputs through old and new code and compares; the old system is the oracle | Migrations; normalise irrelevant noise and keep a list of approved differences |

Avoid flaky and slow tests. Flaky tests teach the agent to rerun instead of fix, and slow ones mean fewer runs and harder diagnosis. Claude must not skip a flaky test, add sleeps or retry until green; if the root cause can’t be found, delete the test and record why.

### Define “done” before the code changes

1. Have Claude write acceptance tests from the user’s point of view first. Keep the set small, since you read every one, and have it show which fail today and why.
2. Review and commit them, then deny `Edit` on the acceptance folder so Claude can’t change tests to make them pass.
3. Write a `verify` skill once per repo (`.claude/skills/verify/SKILL.md`). It holds the exact commands to install, start, seed and exercise the app from a fresh clone, headless, with test data. For each change it runs the changed path, tries something that should fail, and shows the output. Claude is reminded to follow it before committing, and `/verify` runs it. Stress-test it until it is fast and reliable.

### Enforce checks with hooks, because a prompt is a request

Instructions can be skipped or lost in compaction. A **Stop hook** runs your checks when Claude tries to finish (`/goal` is an alternative, where a model judges after each turn whether the goal is met). Exit codes decide what happens:

| Hook exit code | Result |
| --- | --- |
| 0 | Passed; Claude may stop |
| 2 | Failed; Claude reads stderr and keeps working |
| 1 or other | Treated as a broken hook; Claude finishes without retrying |

- Convert test failures to exit 2 and send output to stderr; a failing test runner usually exits 1, which would let Claude stop.
- Give up after three tries to avoid endless loops, then rerun checks before merging. The team’s rule is that a check still failing after three rounds goes to a human.
- Hooks are cancelled after ten minutes, so keep `scripts/check.sh` fast and leave checks over about two minutes for CI.
- Run cheap checks first: tests, build and lint locally before a PR, so shared CI and review aren’t wasted.

### A change must never be able to edit its own checks

- Deny `Edit` on hooks, settings, `scripts/check.sh` and acceptance tests, and list them in CODEOWNERS behind branch protection.
- Code Review reads `REVIEW.md` (the reviewer's rules file, covered in the next section) from the base branch, never from the PR. Gating rules live where the change can’t reach.
- Review commits, not in-flight pushes. A passing review on an outdated commit means nothing.
- Check what the sandbox can’t: in cloud sessions, `git diff` the test folder against your commit before merging.

### Make checks targeted and traceable

- **Diff-triggered checklist.** The team keeps a 39-item reliability checklist. Each item has a trigger readable from a diff, a check, and the incidents behind it. Claude runs only matching items, usually 3 to 10.
- **Code owners write their own checks** and tune them until they flag what the owner would. An escalation states why, so the reviewer needn’t infer it.
- **Stamp every commit** with how it was verified, including “none”. A commit gate can block commits that skipped `/code-review` or `/verify`. Roll it out in observe mode first, then enforce, with an escape after two blocks in a session.
- **One reviewer, several rounds.** Tuning the primary reviewer with `REVIEW.md` beats stacking a second, pricier one. Each round builds on what earlier rounds and past failures found.

### Test the checks, learn from misses, prune

- Grade reviewers on reverted changes, maintainer rejections and a size-matched clean set. Measure recall at each stage (raw, post-verification, final), not as one blended score. Stop tuning before you overfit the eval.
- Turn misses into rules. A pattern seen in at least two PRs and visible from a diff becomes a candidate; agents try to disprove it and a human approves it. Replaying bug finders on incident PRs shows which bugs are detectable.
- Close the loop. If an agent keeps failing the same check, add a hook or a CLAUDE.md line.
- Prune test suites, verification steps and `.md` rules routinely; they only grow otherwise.

## Code review: layered, automated, and scaled to risk

At agent speed, “did a human read every line?” stops being a useful test. Ask instead what could go wrong with this change and which check, automated or human, should catch it. The Claude Code team aims for most PRs to merge with at most one human (who can be the author), with no rise in reverts or incidents.

The pressure is real. The article reports Anthropic’s monorepo growing from about 2,500 changes a day in May to over 30,000 in September. On Claude Code’s own repos, merged PRs more than doubled from June to September while the share needing a revert fell by over 40%.

### Treat human time as the scarce resource

- Count both sides: time spent reviewing and time spent fixing what slipped through. Cutting one by adding to the other saves nothing.
- Track human approvals per PR (median and p95), human comments, and time a PR waits on a person.
- Use revert and incident rates as the guardrail. If they rise, you have moved human time, not saved it.

### Build review as layers, from earliest to latest

| Layer | What happens | Tools |
| --- | --- | --- |
| 1. Before the PR | Claude runs tests, the build or the app and shows the output; a fresh-context subagent reviews the diff | `scripts/check.sh`, `verify` skill, `/code-review` |
| 2. AI review on every PR | Reads the diff against the whole repo and the PR’s stated intent; looks for root causes on bug fixes | Code Review for Claude Code, GitHub Action |
| 3. Security review | A separate review that can block the merge | `/security-review`, security review Action |
| 4. Blocking checks | Lint, types, tests on every platform, build; PR template asks how it was tested and how to undo it | CI |
| 5. Human approval | 0, 1 or 2 people, set by the change’s risk | Branch rules, CODEOWNERS |
| 6. Merge and release | Merge queue reruns checks against main; new behaviour ships behind a flag, internal users first, then staged channels | Merge queue, feature flags |
| 7. Detect and roll back | Flags turn off without a deploy; on-call and revert dashboards; incident reviews ask which layer should have caught it | Flags, on-call |

### Keep the AI reviewer’s signal high

- **Write a `REVIEW.md`** (owned by code owners). Keep it short. It says what failure means in this repo, requires a file and line as evidence, flags patterns so every instance is fixed, lists paths to skip, caps nits, and asks for a summary that starts with a count.
- **Filter false positives.** Several agents hunt bugs in parallel and a separate group votes on each finding. Style-only and cleanup findings are dropped. Findings are tagged **Important**, **Nit** or **Pre-existing**, so authors aren’t blamed for old bugs.
- **Every finding gets an answer:** fix it, or close the thread with a reason. No PR merges with an open bug or security finding.
- **Make review converge.** An agent author and an agent reviewer can loop forever; one PR ran more than 50 overnight rounds. About 59% of what the reviewer kept flagging had been there since its first pass. The fixes: cap rounds at three, then ask the author to rethink the approach; review only the new diff after the first passes; flag the bug class; never repeat a posted finding. Pass-after-one-round rose from 65% to 78%.
- **Match depth to cost.** Set each repo to Quick, Standard or Deep; use Deep where one missed bug costs more than the extra review time.

### Scale human approval by risk, set by the change

| Risk | Examples | Human approvals |
| --- | --- | --- |
| Low | Docs, copy, internal-only features, additive changes behind a flag | None, once automated and security checks are green |
| Medium | Ordinary product changes; sensitive areas such as caching or the auto-updater | One |
| High | The riskiest code, and paths that always need two | Two |

- A classifier picks the tier, not the author. A second one asks whether this specific change needs a person anyway. Owner-marked sensitive paths and CI workflow files always do.
- Lighter paths are only for trusted authors, usually the owning team.
- A bot’s approval never fills a human slot. The person who prompted the agent counts as a reviewer, as if they had typed the code.
- Approval covers one commit. New commits the system can’t vouch for need approval again.

### Where humans stay in the loop

People still decide whether a change should exist at all. They also handle risky code (billing, auto-updater, CI workflows), set architecture others will copy, and read the evidence (test output, screenshots, findings). If you can’t say what the checks would miss, ask for a real review. A person owns every shipped change: “you land it, you own it” works because changes are small, reversible and quickly detected. Raise a change of direction early in the thread, not as a blocking comment on a finished PR.

### Improve the reviewer like any other system

- Build an eval set from past PRs that caused incidents or reverts, with the bug confirmed by people who know the code. Rescore every prompt or tool change against it and keep only improvements.
- Measure noise as well as recall. Sort every comment by how the author responded (fixed, wrong, intentional, didn’t matter), and run the reviewer on known-clean PRs.
- Since nobody reads every diff any more, share context differently: ask Claude for an explainer of the module you’re about to change.
- When review misses something, ask what the model didn’t have in front of it, then add that to CLAUDE.md, a skill or a check.

## Worked example: shipping a payments change in InvoiceHub

InvoiceHub is a fictional B2B invoicing service, used here to apply every practice above to one real-sized task. It’s an ASP.NET Core 10 Web API with EF Core and PostgreSQL, a small web dashboard, and xUnit tests. Each tenant’s invoices must stay isolated, and amounts must be exact.

**The task:** move payment capture from the legacy `AcmePayV1Client` to the gateway’s v2 API (v1 shuts down next quarter), and add partial payments so a customer can pay an invoice in instalments. It touches money, a migration and the UI, so it exercises every layer.

[![Flowchart of the InvoiceHub change pipeline. A lean CLAUDE.md leads to locked acceptance tests, then a cloud session, then the check.sh gate. If the gate fails, the Stop hook sends Claude back to the cloud session, up to 3 times. If it passes, a PR opens and goes through PR review, risk-tier approval, the merge queue and a flagged release. Turning the flag off rolls back without a deploy.](/images/invoicehub-pipeline.png)](/images/invoicehub-pipeline.png)

*Select the diagram to see it full size.*

The check.sh gate sends Claude back until the checks pass. Only then does a PR open, and people spend their time on approval by risk tier rather than on reading every line.

### Step 1: Rewrite CLAUDE.md so it steers instead of shouts

Before, the file described the code, shouted, and dictated steps:

```markdown
# InvoiceHub
IMPORTANT!!! ALWAYS use MoneyHelper. NEVER use decimal.
The solution has src/Api, src/Domain, src/Infrastructure and tests/.
Think very hard before every change.
Step 1: open the controller. Step 2: add the service. Step 3: ...
NEVER read the .env file.
```

After, it holds only what the code can’t show, each rule with its reason:

```markdown
# InvoiceHub
B2B invoicing API. Every query on invoices or payments is per tenant.

- Run every check with `bash scripts/check.sh`. Unit tests only: `dotnet test tests/InvoiceHub.UnitTests`.
- Use the `Money` type for amounts, because it rounds the way our tax filings expect. Plain decimal is fine for percentages.
- The nightly `LegacyReconciler` job (another repo) reads the `payments` table directly, so call out any column change in the PR.
- `AcmePayV1Client` is being retired. New payment code uses `IPaymentGatewayV2`.
- Tests never need real secrets. Use the fakes in tests/Fakes.
- Before opening a PR, follow the verify skill and include its output.
```

The folder listing and “think hard” are gone, and the steps became a goal. “Never read .env” moved into a deny rule in step 2, and the old “always” rule now explains when it applies. Run `/doctor prompt-audit` after the rewrite and `/context` to confirm the file is small.

### Step 2: Encode what can’t be undone as rules, not prose

Team rules go in `.claude/settings.json` at the repo root, committed so everyone gets them:

```json
{
  "permissions": {
    "deny": [
      "Read(/.env)",
      "Read(/.env.local)",
      "Read(src/Api/appsettings.Production.json)",
      "Bash(git * --hard*)",
      "Bash(git clean *)",
      "Bash(git checkout -- *)",
      "Bash(gh pr merge *)",
      "Bash(dotnet nuget push *)",
      "Bash(dotnet ef database drop *)",
      "Edit(/tests/InvoiceHub.Acceptance/**)",
      "Edit(/.claude/hooks/**)",
      "Edit(/.claude/settings*.json)",
      "Edit(/scripts/check.sh)"
    ]
  },
  "hooks": {
    "Stop": [{ "hooks": [{ "type": "command", "command": "bash",
      "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/on-stop.sh"] }] }]
  }
}
```

Personal trust and the sandbox go in `~/.claude/settings.json`, which never leaves your machine:

```json
{
  "permissions": { "deny": ["Read(~/.ssh/**)", "Read(~/.aws/**)"] },
  "autoMode": {
    "environment": ["$defaults", "Source control: the invoicehub org on GitHub"],
    "allow": ["$defaults", "Running migrations against the local Docker Postgres is fine"],
    "soft_deny": ["$defaults", "Deploying to staging needs an explicit request"],
    "hard_deny": ["$defaults", "Never call the AcmePay live (non-sandbox) API"]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "autoAllowBashIfSandboxed": false,
    "credentials": { "envVars": [{ "name": "ACMEPAY_API_KEY", "mode": "deny" }] }
  }
}
```

Remember the gaps. `Bash(dotnet ef database drop *)` doesn’t stop the same command spelled another way, so production database access should also be impossible from the environment. Confirm everything in `/permissions` in a fresh session. Then test the sandbox by asking Claude to `touch ../hello.txt`, which should fail.

Before turning on the sandbox, give the tests their own env file with fake values (for example `tests/.env.test`), so nothing fails when real secrets are stripped. Add the repo’s deny rules last, in a single edit, once steps 3 to 5 have created the acceptance tests, `check.sh` and the hook. They apply immediately, so adding them earlier would block Claude’s remaining setup edits.

### Step 3: Write and lock the acceptance tests first

Before any production code, prompt Claude:

> We’re moving payment capture to AcmePay v2 and adding partial payments. Before changing any code, write the tests that tell us when this is done, in tests/InvoiceHub.Acceptance. Focus on what could look fine and still be wrong: double charges on retry, balances going negative, other tenants’ invoices showing up. Test real flows from the outside. For capture behaviour that must not change, run sampled requests through today’s v1 path and save the results to compare against. Keep the set small, since I’ll read every test. Show me which fail today and why, then stop.

You get three kinds of test, each hard to fool.

**End-to-end** (Playwright for .NET): a customer pays $40 of a $100 invoice in the dashboard, sees $60 outstanding, pays the rest, and the invoice shows Paid. A second test tries to pay $120 and expects a clear error with nothing charged.

**Property** (FsCheck): no sequence of payments can push the balance below zero, and money is always accounted for.

```csharp
[Property(MaxTest = 2000)]
public Property Balance_is_never_negative_and_money_is_conserved(
    PositiveInt totalCents, NonEmptyArray<PositiveInt> attemptsCents)
{
    var invoice = Invoice.Create(TenantId.New(), Money.FromCents(totalCents.Get));

    foreach (var cents in attemptsCents.Get)
        invoice.TryApplyPayment(Money.FromCents(cents.Get)); // overpayments must be rejected, not clamped

    return (invoice.Balance >= Money.Zero &&
            invoice.TotalPaid + invoice.Balance == invoice.Total).ToProperty();
}
```

An idempotency property belongs here too: capturing with the same idempotency key twice charges once.

**Differential**: v1 is the oracle for full-payment capture, which must behave the same after the migration.

```c#
[Theory]
[MemberData(nameof(SampledCaptureRequests))] // 500 requests sampled from staging, PII scrubbed
public async Task V2_capture_matches_V1(CaptureRequest request)
{
    var v1 = Normalize(await _v1Adapter.CaptureAsync(request));
    var v2 = Normalize(await _v2Adapter.CaptureAsync(request)); // Normalize drops gateway ids and timestamps

    if (ApprovedDifferences.Covers(request, v1, v2)) return; // e.g. v2's new error codes, reviewed once
    Assert.Equal(v1, v2);
}
```

Read every test and commit them. Once the `Edit(/tests/InvoiceHub.Acceptance/**)` deny rule from step 2 is in place, Claude can’t change them to pass.

### Step 4: Give Claude hands and eyes with a verify skill

Ask Claude once to write `.claude/skills/verify/SKILL.md` and to prove it from a fresh clone. For InvoiceHub it ends up like this:

```markdown
---
name: verify
description: Check a change by really running InvoiceHub. Use before every commit.
---
1. `docker compose up -d postgres`, then `dotnet ef database update --project src/Infrastructure`.
2. `dotnet run --project tools/Seed -- --tenants 2 --invoices 20` (test data only).
3. Start the API: `dotnet run --project src/Api --urls http://localhost:5080 &`; wait for `/health` to return 200.
4. Exercise the changed path with curl. For payments: pay part of an invoice, read the balance back,
   then try one thing that must fail (overpay, other tenant's invoice, reused idempotency key).
5. For UI changes, run `dotnet test tests/InvoiceHub.E2E --filter Category=Smoke` and attach the screenshots.
6. Paste the commands and their output into your summary. Never say "verified" without output.
```

### Step 5: Make the checks mandatory with check.sh and a Stop hook

Ask Claude once to write `scripts/check.sh`: the fast checks only, failing on the first error, and runnable from a fresh clone. Time it and trim it until it stays under about two minutes. For InvoiceHub it ends up like this:

```bash
#!/bin/bash
# scripts/check.sh: fast checks for every turn end in cloud sessions. The differential suite runs in CI.
set -euo pipefail
cd "$(dirname "$0")/.."

dotnet format --verify-no-changes
dotnet build -warnaserror
dotnet test tests/InvoiceHub.UnitTests --no-build
dotnet test tests/InvoiceHub.Acceptance --no-build --filter "Category!=Differential"
```

In cloud sessions, `scripts/check.sh` runs at every turn end, so it must be fast: format check, a warnings-as-errors build, unit, property and acceptance tests, all under about two minutes. The slow differential suite runs in CI. The hook turns a failure into exit code 2, so Claude keeps working, and gives up after three tries:

```bash
#!/bin/bash
# .claude/hooks/on-stop.sh
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0   # run only in cloud sessions (hooks run outside the sandbox)
cd "$CLAUDE_PROJECT_DIR" || exit 2

if bash scripts/check.sh > /tmp/check.log 2>&1 < /dev/null; then
  rm -f /tmp/check.tries; exit 0
fi

echo try >> /tmp/check.tries
if [ "$(wc -l < /tmp/check.tries)" -gt 3 ]; then
  rm -f /tmp/check.tries
  echo '{"systemMessage": "scripts/check.sh still failing after three tries"}'
  exit 0
fi

echo "scripts/check.sh failed:" >&2
tail -n 80 /tmp/check.log >&2
echo "Don't work around a check. If it's wrong or something is unreachable, say so." >&2
echo "Checks failed"
exit 2
```

Test it in a fresh clone in a temp folder, so no ignored files are present. Run the hook with `CLAUDE_CODE_REMOTE=true` and `CLAUDE_PROJECT_DIR` pointing at the clone, once as is and once with a test broken on purpose. Expect exit code 0, then 2, and delete `/tmp/check.tries` afterwards.

### Step 6: Run it as a cloud session, or split it into threads

The cloud environment for InvoiceHub uses Limited network with package managers allowed, plus `sandbox.acmepay.example`. Its setup script installs the .NET 10 SDK and starts Postgres, and finishes in under five minutes so the result is cached. Environment variables hold test values only, such as `ConnectionStrings__Default=Host=localhost;Database=app;Username=test;Password=test`. The AcmePay sandbox key is a network secret scoped to the sandbox host, so Claude can call it without ever seeing it.

`prompt.txt` states the task, what done means and what the PR must contain, not the steps:

> Move payment capture to IPaymentGatewayV2 and add partial payments. Done means scripts/check.sh passes, the acceptance tests pass unchanged, and you followed the verify skill. Solve the real problem, not just the tested cases. Commit as you go. If you’re blocked, push what you have and say what’s blocking you. Open a PR with test output, decisions, risk and rollback steps. Don’t merge.

Push the branch, then run `claude --cloud "$(cat prompt.txt)"` and close the laptop.

With Claude Code Projects you could instead give a coordinator the goal and let it propose three threads: the v2 adapter with differential tests, the partial-payment domain logic with property tests, and the dashboard flow with end-to-end tests. They’d touch different files. Threads don’t load the repo’s deny rules or hooks, so CI must catch what they skip.

### Step 7: Review the PR in layers, scaled by risk

CI runs `scripts/check.sh` plus the differential suite on every PR, as a required job with no condition (a skipped job counts as passed). Deploy keys sit in a GitHub environment only `main` can use. `CODEOWNERS` protects `/.github/`, `/.claude/`, `/scripts/check.sh`, `/tests/InvoiceHub.Acceptance/` and `/src/Infrastructure/Payments/`. Branch protection requires a PR, the CI job by name, code-owner review, resolved conversations and an up-to-date branch. It applies to admins and dismisses approvals on new commits. On Team or Enterprise, the reviewer can be Claude Ship, with Approvals in observe mode first and its policy file listed in CODEOWNERS.

Code owners write `REVIEW.md` on `main`. Code Review reads it from there, so this PR can’t loosen its own rules:

```markdown
# Review instructions
Failure in InvoiceHub means a customer is charged the wrong amount, or sees another
tenant's data. That is always Important.

- Back every claim about behaviour with a file and line.
- If a bug is one case of a pattern, say so, so every case gets fixed.
- When src/Infrastructure/Payments changes, check idempotency keys on retries.
- Every query on invoices or payments must filter by TenantId.
- Skip *.Designer.cs migration snapshots, packages.lock.json, and anything CI already checks.
- Style and naming are Nit. Report five at most.
- Start the summary with the number of findings; say plainly when there is nothing to fix.
```

The Claude reviewer and `/security-review` run on the PR, every finding is fixed or closed with a reason, and auto-fix handles CI failures. Rounds are capped at three, then diff-only. Approval follows the change’s tier:

| InvoiceHub change | Tier | Human approvals |
| --- | --- | --- |
| README, email template copy, UI text behind a flag | Low | None once checks are green |
| New report endpoint, dashboard filters | Medium | One (can be the person who prompted Claude) |
| Anything in Payments, tenant filtering, EF migrations, `.github/workflows` | High | Two |

This PR touches Payments and adds a migration, so it is High: two people read the evidence (check output, verify transcript, differential results, findings) rather than every line.

### Step 8: Merge, release behind a flag, and own the outcome

The merge queue reruns every check against `main` with the change applied. Partial payments and the v2 path ship behind a `PaymentsV2` flag: internal test tenants first, then a few customers, then everyone. If reconciliation numbers drift, the flag goes off without a deploy. Whoever landed the change fixes what it breaks, and the incident review asks which layer should have caught it.

### Step 9: Close the loop

- A missing `TenantId` filter showed up in review on two PRs, so it became a Roslyn analyzer that fails the build. Only judgement calls go in `REVIEW.md`.
- The PR that later caused a double charge joins the reviewer’s eval set, with its bug confirmed by a payments owner.
- Commits are stamped with how they were verified, and a commit gate runs in observe mode for two weeks before it enforces.
- Every quarter, rerun `/doctor prompt-audit` and prune CLAUDE.md, `REVIEW.md` and tests that no longer catch anything.

## Give Claude a bigger task

Once checks and CI block every merge until they pass, and the environment limits Claude to what the task needs, hand Claude whole tasks and let them run. Then watch where sessions still get stuck or need you, and hand that over next.

Every job you used to do in the loop now has an owner. The model steers. Auto mode approves. Deny rules and the environment say no. Tests, hooks, CI and a fresh reviewer check the work. You start the first session and review what comes out.

### Let Claude set up the repo with you

You don’t have to build the setup in these steps by hand. Run Claude Code on your own machine from the repo root and give it a setup prompt. It checks what exists, proposes fixes, and asks you questions as it goes, so stay at the keyboard.

The general-purpose setup prompt is in [Rethinking Claude Code best practices → Give Claude a bigger task](https://claude.dev/blog/rethinking-claude-code-best-practices/#give-claude-a-bigger-task). Copy it from there into Claude Code. For InvoiceHub, use this version:

> Set up this repo so I can hand you a large task in a cloud session, leave it running, and trust the PR that comes back. We’re done when the gaps I approve are committed on a new branch, you’ve shown me the checks working, and I have a list of what’s left for me.
>
> Use the setup described in this guide: lean CLAUDE.md, auto mode trust settings, deny rules, sandbox, cloud environment, acceptance tests + verify skill + scripts/check.sh, the Stop hook, CI with CODEOWNERS and branch protection, a Claude reviewer with REVIEW.md, and project instructions. Where my Claude Code version or the docs disagree with this list, follow the docs and tell me.
>
> 1. **Look first.** Review my Claude Code version, CLAUDE.md, skills, hooks, settings, CI, CODEOWNERS and the default branch’s rules (use gh read-only). Don’t open .env files, appsettings.Production.json or \~/.claude.json. For settings files, only list keys and count rules with jq. Give me one table: have / missing / doesn’t apply for each item, and the three riskiest gaps.
> 2. **Ask, don’t guess.** One question at a time, with your best guess: which plan I’m on, what can’t be undone here, which paths are risky, who reviews, whether a merge or comment can trigger a deploy, and which task I’ll hand over first. Then propose what to fix and what to skip. A small setup I understand beats a complete one.
> 3. **Fix on a new branch,** riskiest first, after confirming I have no uncommitted changes. For each change, say in two sentences what it protects against, show the diff, and commit only when I agree. Add the deny rules last, in one edit, because they take effect immediately and would block your own edits. Leave pushing, GitHub settings and my user settings to me, and give me the snippets instead.
> 4. **Prove it works** in a fresh clone in a temp folder. Run on-stop.sh with CLAUDE\_CODE\_REMOTE=true, once as is and once with a test you broke on purpose. Show me the exit codes: 0, then 2. Use fake secrets only, and never publish, push or deploy.
> 5. **End with my to-do list:** commands for me to run (`/doctor prompt-audit`, `/permissions`, `/auto-mode-setup`, `/install-github-app`), GitHub and claude.ai settings, cloud environment values, a prompt.txt for the first task, and what you couldn’t check.

## What I'll try first with my team
One habit I'm keeping is using Plan mode by default, especially for open-ended features. I go back and forth with Claude until I'm happy with the plan, because a wrong approach is cheaper to fix before any code is written.

Here are the new things I'll try:
1. **A leaner `CLAUDE.md`.** I'll trim ours down to what Claude can't learn from the code.
2. **Locked acceptance tests.** We'll agree on what "done" means first, and Claude won't be able to change the tests to make them pass.
3. **Hooks and a `verify` skill.** Claude will have to run the app and pass the checks before it can say it's finished.
4. **A `REVIEW.md`.** It will tell the AI reviewer which mistakes matter most to us.
5. **Claude Code Projects.** I'll let Claude split a bigger goal into threads that each open their own PR, so more work can run at the same time.

## Quick-reference checklist

Work through this list once per repository, then revisit it every quarter.

**Steer**

- [ ] CLAUDE.md holds only what the code can’t show, with a reason for each rule and no ALL CAPS
- [ ] `/doctor prompt-audit` run after each model change
- [ ] Every never/always rule is a deny rule, hook or CI check, or is deliberately left to judgement

**Contain**

- [ ] Old allow rules removed; `autoMode` trust settings written with `$defaults` kept
- [ ] Deny rules for secret files and irreversible commands in the repo’s `.claude/settings.json`
- [ ] Home-folder key rules and the sandbox (fail if unavailable, no unsandboxed fallback) in user settings
- [ ] Cloud environment with limited network, test-only variables and network secrets
- [ ] Tests have an env file with fake values; deny rules added last

**Verify**

- [ ] Acceptance tests written first, reviewed, committed, and protected from edits
- [ ] End-to-end, property or differential tests where they fit; no flaky or slow tests
- [ ] A `verify` skill that runs the app from a fresh clone, headless
- [ ] A fast `scripts/check.sh` plus a Stop hook that exits 2 on failure and gives up after three tries
- [ ] Hooks, settings, check scripts and acceptance tests can’t be edited by the change

**Review**

- [ ] Required CI job on every PR; deploy keys in a protected environment
- [ ] CODEOWNERS plus branch protection, applied to admins, dismissing stale approvals
- [ ] `REVIEW.md` on the default branch, with failure defined, evidence required and nits capped
- [ ] AI review and security review on every PR, all findings answered, rounds capped
- [ ] Approval tiers set by the change, never by the author; bot approvals never replace humans
- [ ] Branch requires resolved conversations and an up-to-date branch

**Release and learn**

- [ ] Merge queue, feature flags, internal users first, one-step rollback
- [ ] Revert and incident rate tracked as the guardrail on human time saved
- [ ] Recurring misses turned into tests, lint rules or `REVIEW.md` lines; incidents into reviewer evals
- [ ] Rules, checks and tests pruned on a schedule

## Sources

- [Rethinking Claude Code best practices](https://claude.dev/blog/rethinking-claude-code-best-practices/), Lydia Hallie, claude.dev, Dec 16, 2026
- [How the Claude Code team does code review](https://claude.dev/blog/solving-code-review-at-anthropic/), Addy Osmani, Morgan Westlee Lunt and Qing Wang, claude.dev, Oct 15, 2026
- [How the Claude Code team thinks about verification](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/), Addy Osmani, claude.dev, Nov 16, 2026

InvoiceHub, AcmePay and all code in the worked example are illustrative, written for this guide.

