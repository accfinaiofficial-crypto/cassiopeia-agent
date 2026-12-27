# Put Cassiopeia Agent online

You need: a Google account, a GitHub account and a Vercel account. Use a computer.

## 1. Get your Gemini key
1. Open https://aistudio.google.com/apikey and sign in.
2. Click "Create API key" and copy it.
3. Keep it secret. Never put it in a file, a chat or GitHub.

## 2. Upload the files to GitHub
1. Unzip cassiopeia-agent.zip.
2. On https://github.com click "New repository". Name it cassiopeia-agent and create it.
3. Click "uploading an existing file".
4. Open the unzipped folder, select everything inside it (including the "api" folder) and drag it in.
5. Click "Commit changes". Check that you see a folder "api" with chat.js inside.

## 3. Go live with Vercel
1. Open https://vercel.com and sign up with GitHub.
2. Click "Add New", then "Project", and import cassiopeia-agent.
3. Open "Environment Variables". Name: GEMINI_API_KEY  Value: your key.
4. Optional: add ACCESS_CODE with a password of your choice, so only people who know it can use your agent.
5. Click "Deploy". You get a link ending in vercel.app. Share that link.

## 4. Use it like an app
- Android (Chrome): menu, then "Add to Home screen" or "Install app".
- iPhone (Safari): Share, then "Add to Home Screen".
- Computer (Chrome or Edge): the install icon in the address bar.

## If something goes wrong
- "GEMINI_API_KEY is not set": add it under Settings, Environment Variables, then Redeploy.
- "free limit is reached": wait and try later.
- "Could not get an answer (ai_404)": in Vercel add GEMINI_MODEL with a current Flash model name from Google AI Studio, then Redeploy.
- Changed a variable? Redeploy, or it will not take effect.

Note: Vercel's free Hobby plan is for personal, non-commercial use. On Google's free tier, content may be used to improve Google products.
