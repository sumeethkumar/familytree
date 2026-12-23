import { createFileRoute } from '@tanstack/react-router'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const Route = createFileRoute('/api/photo/$key')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[\w-]+\.(jpeg|png|webp)$/.test(params.key)) return new Response('Not found', { status: 404 })
        try {
          const bytes = await readFile(join(process.cwd(), 'uploads', 'photos', params.key))
          const contentType = params.key.endsWith('.png') ? 'image/png' : params.key.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
          return new Response(bytes, {
            headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
          })
        } catch {
          return new Response('Not found', { status: 404 })
        }
      },
    },
  },
})
