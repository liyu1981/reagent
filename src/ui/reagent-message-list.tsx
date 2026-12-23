import type { AgentMessage } from '@earendil-works/pi-agent-core';
import { Bot } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { useReAgent } from '../core/hooks';
import { useTranslation } from '../core/i18n';
import { cn } from '../lib/utils';
import { ReAgentActivityGroup, ReAgentMessage } from './reagent-message';

export interface ReAgentMessageListProps extends ComponentProps<'div'> {
  renderMessage?: (message: AgentMessage, index: number) => ReactNode;
}

export function ReAgentMessageList({
  className,
  renderMessage,
  ...props
}: ReAgentMessageListProps) {
  const { t } = useTranslation();
  const { activeSession, models, streamingText, streamingThinking, isThinking, toolCalls, error } =
    useReAgent();

  const scrollRef = useRef<HTMLDivElement>(null);
  const messages = activeSession?.messages ?? [];

  const toolResults = useMemo(() => {
    const map = new Map<string, AgentMessage>();
    for (const message of messages) {
      if (message.role === 'toolResult') {
        map.set(message.toolCallId, message);
      }
    }
    return map;
  }, [messages]);

  const toolCallItems = useMemo(() => {
    return toolCalls.map(chip => ({
      id: chip.id,
      label: chip.label,
      status: chip.status,
      args: chip.args,
      resultText:
        chip.result !== undefined
          ? typeof chip.result === 'string'
            ? chip.result
            : JSON.stringify(chip.result, null, 2)
          : undefined,
    }));
  }, [toolCalls]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element !== null) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages, streamingText, toolCalls]);

  const activityThinking =
    isThinking && streamingText === '' && streamingThinking !== '' ? [streamingThinking] : [];
  const activityStreaming = isThinking || toolCallItems.some(chip => chip.status === 'running');

  return (
    <div
      ref={scrollRef}
      data-slot="reagent-message-list"
      className={cn('thin-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto p-2', className)}
      {...props}
    >
      {messages.length === 0 && models.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-1.5 px-3 py-8 text-center">
          <Bot className="size-5 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">{t('agent.noModelsHint')}</p>
        </div>
      )}

      {messages.map((message, index) =>
        renderMessage !== undefined ? (
          <div key={`${message.role}-${message.timestamp}-${index}`}>
            {renderMessage(message, index)}
          </div>
        ) : (
          <ReAgentMessage
            key={`${message.role}-${message.timestamp}-${index}`}
            message={message}
            index={index}
            toolResults={toolResults}
          />
        ),
      )}

      {(activityThinking.length > 0 || toolCallItems.length > 0) && (
        <ReAgentActivityGroup
          thinking={activityThinking}
          tools={toolCallItems}
          streaming={activityStreaming}
        />
      )}

      {streamingText !== '' && (
        <div className="flex items-start gap-2">
          <div className="glass-control-opaque mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg">
            <Bot className="size-3.5 text-muted-foreground" />
          </div>
          <div className="min-w-0 max-w-[88%] rounded-2xl border border-border/40 bg-muted/40 px-3 py-2">
            <pre className="whitespace-pre-wrap font-sans text-sm">{streamingText}</pre>
          </div>
        </div>
      )}

      {error !== null && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-xs text-destructive">
          {t('agent.errorPrefix')} {error}
        </div>
      )}
    </div>
  );
}
