import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL missing from .env');
export default defineConfig({dialect:'postgresql', schema:'./src/db/schema.ts', dbCredentials:{url:process.env.DATABASE_URL}, verbose:true, strict:true});
