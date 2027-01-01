# Infliq_web

The INFLIQ website, built with Expo Router and React Native Web.

## Run locally

```
npm ci
npm run web
```

Then open http://localhost:8090.

## Deploy on Vercel

Import this repository at https://vercel.com/new and press Deploy. `vercel.json` holds the build settings.

## API

The site uses `https://16.112.220.169.sslip.io`. The server accepts browser requests only from `localhost`,
`infliq.in` and `infliq-live.vercel.app`; on any other address `/api` is passed through Vercel.
Set `EXPO_PUBLIC_API_URL` (see `.env.example`) to use a different server.
