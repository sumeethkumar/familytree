import { createFileRoute } from '@tanstack/react-router'
import { get } from '@vercel/blob'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export const Route = createFileRoute('/api/photo/$key')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        if (!/^[\w-]+\.(jpeg|png|webp)$/.test(params.key)) return new Response('Not found', { status: 404 })
        try {
          const result = await get(`photos/${params.key}`, {
            access: 'private',
            ifNoneMatch: request.headers.get('if-none-match') ?? undefined,
          })
          if (!result) return new Response('Not found', { status: 404 })

          // Keys are random UUIDs and never overwritten, so the content is immutable.
          const cacheControl = 'public, max-age=31536000, immutable'
          if (result.statusCode === 304) {
            return new Response(null, { status: 304, headers: { ETag: result.blob.etag, 'Cache-Control': cacheControl } })
          }
          if (!ALLOWED_TYPES.includes(result.blob.contentType)) return new Response('Not found', { status: 404 })

          return new Response(result.stream, {
            headers: {
              'Content-Type': result.blob.contentType,
              'X-Content-Type-Options': 'nosniff',
              ETag: result.blob.etag,
              'Cache-Control': cacheControl,
            },
          })
        } catch (error) {
          console.error('Error serving photo:', error)
          return new Response('Not found', { status: 404 })
        }
      },
    },
  },
})
