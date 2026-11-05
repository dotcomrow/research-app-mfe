# Research Application MFE

Suncoast Signal is the contract-native research and opportunity-intelligence interface for the Suncoast Systems PWA shell. The shell remains responsible for PWA installation, authentication, service workers, updates, notifications, and application navigation; this repository owns the research experience.

The prototype includes saved research projects, conceptual source configuration, ingestion status, a ranked opportunity feed, evidence drill-down, feedback clusters, feature requests, pain points, strengths, competitors, trends, watchlists, alerts, and reports. Its project/evidence model is intentionally broad enough for market intelligence, competitor intelligence, customer voice, trend research, and paid research workspaces.

## Local development

Requirements: Node.js 20+ and access to the `@dotcomrow` GitHub Packages registry.

```bash
npm ci
npm run dev
```

Open `http://localhost:4174/preview/`. The preview mounts the same UI used by the shell module, with sample research data and no backend dependency. To use another port:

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
- Expected application role: `research_app_user`
- Shell contract package: `@dotcomrow/shell-contract` 0.8.0
- Contract protocol: 1.5.0 through the next major version

The shell loads the `contractModuleDefinition` export declared by `module.contract.json`. The UI mounts inside a Shadow DOM boundary so its styles stay isolated from the PWA shell.

The current UI uses prototype fixtures. Future data access should use shell-owned named HTTP/GraphQL services and Directus-managed configuration, never browser-held credentials or direct transport code in this bundle.

## CI and module publication

The repository follows the same two-workflow pattern as the internal application MFE:

- `CI` runs on pushes and pull requests, installs from GitHub Packages, validates the contract, builds the production bundle, and uploads `mfe-research-intelligence-dist`.
- `Publish` runs manually or for `v*` tags, creates a SHA- or tag-versioned module artifact, publishes it through the module registry from a self-hosted runner, and uploads OpenObserve source maps.

Repository or organization configuration required by the Publish workflow:

- GitHub Packages read access for `@dotcomrow/shell-contract` using the workflow `GITHUB_TOKEN`.
- Variables: `MODULE_REGISTRY_SERVICE_URL_PREVIEW`, `MODULE_REGISTRY_SERVICE_URL_PROD`, optionally `MODULE_REGISTRY_SERVICE_PUBLISH_PATH`, `OPENOBSERVE_MFE_SOURCEMAP_ENVS`, `OPENOBSERVE_MFE_SOURCEMAPS_ENABLED`, `OPENOBSERVE_MFE_SOURCEMAPS_REQUIRED`, `OPENOBSERVE_SOURCEMAP_ORG`, and `PLATFORM_DEPLOY_EXECUTOR_URL`.
- Secrets: `MODULE_REGISTRY_SERVICE_GOOGLE_SERVICE_ACCOUNT_EMAIL`, `MODULE_REGISTRY_SERVICE_GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`, `MODULE_REGISTRY_SERVICE_GOOGLE_TOKEN_AUDIENCE`, and `PLATFORM_DEPLOY_EXECUTOR_TOKEN`.
- A self-hosted runner with Node.js 20+ and network access to the module registry and platform deploy executor.

Publishing the MFE produces a registry artifact; selecting it in Directus and running the managed application update remain separate deployment steps.
