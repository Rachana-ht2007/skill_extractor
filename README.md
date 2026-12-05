# React + Vite

## Local development

The Vite development server includes a local `/api/extract` handler, so use it
instead of `vite preview` for extraction testing. The handler reads
`GEMINI_API_KEY` from `.env.local` or `.env`; both files are ignored by Git.
Keep this server-only key out of `VITE_` variables.

1. Add `GEMINI_API_KEY=your-key` to the root `.env.local` file.
2. In the VS Code terminal, start the app:

   ```powershell
   npm install
   npm run dev
   ```

3. In a second terminal, submit a single sample job description:

   ```powershell
   $body = @{
     mode = "single"
     promptText = "Senior Software Engineer. Required: React, TypeScript, Node.js, and PostgreSQL. Must have 5 years of experience. Strong communication and collaboration skills preferred."
     files = @()
   } | ConvertTo-Json -Depth 5

   Invoke-RestMethod -Uri "http://localhost:5173/api/extract" `
     -Method Post `
     -ContentType "application/json" `
     -Body $body
   ```

The API response is the extracted result object. The browser app sends the same
request to `/api/extract` and renders that response.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
