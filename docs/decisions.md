# Decision log

- The decision log records the project owner's decisions, not Claude's.
- Only add or edit entries when explicitly asked, and only with what the owner said. Don't add your own decisions, recommendations or reasoning unless asked to.
- Don't edit existing entries unless asked.

## 2026-11-24: pnpm over npm

Went with pnpm due to security benefits, better workspace support, and that it's sufficiently popular that there shouldn't be much friction from not picking npm.

## 2026-11-24: ESLint over Oxlint

Oxlint is still lacking in some linting rules and for simplicity I don't want to run both, nor spend much time on researching and resolving issues

## 2026-11-26: Prettier with single quotes and no semis

Use single quotes and no semis. This seems most common still in the industry. Single quotes is helpful for JSX,etc when writing double quotes in a string (escaping). Tooling can suggest cases where automatic semicolon insertion doesn't work - omiting it is visually cleaner

## 2026-11-26: Dependency review and pnpm audit in CI

Add the action to monitor new problematic dependencies to help stay on top of things. It's cheaper to solve these issues while they're in your mind/context than later. And, add the audit for now as an experiement. If it's too noisy/blocking then we'll turn it off later.

## 2026-11-30: No PR requirement

Claude can't do formal PR reviews only add a comment on the PR, so gating on a review would not work.

## 2026-11-30: Schedule IDs in occurrence IDs

Add and use a schedule ID as part of the occurrence ID. This is the most robust as compared to an index or date and essentially costs nothing to use. (For example, `E018-s2-2027-01-17` is series `E018`, schedule `s2`, on 17 January 2027.)

## 2026-12-01: Require --type when generating events

Require explicitly specifying what type of events to load. This is a step towards keeping the generator generic for future use cases

## 2026-12-01: Include multi-day events that started before the window

Include generated multi-day events that were started before the first day of the generated interval as users might be confused if the entire event disappears from one day to the next (i.e. when we regenerate overnight). A future feature would be to notify the users when they click into one of these occurences that it begun on an earlier date and they might need to check with organisers if they can drop in .

## 2026-12-01: Public fields only in events.json

Omit unneeded properties from events.json simply to keep the filesize down. If we want to use them at some point we can derive a property more useful or just include them. There's no secrecy, but there's less confusion in less data

## 2026-12-08: CloudFront pay-as-you-go pricing

chose pay-as-you-go instead of free tier to access more features for experimentation, such as logs. In the future, we may want to use free tier due to it having free access to WAF.

## 2026-12-08: Review rules in AGENTS.md, symlinked from CLAUDE.md

The Claude review bot apparently doesn't read review.md, so for now, just put any review comments in agents.md and symlink to from Claude.md (because apparently the review bot also only reads Claude.md). Apparently, the managed code review service can read review.md, but that's on business and enterprise accounts, I think.

## 2026-12-09: Apex as the canonical domain

Go with the apex just for shorter URLs. There seems to be no strong benefit for going with www, since cookies and subdomains are not a concern for us right now nor in the near future.
