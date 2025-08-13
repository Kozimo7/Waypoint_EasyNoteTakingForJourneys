# Journey App Frontend

## Environment Variables

Create a `.env.local` file for local development:

```
VITE_API_URL=http://localhost:8000
```

For production, update `.env.production`:

```
VITE_API_URL=https://your-backend-url.vercel.app
```

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm install
npm run build
```

## Vercel Deployment

1. Push this folder to a GitHub repository
2. Connect your GitHub account to Vercel
3. Import the repository
4. Set the environment variable in Vercel dashboard:
   - `VITE_API_URL=https://your-backend-url.vercel.app`
5. Deploy!
