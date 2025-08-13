# Journey App Backend

## Environment Variables

Create a `.env` file with the following variables:

```
ACCESS_TOKEN_SECRET=your-jwt-secret-here
MONGODB_CONNECTION_STRING=your-mongodb-connection-string
PORT=8000
```

## Local Development

```bash
npm install
npm run dev
```

## Production

```bash
npm install
npm start
```

## Vercel Deployment

1. Push this folder to a GitHub repository
2. Connect your GitHub account to Vercel
3. Import the repository
4. Set the following environment variables in Vercel dashboard:
   - `ACCESS_TOKEN_SECRET`
   - `MONGODB_CONNECTION_STRING`
5. Deploy!
