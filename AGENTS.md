# AGENTS.md

## Decision log

- For every architectural or technical design decision, prompt the user for a quick description of the decision to add to [docs/decisions.md](docs/decisions.md).
- Add only the user's explicit words to the log. Don't write entries on the user's behalf.

## Plans

- If you're working to a plan in a document (for example [docs/PLAN.md](docs/PLAN.md)), mark each piece of work with a ✅ in the same commit that completes it.

## Pull requests

- After opening a pull request, turn on Auto-fix for it.

## Reusability

- The code should stay reusable for other sites with other types of events (see [README](README.md#keeping-the-code-reusable)).
- Before making a change that would make that harder, such as hardcoding volunteering-specific assumptions, prompt the user to confirm.

## Dependencies and versions

- Don't take version numbers from memory. Before adding or bumping a GitHub Action, npm package or tool, look up its latest release (for example `gh api repos/<owner>/<repo>/releases/latest --jq .tag_name` or `pnpm view <pkg> version`) and use it, unless there's a reason not to.
- When bumping a major version, read the release notes for breaking changes.

## Sensitive information

- This repo is public. Never add secrets, credentials, account IDs or personal details to code, commits or PRs, and flag any you find in review.
