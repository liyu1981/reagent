# Browser support & cloud providers

ReAgent runs the agent loop **in the browser**, so it calls model providers
directly from the page. Cloud gateways generally do not permit that:

- A CORS preflight must list every custom header the client sends
  (`x-stainless-*`, `anthropic-beta`, …). ReAgent strips the SDK telemetry
  headers, but gateways still vary.
- More importantly, most gateways **omit `Access-Control-Allow-Origin` on error
  responses** (a few omit it entirely). When a request fails — bad key,
  unknown model, rate limit, unsupported feature — the browser reports only an
  opaque *"No 'Access-Control-Allow-Origin' header"* error and hides the real
  status and body. That makes the failure impossible to diagnose or handle from
  client-side code.

Because of this, **cloud providers are disabled** except for the few verified
to allow browser requests.

## Status

Every provider `pi-ai` ships (42 at the time of writing), plus the custom local
endpoint. **To be tested** means we have not yet verified whether that gateway
allows browser (CORS) requests.

| Provider | Status | Notes |
| -------- | ------ | ----- |
| Custom local LLM (`ollama`) | ✅ Supported | Any OpenAI-compatible endpoint the browser can reach. Always available. |
| OpenRouter (`openrouter`) | ✅ Supported | Verified end-to-end (test + send). Its `/models` list is public. Its Anthropic-protocol endpoint needs header trimming in the browser (below). |
| Fireworks (`fireworks`) | ❌ Not supported | `/inference/v1/messages` returns no CORS headers. |
| MiniMax (`minimax`) | ❌ Not supported | Preflight rejects the Anthropic client's headers. |
| MiniMax CN (`minimax-cn`) | ❌ Not supported | Same as MiniMax. |
| OpenCode Zen (`opencode`) | ❌ Not supported | Tested; CORS-blocked. |
| OpenCode Go (`opencode-go`) | ❌ Not supported | Tested; CORS-blocked. |
| Vercel AI Gateway (`vercel-ai-gateway`) | ❌ Not supported | Tested; CORS-blocked. |
| NVIDIA NIM (`nvidia`) | ❌ Not supported | Tested; no CORS headers on `integrate.api.nvidia.com`, so browser requests are blocked. |
| Amazon Bedrock (`amazon-bedrock`) | ❓ To be tested | |
| Ant Ling (`ant-ling`) | ❓ To be tested | |
| Anthropic (`anthropic`) | ❓ To be tested | |
| Azure (`azure`) | ❓ To be tested | |
| Baseten (`baseten`) | ❓ To be tested | |
| Cerebras (`cerebras`) | ❓ To be tested | |
| Cloudflare AI Gateway (`cloudflare-ai-gateway`) | ❓ To be tested | |
| Cloudflare Workers AI (`cloudflare-workers-ai`) | ❓ To be tested | |
| DeepSeek (`deepseek`) | ❓ To be tested | |
| GitHub Copilot (`github-copilot`) | ❓ To be tested | |
| Google (`google`) | ❓ To be tested | |
| Google Vertex AI (`google-vertex`) | ❓ To be tested | |
| Groq (`groq`) | ❓ To be tested | |
| Hugging Face (`huggingface`) | ❓ To be tested | |
| Kimi For Coding (`kimi-coding`) | ❓ To be tested | |
| Meta (`meta`) | ❓ To be tested | |
| Mistral (`mistral`) | ❓ To be tested | |
| Moonshot AI (`moonshotai`) | ❓ To be tested | |
| Moonshot AI CN (`moonshotai-cn`) | ❓ To be tested | |
| OpenAI (`openai`) | ❓ To be tested | |
| OpenAI Codex legacy (`openai-codex`) | ❓ To be tested | OAuth-only. |
| Qwen Token Plan (`qwen-token-plan`) | ❓ To be tested | |
| Qwen Token Plan CN (`qwen-token-plan-cn`) | ❓ To be tested | |
| Qwen Token Plan Individual (`qwen-token-plan-individual`) | ❓ To be tested | |
| Radius (`radius`) | ❓ To be tested | |
| Together (`together`) | ❓ To be tested | |
| TypeSafe (`typesafe`) | ❓ To be tested | |
| xAI (`xai`) | ❓ To be tested | |
| Xiaomi (`xiaomi`) | ❓ To be tested | |
| Xiaomi Token Plan AMS (`xiaomi-token-plan-ams`) | ❓ To be tested | |
| Xiaomi Token Plan CN (`xiaomi-token-plan-cn`) | ❓ To be tested | |
| Xiaomi Token Plan SGP (`xiaomi-token-plan-sgp`) | ❓ To be tested | |
| Z.AI (`zai`) | ❓ To be tested | |
| Z.AI Coding CN (`zai-coding-cn`) | ❓ To be tested | |

Only the providers in `BROWSER_SUPPORTED_PROVIDERS` (`@liyu1981/reagent`) are
registered by default; everything else is hidden from **Settings → Model**
unless it is [re-enabled as a custom cloud provider](./models).

### OpenRouter and Anthropic-protocol models

Some OpenRouter models (its Claude entries) are served over OpenRouter's
Anthropic-compatible endpoint, `https://openrouter.ai/api/v1/messages`, which
pi-ai's Anthropic client reaches through the SDK's `beta.messages` resource. Its
CORS preflight allows a fixed header list that **omits `anthropic-version` and
`anthropic-beta`**, so the browser blocks the request with
*"Request header field anthropic-version is not allowed by
Access-Control-Allow-Headers in preflight response"*. The endpoint does not
need either header, so ReAgent's browser `fetch` drops both for `openrouter`
(see [Models & providers](./models#gateways-that-want-a-different-header)). The
only cost is the beta features those headers request (interleaved thinking),
which are unavailable from the browser.

## Testing providers from this page

The **provider test bench** below (on the docs site) re-enables any pi-ai
built-in on the fly through ReAgent's custom-provider API
(`addCustomCloudProvider({ id })`), so checking a gateway needs no code change:
paste a key, hit **Test**, and the result tells you whether the browser may
talk to it. A successful test marks the provider verified and its models show
up in **Settings → Model** of the demos.

- **Enable all** / **Disable all** toggle the whole built-in set at once. The
  bench also respects a host's
  [`providerFilter`](./models#choosing-providers), and re-enables a provider it
  finds switched off through `setProviderEnabled`.
- Keys saved here follow **Settings → General → API key retention** in any
  ReAgent on the same storage prefix.

## What still works

The **Custom Local LLM** provider is registered by default (exclude `ollama` in
[`providerFilter`](./models#choosing-providers) if you do not use it) — point
ReAgent at any OpenAI-compatible server the browser can reach: Ollama on
`http://localhost:11434`, LM Studio, vLLM, … See [Models & providers](./models).

## Making more providers work

Browser-direct calls to a gateway that does not send CORS headers cannot be
fixed in client code. Such a provider needs a **backend/proxy** that performs
the request server-side (CORS does not apply to server-to-server traffic) and
returns the response to the page. When that exists, add the provider to
`BROWSER_SUPPORTED_PROVIDERS` — or, with a proxy of your own, register it as a
custom provider with a `baseUrl` ([Models & providers](./models)).

Next: [Models & providers](./models) →
