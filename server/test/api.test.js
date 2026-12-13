import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import axios from "axios";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import User from "../src/models/User.js";
import Document from "../src/models/Document.js";
import Conversation from "../src/models/Conversation.js";
import Message from "../src/models/Message.js";
import ActivityLog from "../src/models/ActivityLog.js";
import AnalyticsEvent from "../src/models/AnalyticsEvent.js";
import { uploadAndIndexDocument } from "../src/services/document.service.js";

const conversationId = "a".repeat(24);
const employeeId = "b".repeat(24);
const departmentId = "c".repeat(24);
const question = "What is annual leave?";
const department = { _id: departmentId, code: "HR" };
let user, server, base, events, activity;

before(async () => {
    process.env.JWT_SECRET = randomBytes(32).toString("hex");
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = "http://127.0.0.1:" + server.address().port;
});

after(() => new Promise(resolve => server.close(resolve)));

beforeEach(t => {
    user = { _id: employeeId, employeeId: "SAMPLE", role: "employee", isActive: true, department };
    t.mock.method(User, "findById", () => ({
        select() { return this; }, populate: async () => user
    }));
    events = t.mock.method(AnalyticsEvent, "create", async () => {});
    activity = t.mock.method(ActivityLog, "create", async () => {});
});

async function request(path, body, signed = true) {
    const headers = {};
    if (signed) headers.Authorization = "Bearer " + jwt.sign({ id: employeeId }, process.env.JWT_SECRET);
    if (body) headers["Content-Type"] = "application/json";
    const response = await fetch(base + path, {
        headers, method: body ? "POST" : "GET", body: JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
}

test("authentication is required for chat and downloads", async () => {
    assert.equal((await request("/api/chat", {}, false)).status, 401);
    assert.equal((await request("/api/documents/" + conversationId + "/download", undefined, false)).status, 401);
    assert.equal((await request("/uploads/example.pdf", undefined, false)).status, 404);
});

test("login validates inputs, returns a token and omits password hashes", async t => {
    assert.equal((await request("/api/auth/login", {}, false)).status, 400);
    const password = randomBytes(18).toString("hex");
    const hash = await bcrypt.hash(password, 4);
    const profile = { ...user, password: hash };
    t.mock.method(User, "findOne", () => ({
        populate: async () => ({ ...profile, toObject: () => ({ ...profile }) })
    }));
    const payload = { employeeId: user.employeeId, password, role: "employee", department: "hr" };
    const response = await request("/api/auth/login", payload, false);
    assert.equal(response.status, 200);
    assert.equal(jwt.verify(response.body.data.token, process.env.JWT_SECRET).id, user._id);
    assert.equal("password" in response.body.data.user, false);
    assert.equal((await request("/api/auth/login", { ...payload, department: "IT" }, false)).status, 401);
    assert.equal(events.mock.callCount(), 1);
});

test("an inactive account cannot use an existing session", async () => {
    user.isActive = false;
    assert.equal((await request("/api/auth/me")).status, 401);
});

test("employees cannot upload, admins must provide a file", async () => {
    assert.equal((await request("/api/documents", {})).status, 403);
    user.role = "admin";
    assert.equal((await request("/api/documents", {})).status, 400);
});

test("empty, oversized and malformed questions stop before retrieval", async t => {
    const lookup = t.mock.method(Conversation, "findOne", async () => null);
    for (const value of [" ", "a".repeat(4001), 123]) {
        assert.equal((await request("/api/chat", { conversationId, question: value })).status, 400);
    }
    assert.equal((await request("/api/chat", { question })).status, 400);
    assert.equal(lookup.mock.callCount(), 0);
});

test("history and chat require the same employee and department", async t => {
    const lookup = t.mock.method(Conversation, "findOne", async () => null);
    const ai = t.mock.method(axios, "post", async () => {});
    assert.equal((await request("/api/conversations/" + conversationId + "/messages")).status, 404);
    assert.equal((await request("/api/chat", { conversationId, question })).status, 404);
    assert.equal(lookup.mock.callCount(), 2);
    for (const call of lookup.mock.calls) {
        assert.deepEqual(call.arguments[0], { _id: conversationId, employee: employeeId, department: departmentId });
    }
    assert.equal(ai.mock.callCount(), 0);
});

test("successful chat uses the stored department and writes one pair and one analytics event", async t => {
    t.mock.method(Conversation, "findOne", async () => ({ title: "New Chat" }));
    const update = t.mock.method(Conversation, "updateOne", async () => {});
    const save = t.mock.method(Message, "insertMany", async () => {});
    const ai = t.mock.method(axios, "post", async () => ({
        data: { data: { answer: "Read the policy", sources: [{ document: "Policy", page: 1 }], response_time: 12 } }
    }));
    const result = await request("/api/chat", { conversationId, question, department: "IT" });
    assert.equal(result.status, 200);
    assert.equal(ai.mock.calls[0].arguments[1].department, "HR");
    assert.equal(result.body.data.conversation_title, "Annual Leave");
    assert.equal(update.mock.callCount(), 1);
    assert.equal(save.mock.callCount(), 1);
    assert.deepEqual(save.mock.calls[0].arguments[0].map(m => m.role), ["user", "assistant"]);
    assert.equal(events.mock.callCount(), 1);
    assert.equal(activity.mock.calls[0].arguments[0].target, conversationId);
});

test("timeouts and malformed answers leave no partial chat history", async t => {
    t.mock.method(Conversation, "findOne", async () => ({ title: "New Chat" }));
    const save = t.mock.method(Message, "insertMany", async () => {});
    const ai = t.mock.method(axios, "post", async () => ({ data: {} }));
    assert.equal((await request("/api/chat", { conversationId, question })).status, 502);
    ai.mock.mockImplementation(async () => { throw Object.assign(new Error("private detail"), { code: "ECONNABORTED" }); });
    const error = await request("/api/chat", { conversationId, question });
    assert.equal(error.status, 504);
    assert.deepEqual(error.body, { success: false, message: "AI service timed out" });
    assert.equal(save.mock.callCount(), 0);
    assert.equal(events.mock.callCount(), 0);
});

for (const chunks of [0, 3]) {
    test("indexing with " + chunks + " chunks records the correct status", async t => {
        const dir = await mkdtemp(join(tmpdir(), "hub-test-"));
        t.after(() => rm(dir, { recursive: true, force: true }));
        const filePath = join(dir, "sample.pdf");
        await writeFile(filePath, "synthetic file");
        const record = { _id: conversationId, originalName: "sample.pdf", filePath, save: async () => {} };
        t.mock.method(Document, "create", async () => record);
        t.mock.method(axios, "post", async (url, form) => {
            await new Promise((resolve, reject) => {
                form.on("error", reject).on("end", resolve);
                form.resume();
            });
            return { data: { status: "Indexed", chunks } };
        });
        const run = uploadAndIndexDocument({}, user);
        if (chunks) {
            assert.equal((await run).chunkCount, chunks);
            assert.equal(record.status, "Indexed");
        } else {
            await assert.rejects(run, { statusCode: 502 });
            assert.equal(record.status, "Failed");
        }
        assert.equal(activity.mock.callCount(), 1);
    });
}

test("a dashboard only counts and lists conversations in the active account", async t => {
    const list = () => ({
        populate() { return this; },
        sort() { return this; },
        limit: async () => []
    });
    t.mock.method(Document, "countDocuments", async () => 0);
    t.mock.method(Document, "find", list);
    t.mock.method(ActivityLog, "find", list);
    const count = t.mock.method(Conversation, "countDocuments", async () => 1);
    const find = t.mock.method(Conversation, "find", list);
    const result = await request("/api/employee/dashboard");
    assert.equal(result.status, 200);
    for (const query of [count, find]) {
        assert.deepEqual(query.mock.calls[0].arguments[0], { employee: employeeId, department: departmentId });
    }
});

test("creating an employee requires an explicit initial password", async t => {
    user.role = "admin";
    t.mock.method(User, "findOne", async () => null);
    const create = t.mock.method(User, "create", async () => {});
    const result = await request("/api/employees", { employeeId: "SAMPLE2" });
    assert.equal(result.status, 400);
    assert.equal(create.mock.callCount(), 0);
});

test("downloading a missing department document reports a scoped 404", async t => {
    const query = t.mock.method(Document, "findOne", () => ({
        populate() { return this; }, then(resolve) { resolve(null); }
    }));
    const result = await request("/api/documents/" + conversationId + "/download");
    assert.equal(result.status, 404);
    assert.deepEqual(query.mock.calls[0].arguments[0], { _id: conversationId, department: departmentId });
    assert.equal(events.mock.callCount(), 0);
});
