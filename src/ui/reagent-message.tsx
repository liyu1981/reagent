import type { AgentMessage } from '@earendil-works/pi-agent-core';
import type { ToolCall } from '@earendil-works/pi-ai';
import {
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  GitBranch,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getMessageFiles } from '../core/attachments';
import { useReAgent } from '../core/hooks';
import { useMarkdown, useResolvedTheme, useToast, useTranslation } from '../core/i18n';
import { cn } from '../lib/utils';
import { ReAgentFileAttachment } from './reagent-file-attachment';

function DefaultMarkdown({ content }: { content: string; theme?: 'light' | 'dark' }) {
  return <pre className="whitespace-pre-wrap font-sans text-sm">{content}</pre>;
}

export function messageText(message: AgentMessage): string {
  if (message.role === 'assistant') {
    return message.content
      .filter(block => block.type === 'text')
      .map(block => (block.type === 'text' ? block.text : ''))
      .join('\n');
  }
  if (message.role === 'user') {
    return typeof message.content === 'string'
      ? message.content
      : message.content
          .filter(block => block.type === 'text')
          .map(block => (block.type === 'text' ? block.text : ''))
          .join('\n');
  }
  return '';
}

function toolCallBlocks(message: AgentMessage): ToolCall[] {
  if (message.role !== 'assistant') {
    return [];
  }
  return message.content.filter((block): block is ToolCall => block.type === 'toolCall');
}

/** The assistant's reasoning blocks, joined. */
export function messageThinking(message: AgentMessage): string {
  if (message.role !== 'assistant') {
    return '';
  }
  return message.content
    .filter((block): block is { type: 'thinking'; thinking: string } => block.type === 'thinking')
    .map(block => block.thinking)
    .join('\n\n');
}

export interface ReAgentMessageProps {
  message: AgentMessage;
  index: number;
  toolResults?: Map<string, AgentMessage>;
  className?: string;
}

export function ReAgentMessage({ message, index, toolResults, className }: ReAgentMessageProps) {
  const { t } = useTranslation();
  const resolvedTheme = useResolvedTheme();
  const Markdown = useMarkdown() ?? DefaultMarkdown;
  const { activeSession, forkSession, toolLabels } = useReAgent();

  const branchFromHere = () => {
    if (activeSession !== null) {
      void forkSession(activeSession.id, index + 1);
    }
  };

  if (message.role === 'user') {
    const text = messageText(message);
    const files = getMessageFiles(message);
    const hasStoredImages = files.some(file => file.mimeType.startsWith('image/'));
    const images =
      typeof message.content === 'string'
        ? []
        : message.content.filter(
            (block): block is { type: 'image'; data: string; mimeType: string } =>
              block.type === 'image',
          );
    return (
      <div className={cn('group flex justify-end', className)}>
        <div className="max-w-[88%] space-y-1.5 rounded-2xl bg-accent px-3 py-2 text-sm text-accent-foreground">
          {files.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {files.map((file, fileIndex) => (
                <ReAgentFileAttachment
                  key={`${file.id}-${fileIndex}`}
                  file={file}
                  compact
                  className="w-full min-w-56 bg-background/60"
                />
              ))}
            </div>
          )}
          {!hasStoredImages && images.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {images.map((img, imgIndex) => (
                <img
                  key={`${message.timestamp}-img-${imgIndex}`}
                  src={`data:${img.mimeType};base64,${img.data}`}
                  alt=""
                  className="max-h-48 rounded-lg"
                />
              ))}
            </div>
          )}
          {text !== '' && <p className="whitespace-pre-wrap">{text}</p>}
        </div>
        <div className="flex flex-col gap-1">
          <CopyButton text={text} label={t('agent.copyMessage')} />
          <BranchButton onClick={branchFromHere} label={t('agent.sessionBranchFromHere')} />
        </div>
      </div>
    );
  }

  if (message.role === 'toolResult') {
    return null;
  }
  if (message.role !== 'assistant') {
    return null;
  }

  const text = messageText(message);
  const calledTools = toolCallBlocks(message);
  const reasoning = messageThinking(message);
  const files = getMessageFiles(message);

  /** Group repeated calls to the same tool into one carousel group. */
  const toolCallGroups = useMemo(() => {
    const items: ReAgentToolGroupItem[] = calledTools.map(call => {
      const result = toolResults?.get(call.id);
      return {
        id: call.id,
        label: toolLabels.get(call.name) ?? call.name,
        status: 'done',
        args: call.arguments,
        resultText:
          result?.role === 'toolResult'
            ? result.content
                .map(block => (block.type === 'text' ? block.text : '[image]'))
                .join('\n')
            : undefined,
        isError: result?.role === 'toolResult' ? result.isError : undefined,
      };
    });
    return groupToolCalls(items);
  }, [calledTools, toolResults, toolLabels]);
  if (text === '' && calledTools.length === 0 && reasoning === '' && files.length === 0) {
    return null;
  }

  return (
    <div className={cn('group flex items-start gap-2', className)}>
      <div className="glass-control-opaque mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg">
        <Bot className="size-3.5 text-muted-foreground" />
      </div>
      <div className="min-w-0 max-w-[88%] space-y-1.5">
        {reasoning !== '' && <ReAgentThinking content={reasoning} />}
        {text !== '' && (
          <div className="glass-control-opaque rounded-2xl px-3 py-2">
            <Markdown content={text} theme={resolvedTheme} />
          </div>
        )}
        {toolCallGroups.map(group => (
          <ReAgentToolGroup key={group.label} label={group.label} items={group.items} />
        ))}
        {files.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {files.map((file, fileIndex) => (
              <ReAgentFileAttachment
                key={`${file.id}-${fileIndex}`}
                file={file}
                compact
                className="w-full min-w-56"
              />
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <RegenerateButton index={index} label={t('agent.regenerateMessage')} />
        <CopyButton text={text} label={t('agent.copyMessage')} />
        <BranchButton onClick={branchFromHere} label={t('agent.sessionBranchFromHere')} />
      </div>
    </div>
  );
}

function RegenerateButton({ index, label }: { index: number; label: string }) {
  const { regenerate } = useReAgent();
  const handleRegenerate = async () => {
    await regenerate(index);
  };
  return (
    <button
      type="button"
      onClick={() => void handleRegenerate()}
      aria-label={label}
      title={label}
      className="mt-0.5 self-start rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100"
    >
      <RotateCcw className="size-3" />
    </button>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Copied');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Copy failed');
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={label}
      title={copied ? 'Copied' : label}
      className="mt-0.5 self-start rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100"
    >
      <Copy className="size-3" />
    </button>
  );
}

/** Collapsible disclosure for an assistant message's reasoning. */
export function ReAgentThinking({ content, className }: { content: string; className?: string }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={cn('space-y-1', className)}>
      <button
        type="button"
        onClick={() => setExpanded(prev => !prev)}
        aria-expanded={expanded}
        className="flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-xs text-muted-foreground transition hover:text-foreground"
      >
        <Sparkles className="size-3" />
        {expanded ? t('agent.hideThinking') : t('agent.showThinking')}
        <ChevronDown className={cn('size-3 transition-transform', expanded && 'rotate-180')} />
      </button>
      {expanded && (
        <pre className="thin-scrollbar max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border/40 bg-muted/30 px-3 py-2 font-sans text-xs leading-relaxed text-muted-foreground">
          {content}
        </pre>
      )}
    </div>
  );
}

function BranchButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="mt-0.5 self-start rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100"
    >
      <GitBranch className="size-3" />
    </button>
  );
}

interface ReAgentToolCallProps {
  call: ToolCall;
  result?: AgentMessage;
  label: string;
  expanded: boolean;
  onToggle: () => void;
}

export function ReAgentToolCall({ call, result, label, expanded, onToggle }: ReAgentToolCallProps) {
  const { t } = useTranslation();
  const hasDetails = result !== undefined;
  return (
    <div>
      <button
        type="button"
        onClick={hasDetails ? onToggle : undefined}
        className={`flex items-center gap-1 rounded-lg border border-border/40 px-2 py-1 text-xs font-normal ${hasDetails ? 'cursor-pointer hover:bg-muted/40' : ''}`}
      >
        <Sparkles className="size-3" />
        <span>{t('agent.usedTool', { tool: label })}</span>
        {hasDetails && (
          <ChevronDown
            className={`size-3 shrink-0 text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        )}
      </button>
      {expanded && hasDetails && result !== undefined && result.role === 'toolResult' && (
        <div className="mt-1 space-y-1 rounded-lg border border-border/40 bg-muted/30 p-2 text-xs">
          <div>
            <span className="font-medium text-muted-foreground">{t('agent.toolArgs')}:</span>
            <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mans text-foreground/80">
              {JSON.stringify(call.arguments, null, 2)}
            </pre>
          </div>
          <div>
            <span className="font-medium text-muted-foreground">
              {result.isError ? t('agent.toolError') : t('agent.toolResult')}:
            </span>
            <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mans text-foreground/80">
              {result.content
                .map(block => (block.type === 'text' ? block.text : '[image]'))
                .join('\n')}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/** A single tool call (or result) within a carousel group. */
export interface ReAgentToolGroupItem {
  id: string;
  label: string;
  status: 'running' | 'done' | 'error';
  args?: Record<string, unknown>;
  resultText?: string;
  isError?: boolean;
}

/** Group repeated calls to the same tool, preserving first-seen label order. */
export function groupToolCalls(
  items: ReAgentToolGroupItem[],
): { label: string; items: ReAgentToolGroupItem[] }[] {
  const groups = new Map<string, ReAgentToolGroupItem[]>();
  const order: string[] = [];
  for (const item of items) {
    if (!groups.has(item.label)) {
      groups.set(item.label, []);
      order.push(item.label);
    }
    groups.get(item.label)!.push(item);
  }
  return order.map(label => ({ label, items: groups.get(label)! }));
}

/** One button per tool, expanded into a carousel of its calls (latest first). */
export function ReAgentToolGroup({
  label,
  items,
}: {
  label: string;
  items: ReAgentToolGroupItem[];
}) {
  const { t } = useTranslation();
  const total = items.length;
  const [expanded, setExpanded] = useState(false);
  // Start on the latest call (chronological page == total), and jump back to it
  // whenever a new call arrives while streaming.
  const [page, setPage] = useState(() => total);
  useEffect(() => {
    setPage(total);
  }, [total]);
  const current = items[page - 1]!;

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded(prev => !prev)}
        aria-expanded={expanded}
        className="flex items-center gap-1 rounded-lg border border-border/40 px-2 py-1 text-xs font-normal cursor-pointer hover:bg-muted/40"
      >
        <Sparkles className="size-3" />
        <span>{t('agent.usedTool', { tool: label })}</span>
        {total > 1 && (
          <span className="text-muted-foreground">
            {page} / {total}
          </span>
        )}
        <ChevronDown
          className={`size-3 shrink-0 text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && total > 0 && (
        <div className="mt-1 space-y-1 rounded-lg border border-border/40 bg-muted/30 p-2 text-xs">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5">
              {current.status === 'running' && <Sparkles className="size-3 animate-pulse" />}
              {current.status === 'error' && <X className="size-3 text-destructive" />}
              <span className="text-muted-foreground">
                {page} / {total}
              </span>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                aria-label="Previous call"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => setPage(p => Math.min(total, p + 1))}
                disabled={page === total}
                aria-label="Next call"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="size-3" />
              </button>
            </div>
          </div>
          {current.args !== undefined && (
            <div>
              <span className="font-medium text-muted-foreground">{t('agent.toolArgs')}:</span>
              <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mans text-foreground/80">
                {JSON.stringify(current.args, null, 2)}
              </pre>
            </div>
          )}
          {current.resultText !== undefined && (
            <div>
              <span className="font-medium text-muted-foreground">
                {current.isError ? t('agent.toolError') : t('agent.toolResult')}:
              </span>
              <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mans text-foreground/80">
                {current.resultText}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ReAgentToolChip({
  label,
  status,
  args,
  result,
  expanded,
  onToggle,
}: {
  label: string;
  status: 'running' | 'done' | 'error';
  args?: Record<string, unknown>;
  result?: unknown;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const hasDetails = args !== undefined;
  return (
    <div>
      <button
        type="button"
        onClick={hasDetails ? onToggle : undefined}
        className={`flex items-center gap-1 rounded-lg border border-border/40 bg-muted/40 px-2 py-1 text-xs ${hasDetails ? 'cursor-pointer hover:bg-muted/60' : ''}`}
      >
        {status === 'running' && <Sparkles className="size-3 animate-pulse" />}
        {status === 'done' && <Sparkles className="size-3" />}
        {status === 'error' && <X className="size-3 text-destructive" />}
        <span>{label}</span>
        {hasDetails && (
          <ChevronDown
            className={`size-3 shrink-0 text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        )}
      </button>
      {expanded && hasDetails && (
        <div className="mt-1 space-y-1 rounded-lg border border-border/40 bg-muted/30 p-2 text-xs">
          <div>
            <span className="font-medium text-muted-foreground">{t('agent.toolArgs')}:</span>
            <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mans text-foreground/80">
              {JSON.stringify(args, null, 2)}
            </pre>
          </div>
          {result !== undefined && (
            <div>
              <span className="font-medium text-muted-foreground">{t('agent.toolResult')}:</span>
              <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mans text-foreground/80">
                {typeof result === 'string' ? result : JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
