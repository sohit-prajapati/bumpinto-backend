import { config } from "dotenv";

config();

export const NODE_ENV = process.env.NODE_ENV ?? "development";
export const PORT = parseInt(process.env.PORT ?? "3000", 10);
export const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "*";
export const JWT_SECRET = process.env.JWT_SECRET ?? "dev_secret_change_in_prod";
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? "7d";
export const JWT_TEMP_EXPIRES_IN = process.env.JWT_TEMP_EXPIRES_IN ?? "15m";
export const GMAIL_USER = process.env.GMAIL_USER ?? "";
export const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD ?? "";
export const LOGFIRE_TOKEN = process.env.LOGFIRE_TOKEN ?? "";
export const SUPABASE_URL = process.env.SUPABASE_URL ?? "";
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
export const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY ?? "";

export const parseAdminEmails = (raw: string): string[] =>
  raw
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

export const ADMIN_EMAILS = parseAdminEmails(process.env.ADMIN_EMAILS ?? "admin@bumpinto.com");

export const isAdminEmail = (email?: string | null, adminEmails: string[] = ADMIN_EMAILS): boolean =>
  !!email && adminEmails.includes(email.trim().toLowerCase());
