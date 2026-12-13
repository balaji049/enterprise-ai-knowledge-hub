import { useState } from "react";
import { SendHorizontal } from "lucide-react";
import styles from "./ChatInput.module.css";

export default function ChatInput({ disabled, onSend, loading }) {
    const [question, setQuestion] = useState("");

    async function submit(event) {
        event.preventDefault();
        const text = question.trim();
        if (!disabled && text && await onSend(text)) setQuestion("");
    }

    return (
        <form className={styles.container} onSubmit={submit}>
            <textarea aria-label="Question" rows={1} maxLength={4000}
                placeholder="Ask about your department documents…"
                value={question} disabled={disabled}
                onChange={event => setQuestion(event.target.value)}
                onKeyDown={event => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                        submit(event);
                    }
                }} />
            <button type="submit" aria-label={loading ? "Sending question" : "Send question"}
                disabled={disabled || !question.trim()}>
                {loading ? "…" : <SendHorizontal size={18} />}
            </button>
        </form>
    );
}
