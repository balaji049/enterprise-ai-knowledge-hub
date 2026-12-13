import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import * as history from "../../../services/conversation.service";
import * as chat from "../../../services/chat.service";
import ConversationSidebar from "../ConversationSidebar/ConversationSidebar";
import ChatHeader from "../ChatHeader/ChatHeader";
import ChatMessages from "../ChatMessages/ChatMessages";
import ChatInput from "../ChatInput/ChatInput";
import EmptyState from "../EmptyState/EmptyState";
import styles from "./AskAIHome.module.css";

export default function AskAIHome() {
    const { user, loading } = useAuth();
    if (loading) return <div role="status">Loading account…</div>;
    // Remount on account changes so the previous user's chat never flashes.
    return <Workspace key={user?._id + "/" + user?.department?.code}
                      department={user?.department} />;
}

function Workspace({ department }) {
    const [conversations, setConversations] = useState([]);
    const [selected, setSelected] = useState(null);
    const [messages, setMessages] = useState([]);
    const [busy, setBusy] = useState("history");
    const [error, setError] = useState("");
    const [draftKey, setDraftKey] = useState(0);
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let active = true;
        async function load() {
            setBusy("history");
            setError("");
            try {
                const items = await history.getConversations();
                if (!active) return;
                setConversations(items);
                const requested = new URLSearchParams(window.location.search).get("conversation");
                const id = items.find(item => item._id === requested)?._id || items[0]?._id;
                if (id) {
                    const records = await history.getMessages(id);
                    if (!active) return;
                    setSelected(id);
                    setMessages(records);
                    setDraftKey(n => n + 1);
                }
            } catch {
                if (active) setError("Could not load chat history.");
            } finally {
                if (active) setBusy("");
            }
        }
        load();
        return () => { active = false; };
    }, [reload]);

    async function select(item) {
        if (busy) return;
        setBusy("history");
        setError("");
        try {
            const records = await history.getMessages(item._id);
            setSelected(item._id);
            setMessages(records);
            setDraftKey(n => n + 1);
        } catch {
            setError("Could not open this conversation. Select it to retry.");
        } finally {
            setBusy("");
        }
    }

    async function create() {
        const item = await history.createConversation();
        setConversations(items => [item, ...items]);
        setMessages([]);
        setSelected(item._id);
        return item._id;
    }

    async function startNew() {
        if (busy) return;
        setBusy("create");
        setError("");
        try {
            await create();
            setDraftKey(n => n + 1);
        } catch {
            setError("Could not create a conversation. Try again.");
        } finally {
            setBusy("");
        }
    }

    async function send(question) {
        if (busy || !question) return false;
        setBusy("send");
        setError("");
        try {
            const conversationId = selected || await create();
            const result = await chat.askAI({ conversationId, question });
            if (!result?.answer) throw new Error("Empty answer");
            setMessages(items => [
                ...items,
                { role: "user", content: question },
                { role: "assistant", content: result.answer,
                  sources: result.sources, responseTime: result.response_time }
            ]);
            setConversations(items => {
                const item = items.find(c => c._id === conversationId);
                if (!item) return items;
                return [
                    { ...item, title: result.conversation_title || item.title },
                    ...items.filter(c => c._id !== conversationId)
                ];
            });
            return true;
        } catch {
            setError("Could not get an answer. Your question is still in the input. Try again.");
            return false;
        } finally {
            setBusy("");
        }
    }

    return (
        <div className={styles.layout}>
            <ConversationSidebar conversations={conversations} selectedConversation={selected}
                disabled={Boolean(busy)} onSelect={select} onNewConversation={startNew} />
            <div className={styles.container}>
                <ChatHeader department={department} />
                {error && <div role="alert" className={styles.error}>
                    {error} {!selected && <button onClick={() => setReload(n => n + 1)}>Reload history</button>}
                </div>}
                {busy === "history" || busy === "create" ? (
                    <div role="status" className={styles.loading}>Loading conversation…</div>
                ) : messages.length || busy === "send" ? (
                    <ChatMessages messages={messages} loading={busy === "send"} />
                ) : <EmptyState department={department} />}
                <ChatInput key={draftKey} disabled={Boolean(busy)}
                    onSend={send} loading={busy === "send"} />
            </div>
        </div>
    );
}
