# Research Application MFE

Suncoast Signal is the contract-native research and opportunity-intelligence interface for the Suncoast Systems PWA shell. The shell remains responsible for PWA installation, authentication, service workers, updates, notifications, and application navigation; this repository owns the research experience.

The shell-hosted module uses the deployed research API for workspaces, projects, collection tasks, run status, artifacts, concepts, classified feedback, and cited research answers. The standalone preview supplies the same connected workflow with an in-memory API so visual work does not require a backend. Its project/evidence model remains broad enough for market intelligence, competitor intelligence, customer voice, trend research, and paid research workspaces.

## Local development

Requirements: Node.js 20+ and access to the `@dotcomrow` GitHub Packages registry.

```bash
npm ci
npm run dev
```

Open `http://localhost:4174/preview/`. The preview mounts the same connected UI used by the shell module, with mutable sample research data and no backend dependency. Add `?mode=fixtures` to view the original visual prototype. To use another port:

```bash
MFE_PREVIEW_PORT=4300 npm run dev
```

## Validation and production bundle

```bash
npm run typecheck
npm test
npm run build
```

Production artifacts are written to `dist/`: the JavaScript bundle and source map, contract and compatibility definitions, and Directus module seed.

## Integration

- Module key: `mfe-research-intelligence`
- Component type: `mfe.research.intelligence`
- Required Google group / Suncoast membership role: `research_application_users`
- Shell contract package: `@dotcomrow/shell-contract` 0.9.0
- Account preferences use `runtime.services.preferences` under `applications.research`; the legacy shell-storage record is migrated on first use.
- Contract protocol: 1.7.0 through the next major version

The shell loads the `contractModuleDefinition` export declared by `module.contract.json`. The UI mounts inside a Shadow DOM boundary so its styles stay isolated from the PWA shell.

### Signal health

Choose **Signal status** in the Signal sidebar or open `/?view=status` on the Signal host. This view shows the seven component checks with the app's navigation. The shell injects a snapshot when the page loads. Missing checks and readings older than five minutes display as Unavailable. The same existing `public_summary` GraphQL action provides the checks in both release channels. The request's release channel selects the corresponding Signal website probe, and both channels report the shared backend services.

After the runtime status service and the SSR Worker for the release channel are deployed, register the published `system.signal_health` function in Directus for site `external` and the matching release channel (`preview` or `prod`). Set the function kind to `runtime`, output type to `json`, and handler to `outbound.public_status`.

```json
{"outbound":{"service":"public_status","authentication":"service","query":{"view":"signal_checks"}}}
```

Add `"input.signalHealth": "system.signal_health"` to the `__serverStateBindings` object in the Signal home module block's raw props in both Preview and production. The shell puts the JSON snapshot in `input.signalHealth`, and the remote module wrapper passes it to Signal as the `signalHealth` prop. Verify all seven rows and a check timestamp in each release's in-app Status view.

When mounted by the PWA shell, the module calls the `research-api` operations as generated Hasura actions through `runtime.services.graphql` and the `platform-graphql` target. Queries and mutations are multiplexed on the shell-owned general GraphQL WebSocket. The MFE does not create a WebSocket or own its endpoint, credentials, heartbeat, reconnection, or cleanup.

The shell maintains the two communication lanes for the page: one dedicated browser-subscription WebSocket for subscription ownership, reconciliation, and keep-alive, and one general WebSocket shared by every MFE for application GraphQL communication. Research traffic uses only the general lane. The shell owns token exchange and authorization headers; this bundle never receives a bearer token or issues direct browser fetch requests. Gravitee remains the private API execution boundary behind the GraphQL action handler.

The first live workflow supports:

- creating and selecting private research workspaces;
- creating generic research projects;
- configuring manual-note, public-web, public-api, and RSS/Atom collection tasks;
- manual, interval, and cron scheduling plus run-now;
- collection run history, immutable artifacts, summaries, concepts, and feedback classifications;
- evidence-grounded questions whose displayed history, answers, and citation
  payloads come from the authenticated user's OpenWebUI chats.
- reusable investigations that expand an artifact, finding, entity, or topic
  into bounded child tasks and display their lineage and progress;
- an initial product-landscape recipe that collects similar Apple applications,
  pricing, ratings, reviews, and Hacker News discussion.
- continuous scanning programs with seed terms/URLs, source selection, interval,
  link-following depth and page limits, progress totals, and pause/resume/stop
  controls.

## Reviewing paid software problems

1. In **Collection tasks**, create or edit a task that collects one review per result. Open **OpenWebUI AI extraction**, enable it, and select **Review analysis**. For Apple App Store reviews, search by app name or enter the numeric App Store ID to select one app.
2. Run the task and wait for processing. Changing the preset affects newly processed results. To analyze unchanged reviews that have already been collected, collect them in a new project.
3. In **Research answers**, choose **Try a paid opportunities question**. Edit the question if needed, then select **Ask evidence**. Check the cited reviews for what people actually paid for.
4. In **Result actions**, use **Add review filter** to match a saved result. For example, set **Payment evidence** to **yes** and **Stance** to **problem**. Preview the filters and message against a processed review before enabling notifications.

The standalone preview retains task settings in memory. Live extraction and result actions require the connected services.

## CI and module publication

The repository follows the same two-workflow pattern as the internal application MFE:

- `CI` runs on pushes and pull requests, installs from GitHub Packages, validates the contract, builds the production bundle, and uploads `mfe-research-intelligence-dist`.
- `Publish` runs manually or for `v*` tags, creates a SHA- or tag-versioned module artifact, publishes it through the module registry from a self-hosted runner, and uploads OpenObserve source maps.

Repository or organization configuration required by the Publish workflow:

- GitHub Packages read access for `@dotcomrow/shell-contract` using the workflow `GITHUB_TOKEN`.
- Registry origin is fixed to `https://cloudflare-mfe-module-registry-service.suncoast.systems` for both release channels. The separate preview deployment is reserved for testing the registry UI only.
- Optional variables: `MODULE_REGISTRY_SERVICE_PUBLISH_PATH`, `OPENOBSERVE_MFE_SOURCEMAP_ENVS`, `OPENOBSERVE_MFE_SOURCEMAPS_ENABLED`, `OPENOBSERVE_MFE_SOURCEMAPS_REQUIRED`, `OPENOBSERVE_SOURCEMAP_ORG`, and `PLATFORM_DEPLOY_EXECUTOR_URL`.
- Secrets: `MODULE_REGISTRY_SERVICE_GOOGLE_SERVICE_ACCOUNT_EMAIL`, `MODULE_REGISTRY_SERVICE_GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`, `MODULE_REGISTRY_SERVICE_GOOGLE_TOKEN_AUDIENCE`, and `PLATFORM_DEPLOY_EXECUTOR_TOKEN`.
- A self-hosted runner with Node.js 20+ and network access to the module registry and platform deploy executor.

Publishing the MFE produces a registry artifact; selecting it in Directus and running the managed application update remain separate deployment steps.

## License

Original work in this repository is licensed under the
[GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`).
Third-party materials and files with separate license notices retain their own terms.
