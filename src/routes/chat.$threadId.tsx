import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, MessageSquare, Bot, Sparkles } from "lucide-react";

import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
} from "@/components/ai-elements/message";
import { AgentMessage } from "@/components/ai-elements/agent-message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  loadThreads,
  newThreadId,
  saveThreads,
  titleFromMessages,
  type Thread,
} from "@/lib/chat-storage";
import { loadSalesDataset } from "@/lib/sales-storage";
import { defaultFilters } from "@/lib/sales-dashboard";
import { buildAgentContext } from "@/lib/agent-context";

export const Route = createFileRoute("/chat/$threadId")({
  component: ChatThreadPage,
});

const SUGGESTIONS = [
  "Qual a receita total e o ticket médio no período?",
  "Mostre a evolução mensal da receita em gráfico",
  "Quais são os top 5 produtos por receita?",
  "Como está a distribuição de clientes Ouro, Prata e Bronze?",
  "Quais regiões têm melhor desempenho de vendas?",
  "Exportar o ranking dos top vendedores em CSV",
];

function ChatThreadPage() {
  const { threadId } = useParams({ from: "/chat/$threadId" });
  const navigate = useNavigate();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [agentContext, setAgentContext] = useState<string | undefined>(undefined);
  const agentContextRef = useRef<string | undefined>(undefined);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Load dataset context once on mount
  useEffect(() => {
    loadSalesDataset()
      .then((dataset) => {
        if (dataset) {
          const filters = defaultFilters(dataset);
          const ctx = buildAgentContext(dataset, filters);
          agentContextRef.current = ctx;
          setAgentContext(ctx);
        }
      })
      .catch(() => { /* no dataset loaded yet */ });
  }, []);

  useEffect(() => {
    const loaded = loadThreads();
    if (loaded.length === 0) {
      const t: Thread = { id: threadId, title: "Nova conversa", updatedAt: Date.now(), messages: [] };
      saveThreads([t]);
      setThreads([t]);
    } else if (!loaded.find((t) => t.id === threadId)) {
      const t: Thread = { id: threadId, title: "Nova conversa", updatedAt: Date.now(), messages: [] };
      const next = [t, ...loaded];
      saveThreads(next);
      setThreads(next);
    } else {
      setThreads(loaded);
    }
    setHydrated(true);
  }, [threadId]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === threadId),
    [threads, threadId],
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest({ id, messages, trigger, messageId, body }) {
          return {
            body: { ...body, id, messages, trigger, messageId, context: agentContextRef.current },
          };
        },
      }),
    [],
  );

  const { messages, sendMessage, status, setMessages } = useChat({
    id: threadId,
    messages: activeThread?.messages ?? [],
    transport,
    onError: (e) => console.error(e),
  });

  useEffect(() => {
    if (!hydrated) return;
    setMessages(activeThread?.messages ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (status === "submitted" || status === "streaming") return;
    setThreads((prev) => {
      const idx = prev.findIndex((t) => t.id === threadId);
      if (idx === -1) return prev;
      const current = prev[idx];
      const updated: Thread = {
        ...current,
        messages: messages as UIMessage[],
        title: current.title === "Nova conversa" ? titleFromMessages(messages as UIMessage[]) : current.title,
        updatedAt: Date.now(),
      };
      const next = [...prev];
      next[idx] = updated;
      saveThreads(next);
      return next;
    });
  }, [messages, status, threadId, hydrated]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [threadId, status]);

  const isLoading = status === "submitted" || status === "streaming";

  const handleSubmit = useCallback(
    (message: { text?: string }) => {
      const text = (message.text ?? "").trim();
      if (!text || isLoading) return;
      void sendMessage({ text });
    },
    [isLoading, sendMessage],
  );

  const createThread = () => {
    const id = newThreadId();
    const t: Thread = { id, title: "Nova conversa", updatedAt: Date.now(), messages: [] };
    const next = [t, ...threads];
    saveThreads(next);
    setThreads(next);
    navigate({ to: "/chat/$threadId", params: { threadId: id } });
  };

  const deleteThread = (id: string) => {
    const next = threads.filter((t) => t.id !== id);
    saveThreads(next);
    setThreads(next);
    if (id === threadId) {
      if (next.length > 0) {
        navigate({ to: "/chat/$threadId", params: { threadId: next[0].id } });
      } else {
        const nid = newThreadId();
        saveThreads([{ id: nid, title: "Nova conversa", updatedAt: Date.now(), messages: [] }]);
        navigate({ to: "/chat/$threadId", params: { threadId: nid } });
      }
    }
  };

  const sortedThreads = [...threads].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] w-full">
      {/* Thread list */}
      <aside className="w-64 border-r bg-sidebar/40 flex flex-col shrink-0">
        <div className="p-3 border-b">
          <Button onClick={createThread} className="w-full justify-start gap-2" size="sm">
            <Plus className="h-4 w-4" /> Nova conversa
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {sortedThreads.map((t) => (
              <div
                key={t.id}
                className={cn(
                  "group flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-sidebar-accent cursor-pointer",
                  t.id === threadId && "bg-sidebar-accent",
                )}
                onClick={() => navigate({ to: "/chat/$threadId", params: { threadId: t.id } })}
              >
                <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="flex-1 truncate">{t.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteThread(t.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive p-1"
                  aria-label="Excluir"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </aside>

      {/* Chat surface */}
      <div className="flex-1 flex flex-col min-w-0">
        <Conversation className="flex-1">
          <ConversationContent className="max-w-3xl mx-auto w-full px-4 py-6">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-16 gap-4">
                <div className="h-14 w-14 rounded-2xl bg-[#f4725c]/10 text-[#f4725c] flex items-center justify-center">
                  <Bot className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">Assistente de Vendas</h2>
                  <p className="text-sm text-muted-foreground mt-1 max-w-md">
                    {agentContext
                      ? "Base de dados carregada. Pergunte sobre receita, produtos, regiões, vendedores ou clientes."
                      : "Nenhuma base carregada ainda. Acesse o Dashboard e importe a planilha Excel para habilitar as análises."}
                  </p>
                </div>
                {agentContext && (
                  <div className="grid sm:grid-cols-2 gap-2 w-full max-w-xl mt-4">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => sendMessage({ text: s })}
                        className="text-left text-sm rounded-lg border bg-card hover:bg-accent px-3 py-2.5 flex gap-2 items-start"
                      >
                        <Sparkles className="h-4 w-4 text-[#f4725c] shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              messages.map((m) => {
                const text = m.parts
                  .filter((p) => p.type === "text")
                  .map((p) => p.text)
                  .join("");
                return (
                  <Message key={m.id} from={m.role}>
                    <MessageContent>
                      {m.role === "assistant" ? (
                        <AgentMessage text={text} />
                      ) : (
                        <span className="text-sm">{text}</span>
                      )}
                    </MessageContent>
                  </Message>
                );
              })
            )}
            {status === "submitted" && (
              <Message from="assistant">
                <MessageContent>
                  <Shimmer>Analisando dados…</Shimmer>
                </MessageContent>
              </Message>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        <div className="border-t bg-background px-4 py-3">
          <div className="max-w-3xl mx-auto">
            <PromptInput onSubmit={handleSubmit}>
              <PromptInputTextarea
                ref={textareaRef}
                placeholder="Pergunte sobre vendas, produtos, regiões, clientes…"
                disabled={isLoading}
              />
              <PromptInputFooter className="justify-end">
                <PromptInputSubmit status={status} />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </div>
      </div>
    </div>
  );
}
