# Glim AI for n8n

Read your saved [Glim AI](https://tryglim.ai) projects, AI visibility reports,
trends, client briefs, and account access in n8n workflows. Connect those results
to your own reporting, review, or notification steps.

Find the [verified Glim AI integration](https://n8n.io/integrations/glim-ai/) on n8n. An instance owner must enable community nodes.

## Installation

On self-hosted n8n, open **Settings → Community nodes → Install** and enter
`n8n-nodes-glim-ai`. Follow the [n8n installation guide](https://docs.n8n.io/connect/community-nodes/installation/).
On n8n Cloud, search for **Glim AI** in the node panel where your n8n
instance permits verified community nodes.

## Credentials

1. Sign in to [Glim AI](https://tryglim.ai).
2. Open **Settings → API keys**, create a key, and copy it once.
3. In n8n, create a **Glim AI API** credential and paste it in **API Key**.
4. Save and test the credential. The test reads your project list.

The node sends Bearer authentication only to `https://tryglim.ai/api/v1`.
Keys belong in n8n credentials, never workflow parameters or shared exports.
Account permissions and plan access still apply. These operations retrieve saved
data; they do not start visibility analyses or content generation.

## Operations

| Resource | Operation | Result |
| --- | --- | --- |
| Project | List Brand Projects | One output item for each accessible project |
| Report | Get Latest Visibility Report | Latest saved brand visibility report for a project |
| Report | Get Visibility Report | Saved report by its report ID |
| Visibility Trend | Get Historical Metrics | Trend over 7, 30, 90 days, or all time |
| Client Brief | Get Client Visibility Brief | Visibility evidence, competitor signals, and next actions |
| Account | Get Account Status | Account access and quota context for a project |

Use **Project → List Brand Projects** to obtain a Project ID. In a connected downstream Glim
node, use `{{ $json.id }}` as Project ID. Report IDs come from saved Glim reports.
An empty project list emits no items. Other successful responses emit one item
containing the API's `data` object. API envelope `meta` fields are not emitted.

For reports, **Simplify** defaults to a summary. Turning it off returns the full
report projection with up to ten stored-result rows and condensed answer evidence.
It does not return every paginated row or all verbatim provider answers. Use the
[Public API](https://tryglim.ai/docs/api) for those deeper retrievals.
Trends and briefs use saved completed reports; missing evidence is not a new
measurement. Reading a project does not change its prompts, market, or settings.

## First report

Run List Brand Projects, select one returned project ID and use it in Get Latest Visibility Report.
Complete a visibility analysis in Glim AI first if no saved report exists. Preview the result
before connecting a Slack channel or email destination. Compare only reports with comparable
answer coverage. A scheduled read does not run a new analysis.

[Browse setup instructions and workflows](https://tryglim.ai/integrations/n8n/).
Advanced workflows use HTTP Request with a Glim AI credential for additional saved data.
Store other services’ credentials separately.

## Example workflow

Import [examples/weekly-client-briefs.json](examples/weekly-client-briefs.json).
Select your Glim AI credential on both Glim nodes, then run **Manual Test**.
The workflow lists your projects and retrieves a 30-day brief for each project.
It is inactive by default. After reviewing results, enable it to run on Mondays
at 09:00 in the **Europe/Lisbon** timezone, or change the schedule and timezone.
Add your own Slack, email, Sheets, or task-management node to deliver the results.
The example does not send messages or contain keys or customer data.

## Common issues

- **401:** Check the saved key; create a replacement in Glim AI if it was revoked.
- **402 or 403:** Check the account's plan and access for the chosen project.
- **404:** Confirm the project/report belongs to the connected account and that a
  saved report exists. Complete the initial analysis in Glim AI if needed.
- **429:** Wait before retrying. For larger accounts, add n8n batching and a Wait
  step between requests.
- **No project output:** The account has no accessible projects. Finish setup in
  Glim AI first.

Request failures stop the node by default. n8n's continue-on-fail mode returns an
item containing an `error` message linked to the corresponding input item.

## Compatibility and development

This package uses n8n Nodes API v1. Its development contract tests run against
`n8n-workflow` 2.50.2. Use Node.js 24 for the current development toolchain.
Before releasing a new version, also test authenticated execution in a running
n8n instance.

```sh
npm ci --ignore-scripts --legacy-peer-deps
npm run lint
npm test
npm run dev
```

The package uses the official `@n8n/node-cli` and has no runtime dependencies.
For support, contact [miguel@tryglim.ai](mailto:miguel@tryglim.ai).

## License

[MIT](LICENSE). This license covers the connector code; Glim AI account and
service terms continue to apply separately.
