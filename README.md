# AI Marketing Automation Platform

An AI-powered marketing automation platform designed to automate product research, content creation, creative generation, campaign management and social media publishing through an eight-agent architecture.

## Key Features

- Eight-agent AI orchestration system
- Automated product research and selection
- Shopify product catalog integration
- AI-powered content generation
- Product advertisement and image generation
- Instagram campaign generation
- Automated scheduling
- Owner approval workflow
- Social media publishing infrastructure
- Marketing analytics dashboard

## Technology Stack

- Next.js
- React
- TypeScript
- PostgreSQL
- Drizzle ORM
- Google Gemini
- OpenAI
- OpenRouter
- Shopify Admin API

## Prerequisites

Before running this project, install:

- Node.js 22
- npm
- Git
- PostgreSQL
- Python 3.12 for supported creative generation features
- FFmpeg for video generation features

## Installation

Clone the repository:

```bash
git clone https://github.com/gaurigautam19/Ai-automation.git
cd Ai-automation
```

Install dependencies:

```bash
npm ci
```

## API Keys and Environment Configuration

This project follows a Bring Your Own Key (BYOK) model.

API keys, authentication tokens, database passwords and other private credentials are intentionally excluded from this repository.

Each user must obtain and configure their own credentials to access the corresponding AI services and external integrations.

Create a local environment file:

```bash
cp .env.example .env
```

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Configure the required credentials in your local `.env` file.

### Supported integrations

| Integration | Purpose |
|---|---|
| Google Gemini | AI text and image generation |
| OpenAI | AI content generation |
| OpenRouter | Alternative AI models |
| NVIDIA | Supported image generation |
| Shopify Admin API | Product catalog and verification |
| PostgreSQL | Application database |
| Meta / Instagram | Social media publishing |
| Pinterest | Creative research |

Only configure the integrations you intend to use. API access, quotas and charges are managed through your own provider accounts.

## Database Setup

Create a PostgreSQL database and configure `DATABASE_URL` in your `.env` file.

Initialize the schema in your new local database:

```bash
npx drizzle-kit push --config=drizzle.live.config.ts
```

Review any required manual migrations before using advanced features.

## Running the Application

Start the development server:

```bash
npm run dev -- --hostname 127.0.0.1
```

Open:

http://127.0.0.1:3000

## Shopify Configuration

Users must provide their own authorized Shopify application credentials.

The application must have the appropriate product-reading permissions. Catalog synchronization may be required before generating campaigns.

The current implementation includes Dailus Retail-specific storefront and product identity logic. Supporting a different Shopify store may require additional source-code configuration.

## Security

- Never commit your `.env` file.
- Never expose API keys or authentication tokens.
- Use your own authorized integration credentials.
- Review AI-generated advertising content before publishing.
- Keep automatic publishing disabled until integrations have been tested.
- Local authentication bypass is intended for development only.

## Disclaimer

This project requires independently configured third-party services. Users are responsible for their own API usage, billing, account permissions and compliance with applicable platform policies.

The repository does not provide free access to the developer's API accounts, private credentials or database.