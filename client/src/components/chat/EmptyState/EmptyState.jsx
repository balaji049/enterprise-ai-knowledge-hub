import {

    Bot,

    MessageSquare,

    FileSearch,

    Sparkles

} from "lucide-react";

import styles from "./EmptyState.module.css";

export default function EmptyState({ department }) {

    return (

        <div className={styles.container}>

            <div className={styles.logo}>

                <Bot size={46} />

            </div>

            <h2>

                Welcome to Enterprise AI

            </h2>

            <p>

                Ask questions about your department documents.

                Check the retrieved pages alongside the answer.

            </p>

            <div className={styles.cards}>

                <div className={styles.card}>

                    <MessageSquare size={22} />

                    <span>

                        Ask about {department?.code || department?.name || "department"} policies

                    </span>

                </div>

                <div className={styles.card}>

                    <FileSearch size={22} />

                    <span>

                        Search documents

                    </span>

                </div>

                <div className={styles.card}>

                    <Sparkles size={22} />

                    <span>

                        AI-powered answers

                    </span>

                </div>

            </div>

        </div>

    );

}
