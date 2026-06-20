import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { loadThreads, newThreadId, saveThreads } from "@/lib/chat-storage";

export const Route = createFileRoute("/chat")({
  component: ChatLayout,
});

function ChatLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const atRoot = pathname === "/chat" || pathname === "/chat/";

  useEffect(() => {
    if (!atRoot) return;
    if (typeof window === "undefined") return;
    const threads = loadThreads();
    if (threads.length > 0) {
      const latest = [...threads].sort((a, b) => b.updatedAt - a.updatedAt)[0];
      navigate({ to: "/chat/$threadId", params: { threadId: latest.id }, replace: true });
      return;
    }
    const id = newThreadId();
    saveThreads([{ id, title: "Nova conversa", updatedAt: Date.now(), messages: [] }]);
    navigate({ to: "/chat/$threadId", params: { threadId: id }, replace: true });
  }, [atRoot, navigate]);

  if (atRoot) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-3.5rem)] text-sm text-muted-foreground">
        Carregando assistente…
      </div>
    );
  }
  return <Outlet />;
}
