# Weather Chat with Deep Analyze

A streaming AI chat app powered by TanStack Start and the Netlify AI Gateway. Chat with an AI weather assistant, then click **Deep Analyze** on any response to get a structured, multi-dimensional analysis powered by Claude.

## Key Technologies

- **TanStack Start** — Full-stack React framework with file-based routing
- **@tanstack/ai** — Multi-provider AI chat with streaming
- **Netlify AI Gateway** — Zero-config AI inference (Anthropic, OpenAI, Gemini)
- **@anthropic-ai/sdk** — Anthropic Claude SDK for deep analysis (claude-sonnet-4-6)
- **Tailwind CSS v4** — Utility-first styling
- **Streamdown** — Markdown streaming renderer

## Features

- Chat with a weather assistant (mock data, easily swappable to a real API)
- Multi-provider support (Anthropic, OpenAI, Gemini, Ollama) with auto-detection
- **Deep Analyze button** on every AI response: streams a structured Claude analysis covering key insights, patterns, strengths/gaps, implications, and recommendations
- Streamed responses with stop controls

## Running Locally

```bash
npm install
netlify dev
```

The app runs on `http://localhost:8888`. Netlify Dev emulates AI Gateway locally using environment variables you set in your Netlify project.

Set one of the following environment variables in your Netlify project or `.env` file:
- `ANTHROPIC_API_KEY` — uses Claude (recommended)
- `OPENAI_API_KEY` — uses GPT-4o
- `GEMINI_API_KEY` — uses Gemini Flash
