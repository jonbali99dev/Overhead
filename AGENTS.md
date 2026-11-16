# Overhead working instructions

Read README.md, docs/handoffs/overhead-overview.md and docs/shared-control.md before changing behavior. Preserve production authentication, Preview isolation, saved settings and private media access. Inspect current Git state and keep changes scoped.

Use .agents/skills/cloud-handoff/SKILL.md for project/release continuity; use minimal-product-design and web-interface-review for UI work. Read DESIGN.md before visual changes. Supabase and Postgres skills apply only to relevant data/schema work; use isolated verification before changing production. Prefer available platform-specific Vercel skills for deployments/configuration.

Every PR states documentation impact. Update the local handoff with meaningful behavior/access/architecture changes and the cloud handbook when its overview/backlog changes. Preserve pending/merged/live distinctions; record a reason for no-impact edits rather than changing docs on every push. This is an instruction/checklist, not automatic cross-repository synchronization.

For docs/skills-only changes, validate files/links and git diff --check. For runtime changes run relevant checks; normal app checks are npm test and npm run build. Browser/source identity and protected deployment access must be verified before claiming a live user flow.

