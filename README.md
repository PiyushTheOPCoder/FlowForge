# 🎯 FlowForge

### Build backends by talking. Ship APIs in minutes.

**You describe the backend. FlowForge builds it, wires it, runs it, and deploys it — from one chat box.**

Powered by [Archestra](https://archestra.ai/) generative UI · Groq LLM · Motia · MongoDB

[Live demo](https://flowforge-i871.vercel.app/) · [3-min video](https://youtu.be/VcgeOuzxbdg)

---

## 😰 The problem

Building a backend is death by a thousand small decisions.

Routes, validation, a database schema, auth, email, error handling, wiring it all together, then deploying it somewhere. Every idea that needs an API stalls on the same boring plumbing — the part that has nothing to do with *your* idea.

Non-coders can't cross it at all. Developers cross it slowly, for the hundredth time, on every new project.

**The gap isn't the logic. It's the plumbing between the logic.**

## 💡 The solution — FlowForge

An AI that sits on the other side of a chat box and *builds the backend as you describe it*.

You type `create a signup API with email validation`. A visual workflow appears — input → validate → save to DB → respond — already connected. You say `add JWT auth`; the same workflow grows a node. You say `deploy`; you get a live endpoint.

No dashboard to learn. No boilerplate to write. The UI reveals itself based on what you asked for — that's the [Archestra](https://archestra.ai/) generative-UI part.

## 🤔 "Can't I just ask ChatGPT to write my backend?"

Sure — and it'll hand you a wall of code you still have to paste, name, install, wire, debug, host, and pray over. That's not a backend. That's homework.

FlowForge isn't a code generator, it's the **whole runtime**: a visual canvas that shows the real data flow, an engine that actually *executes* the workflow against a live MongoDB, streaming logs so you watch each step run, and one-click publish to a real URL. ChatGPT gives you a draft. FlowForge gives you a running API — and lets you change it by talking, not by re-prompting from scratch.

---

## 🔄 How it works

```mermaid
flowchart LR
    A["💬 You describe it<br/>'signup API with<br/>email validation'"] --> B["🧠 Groq LLM<br/>parses intent"]
    B --> C["🎨 Archestra<br/>generative UI<br/>reveals the canvas"]
    C --> D["🕸️ Visual workflow<br/>auto-built & wired"]
    D --> E["⚙️ Motia engine<br/>runs it on MongoDB"]
    E --> F["📡 Live logs<br/>stream each step"]
    F --> G["🚀 One-click<br/>deploy → live API"]
    G -. "'add JWT auth'" .-> B
```

**The loop is the point:** every new sentence edits the *same* workflow. Build → run → tweak → deploy, all in one conversation.

---

## 🚀 What you get

| | |
|---|---|
| 💬 **Chat-first builder** | Describe a backend in plain English — the workflow appears, connected. |
| 🎨 **Generative UI** | Archestra reveals only the components your intent needs. Zero dashboard overwhelm. |
| 🕸️ **Visual workflow canvas** | 20+ node types (DB, auth, email, logic) on a React Flow canvas you can still edit by hand. |
| ⚙️ **Real execution** | The Motia engine runs the workflow against a live MongoDB — not a mockup. |
| 📡 **Live logs** | WebSocket streaming shows every step, timing, and error as it runs. |
| 🔌 **MCP servers** | Turn any workflow into a Model Context Protocol server that agents can call as tools. |
| 🚀 **Instant deploy** | One click → a production endpoint on Vercel / Render / Railway. |

---

## 🧩 Try these prompts

Run it locally, open the chat, and type:

- `create signup api with email validation` → input → validation → dbInsert
- `create login api` → input → validation → dbFind
- `update user profile` → input → validation → dbFind → dbUpdate
- `send welcome email after registration` → …→ dbInsert → emailSend
- `add JWT authentication` → grows the **same** workflow, no restart

---

## 🛠️ How it's built

A multi-service monorepo built **on top of the [Archestra Platform](https://archestra.ai/)** (vendored in `archestra/`):

| Service | Stack | Role |
|---|---|---|
| `frontend/` | Next.js · React Flow · Archestra Generative UI SDK | Chat + visual canvas |
| `backend/` | [Motia](https://motia.dev) (event/step workflow runtime) | Executes generated workflows |
| `backend-core/` | Node · Express · Socket.io | API, MCP servers, orchestration, auth |
| data | MongoDB · Redis | Question/collection store · sessions & cache |
| AI | **Groq** `llama-3.1-8b-instant` (OpenAI / HuggingFace fallback) | Natural language → workflow |

```mermaid
flowchart TB
    UI["frontend · Next.js<br/>chat + React Flow canvas"] -->|REST + WebSocket| CORE["backend-core · Express<br/>orchestration · MCP · auth"]
    CORE -->|generate workflow| GROQ["Groq LLM"]
    CORE -->|run steps| MOTIA["backend · Motia engine"]
    MOTIA --> DB[("MongoDB")]
    CORE --> REDIS[("Redis")]
    CORE -->|generative UI| ARCH["Archestra Platform"]
```

### ▶️ Run it locally

```bash
# 1. Backend  (terminal 1)
cd backend-core
bun install
cp .env.example .env      # add your own Groq + MongoDB keys
bun run dev

# 2. Frontend (terminal 2)
cd frontend
bun install
bun run dev               # → http://localhost:5000
```

> `.env` files are gitignored — **never commit real secrets.** Set them in your host's dashboard for production (Vercel for `frontend`, Render/Railway for `backend`).

---

## 🧠 Why Archestra

FlowForge doesn't bolt AI onto a fixed UI — it uses **Archestra's Generative UI SDK** so the *interface itself is generated from intent*. First load is just a chat box. Ask for a workflow, the canvas mounts. Ask to deploy, the deploy panel mounts. The AI decides what you see, so the tool never shows you a control you don't need yet.

Registered generative components: `WorkflowGraph` · `BackendExplainer` · `ExecutionLogs` · `DeployPanel` · `APIPlayground` · `NodeInspector`.

---

<div align="center">

**Describe your backend tonight. Watch it build itself.**

Built for the **OpenAI × NamasteDev Codex Hackathon** 🏆

</div>
