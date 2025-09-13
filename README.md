# Email Whisperer

Local private app to automatically remove unwanted mail, attempt unsubscribes, and notify via WhatsApp for important messages.

This repository contains a Node.js/Express backend and a React frontend.

## Environment Variables

Create a `.env` file in the `server/` directory with:

```
DATABASE_URL=postgres://user:pass@localhost:5432/emailwhisperer
PORT=4000
DAILY_CRON="0 2 * * *"
DRY_RUN=1
WHATSAPP_TOKEN=YOUR_WHATSAPP_TOKEN
WHATSAPP_PHONE_ID=YOUR_PHONE_ID
WHATSAPP_TO=RECIPIENT_PHONE
GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET=YOUR_GOOGLE_CLIENT_SECRET
GOOGLE_REDIRECT_URI=http://localhost:4000/api/accounts/oauth2callback/google
OUTLOOK_CLIENT_ID=YOUR_OUTLOOK_CLIENT_ID
OUTLOOK_CLIENT_SECRET=YOUR_OUTLOOK_CLIENT_SECRET
OUTLOOK_REDIRECT_URI=http://localhost:4000/api/accounts/oauth2callback/outlook
ENCRYPTION_KEY=YOUR_32_CHAR_ENCRYPTION_KEY
OPENAI_API_KEY=YOUR_OPENAI_API_KEY  # Optional for AI summarization
```

## Setup (Local)

1. Install dependencies:

   ```bash
   npm run install-all
   ```

2. Set up PostgreSQL database:

   - Create a PostgreSQL database named `emailwhisperer`.
   - Run the schema:

     ```bash
     cd server
     npm run init-db
     ```

3. Start the application:

   ```bash
   npm start
   ```

   This will start both the backend (http://localhost:4000) and frontend (http://localhost:3000).

## Dry-Run Mode

Set `DRY_RUN=1` to simulate deletions and unsubscribes without performing them. Useful for testing heuristics.

## OAuth Setup

- For Google: Create OAuth 2.0 credentials in Google Cloud Console, enable Gmail API.
- For Outlook: Create app in Azure AD, enable Mail.ReadWrite scope.
- Redirect URIs should point to your server's callback endpoints.

## WhatsApp Setup

- Use Meta WhatsApp Cloud API.
- Obtain token and phone ID from Meta for Developers.
- Ensure template approval for message sending.

## AI Integration

- OpenAI is used minimally for generating 1-2 line summaries of VIP emails.
- If OPENAI_API_KEY is not provided, falls back to simple text extraction.

## Features

- Connect Gmail/Outlook accounts via OAuth.
- Daily polling deletes safelist/blocked emails, queues unsubscribes for newsletters.
- VIP rules trigger WhatsApp alerts with AI-generated summaries.
- Admin dashboard for managing rules, viewing logs, restoring quarantine.

## Security

- Tokens encrypted at rest.
- All secrets via environment variables.
- Private app for one user only.

## Troubleshooting

### Database Connection Issues
- Ensure PostgreSQL is running on port 5432
- Check DATABASE_URL format: `postgres://username:password@localhost:5432/emailwhisperer`
- Run `npm run init-db` to create tables
- If using Docker, ensure container is running

### Server Crashes on Startup
- Verify all required environment variables are set
- Check database connectivity
- Look for error messages in server logs

### Frontend Shows Database Errors
- The app gracefully handles missing database configuration
- You'll see user-friendly error messages
- Configure `.env` and restart to enable full functionality

### OAuth Setup Issues
- Verify redirect URIs match exactly (including http/https)
- Check API permissions are granted
- Ensure client secrets are correct and not expired

### WhatsApp Not Sending
- Verify phone number is approved for WhatsApp Business
- Check template message approval status
- Ensure recipient phone number includes country code

### Port Conflicts
- Change PORT in `.env` if 4000 is in use
- Update proxy in `client/package.json` accordingly
