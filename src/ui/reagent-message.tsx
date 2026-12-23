import type { AgentMessage } from '@earendil-works/pi-agent-core';
import type { ToolCall } from '@earendil-works/pi-ai';
import {
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  GitBranch,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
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

/** The assistant's reasoning blocks, one entry per thinking block. */
export function messageThinkingBlocks(message: AgentMessage): string[] {
  if (message.role !== 'assistant') {
    return [];
  }
  return message.content
    .filter((block): block is { type: 'thinking'; thinking: string } => block.type === 'thinking')
    .map(block => block.thinking);
}

/** The assistant's reasoning blocks, joined. */
export function messageThinking(message: AgentMessage): string {
  return messageThinkingBlocks(message).join('\n\n');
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
  const thinkingBlocks = messageThinkingBlocks(message);
  const files = getMessageFiles(message);

  const toolActivities = useMemo<ReAgentActivityTool[]>(
    () =>
      calledTools.map(call => {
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
      }),
    [calledTools, toolResults, toolLabels],
  );
  if (
    text === '' &&
    calledTools.length === 0 &&
    thinkingBlocks.length === 0 &&
    files.length === 0
  ) {
    return null;
  }

  return (
    <div className={cn('group flex items-start gap-2', className)}>
      <div className="glass-control-opaque mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg">
        <Bot className="size-3.5 text-muted-foreground" />
      </div>
      <div className="min-w-0 max-w-[88%] space-y-1.5">
        <ReAgentActivityGroup thinking={thinkingBlocks} tools={toolActivities} />
        {text !== '' && (
          <div className="glass-control-opaque rounded-2xl px-3 py-2">
            <Markdown content={text} theme={resolvedTheme} />
          </div>
        )}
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

/** One tool call (request grouped with its response) in the activity panel. */
export interface ReAgentActivityTool {
  id: string;
  label: string;
  status: 'running' | 'done' | 'error';
  args?: Record<string, unknown>;
  resultText?: string;
  isError?: boolean;
}

type ActivityTab = 'thinking' | 'tools';

/**
 * One collapsed indicator aggregating an assistant message's reasoning steps
 * and tool calls. Expanding it reveals a tabbed, paginated view: each tab
 * pages through its entries (a thinking block, or one tool call's request and
 * response). It stays in the transcript after the final answer, collapsed.
 */
export function ReAgentActivityGroup({
  thinking = [],
  tools = [],
  streaming = false,
  className,
}: {
  thinking?: string[];
  tools?: ReAgentActivityTool[];
  streaming?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<ActivityTab>(thinking.length > 0 ? 'thinking' : 'tools');
  const [thinkingPage, setThinkingPage] = useState(() => thinking.length);
  const [toolPage, setToolPage] = useState(() => tools.length);

  // Follow the newest block / call while streaming.
  useEffect(() => {
    setThinkingPage(thinking.length);
  }, [thinking.length]);
  useEffect(() => {
    setToolPage(tools.length);
  }, [tools.length]);

  const thinkingTotal = thinking.length;
  const toolsTotal = tools.length;
  if (thinkingTotal === 0 && toolsTotal === 0) {
    return null;
  }

  const thinkingIndex = Math.min(Math.max(1, thinkingPage), Math.max(1, thinkingTotal));
  const toolIndex = Math.min(Math.max(1, toolPage), Math.max(1, toolsTotal));
  const activeTab: ActivityTab =
    (tab === 'thinking' && thinkingTotal === 0) || (tab === 'tools' && toolsTotal === 0)
      ? tab === 'thinking'
        ? 'tools'
        : 'thinking'
      : tab;
  const activePage = activeTab === 'thinking' ? thinkingIndex : toolIndex;
  const activeTotal = activeTab === 'thinking' ? thinkingTotal : toolsTotal;
  const step = (delta: number) => {
    if (activeTab === 'thinking') {
      setThinkingPage(p => Math.min(Math.max(1, p + delta), thinkingTotal));
    } else {
      setToolPage(p => Math.min(Math.max(1, p + delta), toolsTotal));
    }
  };
  const currentTool = activeTab === 'tools' ? tools[toolIndex - 1] : undefined;

  return (
    <div className={cn('space-y-1', className)}>
      <button
        type="button"
        onClick={() => setExpanded(prev => !prev)}
        aria-expanded={expanded}
        className="flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-xs text-muted-foreground transition hover:text-foreground"
      >
        {streaming ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
        {thinkingTotal > 0 && (
          <span>
            {t('agent.activityThinking')} {thinkingIndex}/{thinkingTotal}
          </span>
        )}
        {thinkingTotal > 0 && toolsTotal > 0 && <span aria-hidden>·</span>}
        {toolsTotal > 0 && (
          <span>
            {t('agent.activityToolCalls')} {toolIndex}/{toolsTotal}
          </span>
        )}
        <ChevronDown className={cn('size-3 transition-transform', expanded && 'rotate-180')} />
      </button>
      {expanded && (
        <div className="rounded-lg border border-border/40 bg-muted/30 text-xs">
          <div className="flex items-center gap-1 border-b border-border/40 px-1.5 pt-1">
            <ActivityTabButton
              active={activeTab === 'thinking'}
              disabled={thinkingTotal === 0}
              onClick={() => setTab('thinking')}
            >
              {t('agent.activityThinking')}
            </ActivityTabButton>
            <ActivityTabButton
              active={activeTab === 'tools'}
              disabled={toolsTotal === 0}
              onClick={() => setTab('tools')}
            >
              {t('agent.activityToolCalls')}
            </ActivityTabButton>
          </div>
          <div className="flex items-center justify-between gap-2 px-2 py-1">
            <span className="text-muted-foreground">
              {activePage} of {activeTotal}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => step(-1)}
                disabled={activePage === 1}
                aria-label="Previous"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                disabled={activePage === activeTotal}
                aria-label="Next"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="size-3" />
              </button>
            </div>
          </div>
          <div className="px-2 pb-2">
            {activeTab === 'thinking' && thinkingTotal > 0 && (
              <pre className="thin-scrollbar max-h-64 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/40 px-2 py-1.5 font-sans leading-relaxed text-muted-foreground">
                {thinking[thinkingIndex - 1]}
              </pre>
            )}
            {activeTab === 'tools' && currentTool !== undefined && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  {currentTool.status === 'running' && (
                    <Loader2 className="size-3 animate-spin text-muted-foreground" />
                  )}
                  {currentTool.status === 'error' && <X className="size-3 text-destructive" />}
                  <span className="font-medium">{currentTool.label}</span>
                </div>
                {currentTool.args !== undefined && (
                  <div>
                    <span className="font-medium text-muted-foreground">
                      {t('agent.activityRequest')}:
                    </span>
                    <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-foreground/80">
                      {JSON.stringify(currentTool.args, null, 2)}
                    </pre>
                  </div>
                )}
                {currentTool.resultText !== undefined && (
                  <div>
                    <span
                      className={cn(
                        'font-medium',
                        currentTool.isError ? 'text-destructive' : 'text-muted-foreground',
                      )}
                    >
                      {currentTool.isError ? t('agent.toolError') : t('agent.activityResponse')}:
                    </span>
                    <pre className="mt-0.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-foreground/80">
                      {currentTool.resultText}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ActivityTabButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'rounded-t-md px-2 py-1 transition',
        active ? 'bg-muted/60 text-foreground' : 'text-muted-foreground hover:text-foreground',
        disabled && 'cursor-not-allowed opacity-40 hover:text-muted-foreground',
      )}
    >
      {children}
    </button>
  );
}
