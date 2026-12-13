import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "./context/AuthContext";
import Chat from "./pages/Employee/Chat/Chat";
import * as history from "./services/conversation.service";
import * as chat from "./services/chat.service";

jest.mock("./services/conversation.service", () => ({
    getConversations: jest.fn(),
    getMessages: jest.fn(),
    createConversation: jest.fn()
}));
jest.mock("./services/chat.service", () => ({ askAI: jest.fn() }));

beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    history.getConversations.mockResolvedValue([]);
    history.createConversation.mockResolvedValue({ _id: "new-1", title: "New Chat" });
});

function openChat(department = { name: "Human Resources", code: "HR" }) {
    localStorage.setItem("user", JSON.stringify({ _id: "demo", department }));
    localStorage.setItem("token", "demo-session");
    render(<AuthProvider><Chat /></AuthProvider>);
}

test.each([
    ["Human Resources", "HR"],
    ["Information Technology", "IT"],
    ["Finance", "FIN"]
])("uses the signed-in %s department in both places", async (name, code) => {
    openChat({ name, code });
    expect(await screen.findByText(name)).toBeVisible();
    expect(await screen.findByText("Ask about " + code + " policies")).toBeVisible();
    if (code !== "IT") expect(screen.queryByText("Information Technology")).not.toBeInTheDocument();
});

test("shows a neutral fallback when no department is available", async () => {
    openChat(null);
    expect(await screen.findByText("Your department")).toBeVisible();
    expect(await screen.findByText("Ask about department policies")).toBeVisible();
});

test("opens the latest conversation and displays the retrieved page", async () => {
    history.getConversations.mockResolvedValue([{ _id: "c1", title: "Leave" }]);
    history.getMessages.mockResolvedValue([{
        role: "assistant", content: "See the handbook", responseTime: 23,
        sources: [{ document: "Handbook.pdf", page: 9, score: 0.812 }]
    }]);
    openChat();
    expect(await screen.findByText("Handbook.pdf")).toBeVisible();
    expect(screen.getByText("Page 9")).toBeVisible();
    expect(screen.getByText("Similarity 0.81")).toBeVisible();
    expect(history.getMessages).toHaveBeenCalledWith("c1");
});

test("submits a first question once, without a client-selected department", async () => {
    chat.askAI.mockResolvedValue({ answer: "No passages found", sources: [], response_time: 12 });
    openChat();
    await screen.findByText("Welcome to Enterprise AI");
    const input = screen.getByRole("textbox");
    const button = screen.getByRole("button", { name: "Send question" });
    fireEvent.change(input, { target: { value: "   " } });
    expect(button).toBeDisabled();
    fireEvent.change(input, { target: { value: "  How much leave?  " } });
    fireEvent.click(button);
    expect(await screen.findByText("No passages found")).toBeVisible();
    expect(chat.askAI).toHaveBeenCalledWith({ conversationId: "new-1", question: "How much leave?" });
    expect(screen.queryByText("Sources")).not.toBeInTheDocument();
    expect(history.createConversation).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue("");
});

test("keeps the draft on failure and retries in the same conversation", async () => {
    chat.askAI.mockRejectedValueOnce(new Error("upstream")).mockResolvedValueOnce({
        answer: "Try this", response_time: 20
    });
    openChat();
    await screen.findByText("Welcome to Enterprise AI");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Hello" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
    expect(screen.getByRole("textbox")).toHaveValue("Hello");
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(await screen.findByText("Try this")).toBeVisible();
    expect(history.createConversation).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});

test("history failure provides a retry", async () => {
    history.getConversations.mockRejectedValueOnce(new Error("offline"));
    openChat();
    fireEvent.click(await screen.findByRole("button", { name: "Reload history" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(await screen.findByText("Welcome to Enterprise AI")).toBeVisible();
    expect(history.getConversations).toHaveBeenCalledTimes(2);
});

test("a dashboard link opens the requested conversation from the signed-in list", async () => {
    window.history.replaceState(null, "", "/employee/chat?conversation=older");
    history.getConversations.mockResolvedValue([
        { _id: "first", title: "Newest" }, { _id: "older", title: "Previous topic" }
    ]);
    history.getMessages.mockResolvedValue([{ role: "user", content: "The earlier question" }]);
    try {
        openChat();
        expect(await screen.findByText("The earlier question")).toBeVisible();
        expect(history.getMessages).toHaveBeenCalledWith("older");
    } finally {
        window.history.replaceState(null, "", "/");
    }
});
