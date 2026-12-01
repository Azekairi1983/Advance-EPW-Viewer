# KlimaKoIQ usage intelligence

**Release gate:** `RELEASE_APPROVED` in `usage-analytics.js` defaults to `false`; no GA4 tag is loaded, and the controls remain disabled until the property-owner configuration below is confirmed. Only then change the flag and bump the script version on both HTML pages.

The existing Firebase project's web measurement ID is G-Y5CDVM876W. The Google tag is loaded asynchronously only when a visitor explicitly allows optional analytics. The project uses GA4 for its built-in session, engagement, device, geography and acquisition reporting. No Firestore writes, server resources or paid analytics tier are required for this change.

## Required property-owner configuration before production rollout

1. Open Firebase project settings > Integrations and confirm the linked Analytics property and web stream measurement ID.
2. In Google Analytics > Admin > Data streams > the KlimaKoIQ web stream, turn off Enhanced measurement for this stream. The application sends its own sanitized page views and fixed, limited custom events; automatic form, download, search, outbound-click and history instrumentation could otherwise collect unapproved URLs or file names. Confirm there are no additional tags or third-party destinations collecting data. Ensure Google signals and advertising personalization are disabled, and configure appropriate retention and access permissions. Review the site's privacy notice and consent behavior.
3. In Admin > Custom definitions, create an event-scoped dimension for feature_name and, optionally, an event-scoped custom metric for processing_ms with unit milliseconds. Event counts are available without custom definitions. Consider setting event-data retention to two months initially; adjust based on the actual analytical need and applicable privacy requirements.
4. Use a test account, not a customer's account. Enable the Google Analytics Debugger extension or another documented GA4 debug method, then open DebugView. Confirm no tag request or analytics cookie before choosing Allow; decline and reload and confirm again. Allow on the homepage/workspace, sign in, analyze an EPW, navigate tabs, open report, request CSV, then sign out. Confirm events and safe parameter values. Revoke consent, confirm subsequent event calls are stopped, and repeat across two tabs. Check desktop and phone. Confirm site remains usable when Google tag loading is blocked. Check the production stream's payloads for personal data before accepting rollout.
5. Realtime and DebugView can confirm collection. Standard reports and Explorations need processing time; availability, thresholds, retention and consent affect completeness. Historical data cannot be reconstructed by this change.

## Events

| Event | Meaning | Custom parameters |
| --- | --- | --- |
| page_view | Consented home or workspace view | none |
| workspace_access | Pseudonymous authenticated workspace access after identity setup | none |
| engineering_feature | Allowed engineering section selected; consecutive duplicates suppressed | feature_name |
| epw_analysis_complete | Validated analysis summary available | processing_ms |
| epw_analysis_failed | Analysis error | processing_ms |
| csv_export_requested | CSV download initiated | none |
| pdf_report_opened | Report open requested | none |

Native GA4 events supply engagement/session metrics (active foreground time, not an exact login/logout duration). GA4 estimates visitor geography; it is not the weather station location and is not precise GPS. User-ID is a deterministic SHA-256 pseudonym derived from the Firebase UID, not an anonymous identity; it is sent only with analytics consent and cleared on sign-out/withdrawal. Account email, raw UID, EPW content, filename, project name, and free-text errors are excluded from custom payloads. Do not send these as custom parameters. The consent preference is local to the browser, not account-wide; consent can be changed in the privacy control. GA4 cannot directly display the Firebase account email for a session. Do not introduce email-to-GA joins. Aggregate analytics, opt-in data, and authorized Firebase Authentication sign-in records are separate.

## Viewing reports

Firebase Analytics dashboard: https://console.firebase.google.com/project/klimakoiq/analytics/app
Google Analytics: https://analytics.google.com/
Firebase Authentication: https://console.firebase.google.com/project/klimakoiq/authentication/users

Use Realtime for current visits, Demographic details for country/region/city, Engagement for active time and event counts, Tech for device/browser, Acquisition for referrals, and Explore > User explorer for pseudonymous timelines. Reports may be organized under different collections. Create an Exploration using event name and feature_name for engineering utilization.

## Validation limits

A simulated DOM smoke test checked delayed loading, pre-consent suppression, allowed feature names, consecutive tab deduplication, five expected event types, referrer query exclusion, processing time rounding and revocation. This does not establish live Analytics receipt or property configuration. No production GA4 settings have been changed by this PR.
