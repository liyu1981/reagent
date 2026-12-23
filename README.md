[![View Agentic Trajectory Atrain](https://img.shields.io/badge/View%20Agentic%20Trajectory-Atrain-4f7cff?style=for-the-badge)](https://liyu1981.github.io/atrain/app/r?repo=github.com/liyu1981/reagent&ref=HEAD)

# ⚗️ ReAgent

**Composable React AI agent** — drop an in-app chat, a conversation tree and a
complete settings surface into any React app. The agent loop runs entirely in
the browser on top of [`pi-agent-core`](https://www.npmjs.com/package/@earendil-works/pi-agent-core)
and `pi-ai`; your keys and conversations stay on the device.

[![npm](https://img.shields.io/npm/v/@liyu1981/reagent?color=6366f1&label=npm)](https://www.npmjs.com/package/@liyu1981/reagent)
[![license](https://img.shields.io/npm/l/@liyu1981/reagent?color=blue)](./LICENSE)
[![docs](https://img.shields.io/badge/docs-live-6366f1)](https://liyu1981.github.io/reagent/)
[![deploy](https://github.com/liyu1981/reagent/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/liyu1981/reagent/actions/workflows/deploy-pages.yml)

📖 **[Documentation](https://liyu1981.github.io/reagent/docs)** ·
🧪 **[Demos](https://liyu1981.github.io/reagent/demos)** ·
🚀 **[Live demo](https://liyu1981.github.io/reagent/)** ·
📦 **[npm](https://www.npmjs.com/package/@liyu1981/reagent)**

---

## Features

- **Browser-native agent loop.** Requests go straight from the browser to the
  provider you choose. No backend proxy, no keys on your servers.
- **Conversation tree.** Fork any session from any message; branches stay linked
  to their origin and survive deletion of their parent.
- **Zero opinions by default.** A bare `<ReAgent />` is just chat: no built-in
  tools, skills or MCP servers. Add exactly what your app needs.
- **Built-in settings.** Model, system prompt, skills, tools and MCP servers —
  a full settings surface out of the box.
- **Bring your own provider.** OpenRouter (verified for browser use) and any
  OpenAI-compatible endpoint such as Ollama, LM Studio or vLLM. Other cloud
  gateways are disabled until verified — see
  [browser support](https://liyu1981.github.io/reagent/docs/browser-support).
- **WebMCP aware.** If the page exposes tools through `document.modelContext`,
  ReAgent detects them and hands them to the model automatically.
- **Host-injectable providers.** Register your own LLM provider with a custom
  setup UI; connection details stay in memory only.
- **Artifact store & attachments.** Opt-in OPFS-backed artifact tools and durable
  attachments via `getArtifactTools` / `createOpfsFiles`.
- **Pre-send call gate.** `beforeAgentCall` can stop a call before it streams,
  with host-rendered UI explaining why.
- **Key retention & custom providers.** API keys self-expire after a configurable
  window; add OpenAI/Anthropic-compatible endpoints on top of the built-ins.
- **Composable and headless.** Use the styled preset, or compose
  `ReAgentProvider` with the exported UI parts and hooks.
- **Themeable.** Tailwind v4 utilities with zero-specificity design tokens.
- **Local-first.** API keys and config in `localStorage`, conversations in
  `IndexedDB`.

## Install

```bash
# pnpm (default)
pnpm add @liyu1981/reagent

# npm
npm install @liyu1981/reagent
```

Peer dependencies: `@earendil-works/pi-agent-core@1.3.0`,
`@earendil-works/pi-ai@1.3.0`, `react@^19.2.0`, `react-dom@^19.2.0`.

## Quick start

```tsx
import { ReAgent } from '@liyu1981/reagent';

export function AgentPanel() {
  return (
    <div style={{ height: 'min(720px, 80vh)' }}>
      <ReAgent surface="glass" theme="dark" />
    </div>
  );
}
```

## Demos

Live demos, each with its full source on screen:

- **[Vanilla](https://liyu1981.github.io/reagent/demos)** — the preset and
  nothing else.
- **[Skills, tools & MCP](https://liyu1981.github.io/reagent/demos)** —
  host-defined skills, a custom tool and the Exa MCP server.
- **[Filesystem · Attachments](https://liyu1981.github.io/reagent/demos)** —
  OPFS-backed attachments and tools with a fake, in-page LLM.
- **[WebMCP](https://liyu1981.github.io/reagent/demos)** — tools registered by
  the page through WebMCP.
- **[Host provider](https://liyu1981.github.io/reagent/demos)** — a
  host-injected provider with its own setup UI.

For the demos that use a real model, ReAgent opens a session and points you at
**Settings → Model** to add an **OpenRouter** key (the only cloud provider
verified for browser use) or a local Ollama URL, then verify the connection.
The fake demos work without a key.

### Styles (Tailwind v4)

ReAgent ships Tailwind utilities. In your global stylesheet, after Tailwind:

```css
@import "tailwindcss";
@import "@liyu1981/reagent/styles.css";
@source "../node_modules/@liyu1981/reagent/dist";
```

Design tokens (`--background`, `--card`, `--border`, `--muted-foreground`,
`--primary`, `--accent`, `--destructive`, `--ring`, …) are the theming contract.
The package registers them as Tailwind theme colors and ships low-specificity
fallbacks, so an existing shadcn/ui theme just works.

## `<ReAgent />` props

Every host integration is optional.

| Prop | Type | Default | Purpose |
| ---- | ---- | ------- | ------- |
| `surface` | `'glass' \| 'solid'` | `'glass'` | Panel styling. |
| `theme` | `'light' \| 'dark'` | `'light'` | Theme for markdown/rendering. |
| `language` | `string` | `'en'` | Answer language and default copy. |
| `renderMarkdown` | `ComponentType<{ content; theme? }>` | plain `<pre>` | Render messages; opt-in built-in markdown via `@liyu1981/reagent/markdown`. |
| `uploadFile` | `(file: File) => Promise<string>` | — | Persist a file, return markdown. |
| `files` | `ReAgentFilesConfig \| null` | `null` | Opt-in durable attachments with preview/download (e.g. `createOpfsFileStore`). |
| `providerFilter` | `{ enabled?: string[]; disabled?: string[] }` | — | Which providers are registered. |
| `hostProviders` | `ReAgentHostProvider[]` | `[]` | Host-injected providers with their own setup UI. |
| `beforeAgentCall` | `ReAgentCallGate` | — | Pre-send gate that can stop a call. |
| `notify` | `(message, level?) => void` | no-op | Success/error notifications. |
| `messages` / `translate` | copy overrides / translator | English | i18n. |
| `extraTools` | `AgentTool<any>[]` | `[]` | Raw tools (e.g. MCP). |
| `extraDescriptors` | `AgentToolDescriptor[]` | `[]` | Registry tools shown in the Tools panel. |
| `storagePrefix` | `string` | `'agent'` | Namespace all persisted state; set per agent to run several on one page. |
| `draft` / `editor` / `selection` | editor integration | — | Let the agent edit an open document. |
| `onClose` / `onClearSelection` | callbacks | — | Header/selection hooks. |

See the [components reference](https://liyu1981.github.io/reagent/docs/components)
for the full list.

## Headless

`<ReAgent />` is only one arrangement. Import the provider, UI parts and hooks
to build your own:

```tsx
import { ReAgentProvider, ReAgentRoot, ReAgentMessageList, useReAgent } from '@liyu1981/reagent';

function CustomChat() {
  const { send, status } = useReAgent();
  return (
    <ReAgentRoot className="flex h-full flex-col">
      <ReAgentMessageList className="flex-1" />
      <button onClick={() => void send()} disabled={status === 'streaming'}>
        Send
      </button>
    </ReAgentRoot>
  );
}

<ReAgentProvider>
  <CustomChat />
</ReAgentProvider>;
```

`useReAgent()` exposes the full runtime (sessions, streaming state, tool calls,
composer state, `send`/`stop`, …). Configuration lives in an external store and
works outside React via `getAgentConfig` / `updateAgentConfig`.

## Providers

ReAgent registers the cloud providers **verified to work from the browser**
(only `openrouter` today) plus one custom OpenAI-compatible endpoint:

| Provider | Notes |
| -------- | ----- |
| `openrouter` | API key. Verified end-to-end from the browser; Test lists its live model catalog. |
| `ollama` | Custom local/OpenAI-compatible endpoint (Ollama, LM Studio, vLLM, …); defaults to `http://localhost:11434`, no key. |

Most AI gateways block direct browser requests (missing CORS headers), so the
rest of `pi-ai`'s providers are disabled until verified or put behind a backend
proxy. See the
[browser support table](https://liyu1981.github.io/reagent/docs/browser-support).

Credentials are managed from the settings UI or programmatically:

```ts
import { listAvailableModels, saveApiKey, setOllamaBaseUrl, testConnection } from '@liyu1981/reagent';

// Cloud (verified for browser use)
await saveApiKey('openrouter', 'sk-or-…');
await testConnection('openrouter');

// Local OpenAI-compatible endpoint (keyless)
setOllamaBaseUrl('http://localhost:11434');

listAvailableModels();
```

## Repository layout

```
.
├── src/            # the library (@liyu1981/reagent)
├── styles.css      # Tailwind entry + design tokens
├── docs/           # documentation markdown (source for the site)
└── site/           # Vite demo + documentation site (GitHub Pages)
```

## Docs & demo site

The `site/` package is a Vite app that powers the live documentation and the
interactive demo. On every push to `main`,
[`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml)
builds the library and the site and publishes `site/dist` to GitHub Pages.

Enable it once under **Settings → Pages → Build and deployment → Source: GitHub
Actions**.

## Development

```bash
pnpm install
pnpm build                  # build the library to dist/
pnpm typecheck              # typecheck the library
pnpm site:build             # build the library + the site
pnpm site:dev               # run the docs/demo site locally (self-signed HTTPS)
```

## License

[MIT](./LICENSE) © Yu Li
