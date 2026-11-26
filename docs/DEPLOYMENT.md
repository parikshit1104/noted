# Deployment and release

Local and development use synthetic data and a test Slack workspace. Production requires separate database, credentials and Slack app, company-approved hosting and storage. The existing Vercel project `noted` was identified and inspected read-only. Never deploy or change remote settings without authorization. Keep standard Next.js hosting portable.

[Vercel Hobby](https://vercel.com/docs/plans/hobby) is for personal, non-commercial use; development does not imply company production is permitted. [Supabase Free](https://supabase.com/docs/guides/platform/free-project-pausing) can pause for inactivity, and [free plans do not provide automatic backups](https://supabase.com/pricing). Do not generate artificial keep-alive traffic. Confirm current quotas and terms before release. Zero incremental cost is a goal, not a guarantee.

Release gates: company approval of Slack, hosting and data storage; provider terms; verified account isolation, auth, RLS, essential E2E, Slack synchronization, recovery exercise, load and accessibility tests; no open critical/high security issues; approved retention, offboarding and maintainers; controlled pilot. A build is not production readiness. Use existing branch; do not branch, commit, push or deploy without permission.
