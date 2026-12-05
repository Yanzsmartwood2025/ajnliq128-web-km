import { NextResponse } from 'next/server'

import { adminAuth } from '@/lib/firebase-admin'

const maxBodyBytes = 2 * 1024 * 1024
const pngData = /^data:image\/png;base64,(iVBORw0KGgo[A-Za-z0-9+/]*={0,2})$/
const reply = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, {
  status, headers: { 'Cache-Control': 'no-store' },
})

async function readBody(req: Request) {
  if (Number(req.headers.get('content-length')) > maxBodyBytes) return null
  const reader = req.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let size = 0
  let body = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return body + decoder.decode()
      size += value.byteLength
      if (size > maxBodyBytes) {
        await reader.cancel()
        return null
      }
      body += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

export async function POST(req: Request) {
  const token = req.headers.get('Authorization')
  if (!token?.startsWith('Bearer ')) return reply({ error: 'Unauthorized' }, 401)
  try {
    await adminAuth.verifyIdToken(token.slice('Bearer '.length))
  } catch {
    return reply({ error: 'Unauthorized' }, 401)
  }

  try {
    const body = await readBody(req)
    if (body === null) return reply({ error: 'Drawing too large' }, 413)
    let image: unknown
    try {
      image = JSON.parse(body)?.image
    } catch {
      return reply({ error: 'Invalid drawing' }, 400)
    }
    const base64Image = typeof image === 'string' ? pngData.exec(image)?.[1] : null
    if (!base64Image || base64Image.length % 4 !== 0) return reply({ error: 'Invalid PNG drawing' }, 400)

    // Fallback rotation logic
    const groqKey = process.env.GROQ_API_KEY
    const mistralKey = process.env.MISTRAL_API_KEY

    // Try Groq first
    if (groqKey) {
      try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'llama-3.2-11b-vision-preview',
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: 'Describe brevemente qué se dibujó en esta imagen (trazos blancos sobre fondo oscuro). Responde como si fueras arIA, una IA amistosa.' },
                  { type: 'image_url', image_url: { url: `data:image/png;base64,${base64Image}` } }
                ]
              }
            ]
          })
        })

        if (response.ok) {
          const data = await response.json()
          return reply({ reply: data.choices[0].message.content })
        }
        console.error('Groq Vision API failed:', await response.text())
      } catch (err) {
        console.error('Groq Vision request error:', err)
      }
    }

    // Fallback to Mistral
    if (mistralKey) {
      try {
        const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${mistralKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'pixtral-12b-2409',
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: 'Describe brevemente qué se dibujó en esta imagen (trazos blancos sobre fondo oscuro). Responde como si fueras arIA, una IA amistosa.' },
                  { type: 'image_url', image_url: `data:image/png;base64,${base64Image}` }
                ]
              }
            ]
          })
        })

        if (response.ok) {
          const data = await response.json()
          return reply({ reply: data.choices[0].message.content })
        }
        console.error('Mistral Vision API failed:', await response.text())
      } catch (err) {
        console.error('Mistral Vision request error:', err)
      }
    }

    // If both fail or no keys provided, return mock
    return reply({ reply: 'Veo que dibujaste algo interesante... ¡Me gusta! (Mock response)' })

  } catch (error) {
    console.error('Vision API Route Error:', error)
    return reply({ reply: 'Parece que hubo un error al procesar tu dibujo. (Mock fallback)' })
  }
}
