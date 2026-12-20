import type { ReactNode } from 'react';
import type { Components } from 'react-markdown';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ReAgentMarkdown, ReAgentTheme } from './core/messages';
import { cn } from './lib/utils';

/** Per-element react-markdown overrides (`{ a: MyLink }`, `{ img: … }`, …). */
export type MarkdownComponents = Components;

const BUILTIN_MARKDOWN_CLASS = cn(
  'text-sm leading-relaxed break-words',
  '[&>*:first-child]:mt-0 [&>*:last-child]:mb-0',
  '[&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-base [&_h1]:font-semibold',
  '[&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold',
  '[&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-sm [&_h3]:font-semibold',
  '[&_h4]:mt-3 [&_h4]:mb-1.5 [&_h4]:text-sm [&_h4]:font-semibold',
  '[&_h5]:mt-2 [&_h5]:mb-1 [&_h5]:text-xs [&_h5]:font-semibold',
  '[&_h6]:mt-2 [&_h6]:mb-1 [&_h6]:text-xs [&_h6]:font-semibold',
  '[&_p]:my-2',
  '[&_ul]:my-2 [&_ul]:list-disc [&_ul]:ps-5',
  '[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:ps-5',
  '[&_li]:my-0.5',
  '[&_blockquote]:my-2 [&_blockquote]:border-s-2 [&_blockquote]:border-border [&_blockquote]:ps-3 [&_blockquote]:text-muted-foreground',
  '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.85em]',
  '[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-border [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:text-xs',
  '[&_pre_code]:bg-transparent [&_pre_code]:p-0',
  '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2',
  '[&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg',
  '[&_hr]:my-4 [&_hr]:border-border',
  '[&_table]:my-2 [&_table]:block [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:text-xs',
  '[&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-2 [&_th]:py-1 [&_th]:text-start [&_th]:font-semibold',
  '[&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1',
);

function ExternalAwareLink({ href, children }: { href?: string; children?: ReactNode }) {
  if (href !== undefined && /^(https?:|mailto:)/i.test(href)) {
    return (
      <a href={href} target="_blank" rel="noreferrer noopener">
        {children}
      </a>
    );
  }
  return <a href={href}>{children}</a>;
}

/** The per-element defaults the built-in renderer ships. Spread to extend, don't replace. */
export const BUILTIN_MARKDOWN_COMPONENTS: Components = {
  a: ExternalAwareLink,
};

export interface MarkdownProps {
  content: string;
  theme?: ReAgentTheme;
  /** Shallow-merged over {@link BUILTIN_MARKDOWN_COMPONENTS}; keys you omit keep the default. */
  components?: MarkdownComponents;
}

export function Markdown({ content, theme, components }: MarkdownProps) {
  const merged =
    components === undefined
      ? BUILTIN_MARKDOWN_COMPONENTS
      : { ...BUILTIN_MARKDOWN_COMPONENTS, ...components };
  return (
    <div className={cn(BUILTIN_MARKDOWN_CLASS, theme === 'dark' && 'dark')} data-reagent-markdown>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={merged}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

export interface CreateMarkdownOptions {
  /** Per-element overrides, e.g. `{ a: MyLink }` to transform links. */
  components?: MarkdownComponents;
}

/** Build a `renderMarkdown` component with fixed per-element overrides. */
export function createMarkdown(options: CreateMarkdownOptions = {}): ReAgentMarkdown {
  const { components } = options;
  function CreatedMarkdown({ content, theme }: { content: string; theme?: ReAgentTheme }) {
    return <Markdown content={content} theme={theme} components={components} />;
  }
  return CreatedMarkdown;
}
