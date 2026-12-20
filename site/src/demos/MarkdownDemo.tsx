import type { FetchFunction } from '@earendil-works/pi-ai';
import type { ReAgentHostProvider, ReAgentHostProviderConfig } from '@liyu1981/reagent';
import { ReAgent, updateAgentConfig } from '@liyu1981/reagent';
import { createMarkdown, type MarkdownComponents } from '@liyu1981/reagent/markdown';
import { useRef, type ReactNode } from 'react';

const FAKE_PROVIDER_ID = 'fake-markdown';
const FAKE_MODEL_ID = 'fake-markdown';
const FAKE_BASE_URL = 'https://fake-markdown.invalid/v1';

interface DemoProps {
  theme: 'light' | 'dark';
  surface?: 'glass' | 'solid';
  notify?: (message: string, level?: 'success' | 'error') => void;
}

function lastUserText(messages: { role?: string; content?: unknown }[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== 'user') {
      continue;
    }
    const content = message.content;
    if (typeof content === 'string') {
      return content;
    }
    if (!Array.isArray(content)) {
      return '';
    }
    return content
      .map(part =>
        part !== null && typeof part === 'object' && 'text' in part && typeof part.text === 'string'
          ? part.text
          : '',
      )
      .join('');
  }
  return '';
}

let chunkId = 0;

function sseTextResponse(text: string): Response {
  chunkId += 1;
  const chunk = (delta: Record<string, unknown>, finish: string | null) =>
    `data: ${JSON.stringify({
      id: `chatcmpl-fake-markdown-${chunkId}`,
      object: 'chat.completion.chunk',
      created: Math.floor(Date.now() / 1000),
      model: FAKE_MODEL_ID,
      choices: [{ index: 0, delta, finish_reason: finish }],
    })}\n\n`;
  const body =
    chunk({ role: 'assistant', content: text }, null) +
    chunk({}, 'stop') +
    'data: [DONE]\n\n';
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache',
    },
  });
}

const SHOWCASE = `## Markdown, rendered by the built-in

Here is a paragraph with **bold**, *italic*, ~~strikethrough~~ and \`inline code\`,
plus a [link](https://example.com) that opens in a new tab.

> Blockquotes get a muted left border.

### Lists

1. Ordered items
2. …with nesting
   - and unordered children

### A GFM table

| Feature | Supported | Notes |
| ------ | --------- | ----- |
| Tables | ✅ | From remark-gfm |
| Task lists | ✅ | See below |
| Footnotes | ❌ | Not in the default plugin set |

### Task list

- [x] Headings
- [x] Tables
- [ ] Your own \`components\` overrides

\`\`\`ts
function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
\`\`\`

Every code block above has a **copy button** — that is a \`components.pre\` override,
not part of the built-in renderer. This response came from the fake LLM.`;

const TABLE_REPLY = `Sure — a comparison table:

| Renderer | Size (gzip) | Output |
| -------- | ----------- | ------ |
| Built-in (\`/markdown\`) | ~50 KB | React elements |
| Host \`renderMarkdown\` | whatever you ship | anything |

Ask for “checklist” or “code” for other showcases.`;

const CHECKLIST_REPLY = `Here is a task list:

- [x] Install \`react-markdown\` and \`remark-gfm\`
- [x] Import \`createMarkdown\` from \`@liyu1981/reagent/markdown\`
- [ ] Pass it as \`renderMarkdown\`
- [ ] Ship it`;

const CODE_REPLY = `Two fenced blocks, both copyable:

\`\`\`python
def fib(n: int) -> int:
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a
\`\`\`

\`\`\`bash
npm install react-markdown remark-gfm
\`\`\``;

/** A deterministic fake OpenAI-compatible endpoint with canned markdown replies. */
const fakeFetch: FetchFunction = async (input, init) => {
  const url =
    typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
  if (!url.startsWith(FAKE_BASE_URL)) {
    return fetch(input, init);
  }
  let body: { messages?: { role?: string; content?: unknown }[] } = {};
  if (typeof init?.body === 'string') {
    try {
      body = JSON.parse(init.body) as typeof body;
    } catch {
      body = {};
    }
  }
  const userText = lastUserText(body.messages ?? []);
  if (/\btable\b/i.test(userText)) {
    return sseTextResponse(TABLE_REPLY);
  }
  if (/\b(checklist|task list|todo)\b/i.test(userText)) {
    return sseTextResponse(CHECKLIST_REPLY);
  }
  if (/\bcode\b/i.test(userText)) {
    return sseTextResponse(CODE_REPLY);
  }
  return sseTextResponse(SHOWCASE);
};

const FAKE_CONFIG: ReAgentHostProviderConfig = {
  baseUrl: FAKE_BASE_URL,
  apiKey: 'fake-api-key',
  models: [FAKE_MODEL_ID],
  fetch: fakeFetch,
};

function FakeSetup() {
  return (
    <div className="space-y-2 rounded-xl border border-border/50 p-3 text-sm">
      <p className="font-medium">Fake Markdown LLM</p>
      <p className="text-xs text-muted-foreground">
        This provider is an in-page mock. It streams canned markdown through the OpenAI chat
        protocol and never contacts a model server.
      </p>
    </div>
  );
}

const fakeProvider: ReAgentHostProvider = {
  id: FAKE_PROVIDER_ID,
  name: 'Fake Markdown LLM',
  component: FakeSetup,
  getConfig: () => FAKE_CONFIG,
};

/** Select the fake model before the provider mounts. */
export function prepareMarkdownDemo(): void {
  updateAgentConfig({
    model: { providerId: FAKE_PROVIDER_ID, modelId: FAKE_MODEL_ID },
    thinkingLevel: 'off',
    toolsDisabled: [],
  });
}

/** Customization example: a copy button on every fenced code block. */
function CopyablePre({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);

  async function copy(): Promise<void> {
    const text = ref.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
  }

  return (
    <div className="group/pre relative">
      <pre ref={ref}>{children}</pre>
      <button
        type="button"
        onClick={() => void copy()}
        className="absolute end-2 top-2 rounded-md border border-border bg-background/80 px-1.5 py-0.5 text-[0.7rem] opacity-0 transition group-hover/pre:opacity-100"
      >
        Copy
      </button>
    </div>
  );
}

const markdownComponents: MarkdownComponents = {
  pre: CopyablePre,
};

const renderMarkdown = createMarkdown({ components: markdownComponents });

/**
 * The built-in `@liyu1981/reagent/markdown` renderer with a fake LLM. Ask for
 * “table”, “checklist” or “code” for focused showcases, or anything else for
 * the full tour.
 */
export function MarkdownDemo({ theme, surface = 'glass', notify }: DemoProps) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <strong className="font-semibold">Fake LLM demo.</strong> No real model is called. Replies
        are canned markdown rendered by the built-in{' '}
        <code>@liyu1981/reagent/markdown</code> renderer. Try asking for a “table”, a “checklist”
        or some “code”.
      </div>
      <div className="min-h-0 flex-1">
        <ReAgent
          theme={theme}
          surface={surface}
          renderMarkdown={renderMarkdown}
          hostProviders={[fakeProvider]}
          notify={notify}
        />
      </div>
    </div>
  );
}