import { useEffect, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Send, Square, Zap, X } from 'lucide-react'
import { Streamdown } from 'streamdown'

import { useAIChat } from '@/lib/ai-hook'
import type { ChatMessages } from '@/lib/ai-hook'

// --- Deep Analyze Panel ---

interface DeepAnalysisPanelProps {
  content: string
  conversationHistory: Array<{ role: string; content: string }>
  onClose: () => void
}

function DeepAnalysisPanel({ content, conversationHistory, onClose }: DeepAnalysisPanelProps) {
  const [analysis, setAnalysis] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    abortRef.current = controller

    const run = async () => {
      try {
        const res = await fetch('/api/deep-analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content, conversationHistory }),
          signal: controller.signal,
        })

        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: 'Unknown error' }))
          throw new Error(err.message || 'Analysis failed')
        }

        const reader = res.body!.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { value, done } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue
            const data = line.slice(6).trim()
            if (data === '[DONE]') break
            try {
              const parsed = JSON.parse(data)
              if (parsed.text) {
                setAnalysis((prev) => prev + parsed.text)
              }
            } catch {
              // skip malformed lines
            }
          }
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Analysis failed')
        }
      } finally {
        setIsLoading(false)
      }
    }

    run()

    return () => {
      controller.abort()
    }
  }, [content, conversationHistory])

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl border bg-white shadow-2xl dark:bg-zinc-900 dark:border-zinc-700">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b dark:border-zinc-700">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-violet-500" />
            <span className="font-semibold text-sm">Deep Analysis</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {isLoading && !analysis && (
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <span className="inline-block w-2 h-2 rounded-full bg-violet-500 animate-pulse" />
              Analyzing with Claude…
            </div>
          )}

          {error && (
            <div className="text-sm text-red-500 bg-red-50 dark:bg-red-950/30 rounded-lg px-4 py-3">
              {error}
            </div>
          )}

          {analysis && (
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <Streamdown>{analysis}</Streamdown>
            </div>
          )}
        </div>

        {isLoading && (
          <div className="px-5 pb-4">
            <div className="h-1 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div className="h-full bg-violet-500 rounded-full animate-[progress_2s_ease-in-out_infinite]" style={{ width: '60%' }} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// --- Message List ---

function Messages({
  messages,
  onDeepAnalyze,
}: {
  messages: ChatMessages
  onDeepAnalyze: (content: string, idx: number) => void
}) {
  const messagesContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop =
        messagesContainerRef.current.scrollHeight
    }
  }, [messages])

  if (!messages.length) {
    return null
  }

  return (
    <div
      ref={messagesContainerRef}
      className="flex-1 overflow-y-auto pb-4 min-h-0"
    >
      <div className="max-w-3xl mx-auto w-full px-4">
        {messages.map((message, idx) => {
          const textContent = message.parts
            .filter((p) => p.type === 'text' && p.content)
            .map((p) => (p as any).content)
            .join('\n')

          return (
            <div key={message.id} className="p-4 border-b">
              <div className="flex items-start gap-4 max-w-3xl mx-auto w-full">
                <div className="w-8 h-8 rounded-lg border flex items-center justify-center text-sm font-medium flex-shrink-0">
                  {message.role === 'assistant' ? 'AI' : 'Y'}
                </div>
                <div className="flex-1 min-w-0">
                  {message.parts.map((part, partIdx) => {
                    if (part.type === 'text' && part.content) {
                      return (
                        <div
                          className="flex-1 min-w-0 prose max-w-none prose-sm"
                          key={partIdx}
                        >
                          <Streamdown>{part.content}</Streamdown>
                        </div>
                      )
                    }
                    return null
                  })}

                  {message.role === 'assistant' && textContent && (
                    <div className="mt-3">
                      <button
                        onClick={() => onDeepAnalyze(textContent, idx)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300 dark:hover:bg-violet-900/50 transition-colors"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        Deep Analyze
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// --- Home Page ---

function Home() {
  const [input, setInput] = useState('')
  const { messages, sendMessage, isLoading, stop } = useAIChat()

  const [analyzeTarget, setAnalyzeTarget] = useState<{
    content: string
    idx: number
  } | null>(null)

  // Build conversation history snapshot for context
  const buildHistory = (upToIdx: number) => {
    return messages.slice(0, upToIdx).map((m) => ({
      role: m.role,
      content: m.parts
        .filter((p) => p.type === 'text' && p.content)
        .map((p) => (p as any).content)
        .join('\n'),
    }))
  }

  return (
    <div className="relative flex h-[calc(100vh-80px)]">
      <div className="flex-1 flex flex-col min-h-0">
        {messages.length === 0 && (
          <div className="flex-1 flex items-center justify-center px-4">
            <div className="text-center max-w-3xl mx-auto w-full">
              <h1 className="text-4xl font-bold mb-4">Weather Chat</h1>
              <p className="mb-6">
                Ask me about the weather! Try "What's the weather in Paris?"
              </p>
              <p className="text-sm text-zinc-500">
                Click <span className="inline-flex items-center gap-1 text-violet-600 font-medium"><Zap className="w-3 h-3" />Deep Analyze</span> on any response for a detailed breakdown.
              </p>
            </div>
          </div>
        )}

        <Messages
          messages={messages}
          onDeepAnalyze={(content, idx) =>
            setAnalyzeTarget({ content, idx })
          }
        />

        <div className="sticky bottom-0 left-0 right-0 border-t z-10">
          <div className="max-w-3xl mx-auto w-full px-4 py-3">
            {isLoading && (
              <div className="flex items-center justify-center mb-3">
                <button
                  onClick={stop}
                  className="px-4 py-2 border rounded-lg text-sm font-medium flex items-center gap-2"
                >
                  <Square className="w-4 h-4 fill-current" />
                  Stop
                </button>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (input.trim()) {
                  sendMessage(input)
                  setInput('')
                }
              }}
            >
              <div className="relative max-w-xl mx-auto flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about the weather..."
                  className="w-full rounded-lg border px-4 py-3 text-sm focus:outline-none"
                  disabled={isLoading}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="p-3 border rounded-lg disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {analyzeTarget && (
        <DeepAnalysisPanel
          content={analyzeTarget.content}
          conversationHistory={buildHistory(analyzeTarget.idx)}
          onClose={() => setAnalyzeTarget(null)}
        />
      )}
    </div>
  )
}

export const Route = createFileRoute('/')({
  component: Home,
})
