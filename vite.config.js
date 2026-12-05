import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import extractHandler from './api/extract.js'

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function createVercelLikeResponse(nodeRes) {
  return {
    setHeader(name, value) {
      nodeRes.setHeader(name, value)
      return this
    },
    status(code) {
      nodeRes.statusCode = code
      return this
    },
    json(payload) {
      if (!nodeRes.headersSent) {
        nodeRes.setHeader('Content-Type', 'application/json; charset=utf-8')
      }
      nodeRes.end(JSON.stringify(payload))
      return this
    },
    end(chunk) {
      nodeRes.end(chunk)
      return this
    },
  }
}

function localApiExtractPlugin(env) {
  return {
    name: 'local-api-extract',
    configureServer(server) {
      if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
        process.env.GEMINI_API_KEY = env.GEMINI_API_KEY
      }

      server.middlewares.use('/api/extract', async (req, res, next) => {
        const pathname = (req.url || '/').split('?')[0]
        if (pathname !== '/' && pathname !== '') {
          return next()
        }

        try {
          if (req.method === 'POST' && req.body === undefined) {
            req.body = await readRawBody(req)
          }
          await extractHandler(req, createVercelLikeResponse(res))
        } catch (err) {
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(
              JSON.stringify({
                error: err?.message || 'Local /api/extract middleware error.',
              }),
            )
          }
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss(), localApiExtractPlugin(env)],
  }
})
