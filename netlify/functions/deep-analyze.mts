import type { Context } from '@netlify/functions'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic()

const DEEP_ANALYSIS_SYSTEM_PROMPT = `You are an expert analyst. Your task is to perform a thorough, multi-dimensional deep analysis of the content provided.

Structure your analysis with these sections:
1. **Core Summary** — What the content is about in 2-3 sentences
2. **Key Insights** — The most important findings or points
3. **Patterns & Themes** — Recurring ideas, themes, or patterns
4. **Strengths & Gaps** — What is well-covered and what is missing or could be deeper
5. **Implications** — What this means in a broader context
6. **Recommendations** — Actionable next steps or follow-up questions

Be thorough, analytical, and provide genuine depth rather than surface-level summaries.`

export default async (req: Request, context: Context) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  try {
    const body = await req.json()
    const { content, conversationHistory } = body

    if (!content) {
      return new Response(JSON.stringify({ error: 'Content is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // Build the analysis prompt with optional conversation context
    let analysisPrompt = `Please perform a deep analysis of the following content:\n\n${content}`

    if (conversationHistory && conversationHistory.length > 0) {
      const historyText = conversationHistory
        .map((m: { role: string; content: string }) => `${m.role.toUpperCase()}: ${m.content}`)
        .join('\n\n')
      analysisPrompt = `Here is the conversation context:\n\n${historyText}\n\n---\n\nNow please perform a deep analysis of the following assistant response:\n\n${content}`
    }

    // Stream response using Claude with full agent capabilities
    const stream = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: DEEP_ANALYSIS_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: analysisPrompt }],
      stream: true,
    })

    const encoder = new TextEncoder()

    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (
              event.type === 'content_block_delta' &&
              event.delta.type === 'text_delta'
            ) {
              const chunk = `data: ${JSON.stringify({ text: event.delta.text })}\n\n`
              controller.enqueue(encoder.encode(chunk))
            } else if (event.type === 'message_stop') {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'))
            }
          }
        } catch (err) {
          controller.error(err)
        } finally {
          controller.close()
        }
      },
    })

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    })
  } catch (error: any) {
    console.error('Deep analyze error:', error)
    return new Response(
      JSON.stringify({ error: 'Analysis failed', message: error.message }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      },
    )
  }
}

export const config = {
  path: '/api/deep-analyze',
}
