import dotenv from 'dotenv';
dotenv.config();

export namespace DB {
    export const DATABASE_URL: string = process.env.DATABASE_URL || '';
    export const POSTGRES_USER: string = process.env.POSTGRES_USER || '';
    export const POSTGRES_PASSWORD: string = process.env.POSTGRES_PASSWORD || '';
    export const POSTGRES_DB: string = process.env.POSTGRES_DB || '';
}

export namespace Redis {
    export const REDIS_URL: string = process.env.REDIS_URL || '';
}

export namespace Crypto {
    export const REPORT_ENCRYPTION_KEY: string = process.env.REPORT_ENCRYPTION_KEY || '';
}

export namespace App {
    export type NodeEnvT = 'dev' | 'production'
    export const NODE_ENV: NodeEnvT = process.env.NODE_ENV as NodeEnvT || 'dev';
    export const PORT: number = Number(process.env.PORT) || 8081;
    export const FRONTEND_URL: string = process.env.FRONTEND_URL || '';
    export const ALLOWED_ORIGINS: string[] = (process.env.ALLOWED_ORIGINS || '')
        .split(';')
        .map((origin) => origin.trim())
        .filter(Boolean) ?? ['*'];
}

export namespace Stripe {
    export const SECRET_KEY: string = process.env.STRIPE_SECRET_KEY || '';
    export const WEBHOOK_SECRET: string = process.env.STRIPE_WEBHOOK_SECRET || '';
}

export namespace Smtp {
    export const HOST: string = process.env.SMTP_HOST || '';
    export const PORT: number = Number(process.env.SMTP_PORT) || 587;
    export const SECURE: boolean = process.env.SMTP_SECURE === 'true';
    export const USER: string = process.env.SMTP_USER || '';
    export const PASS: string = process.env.SMTP_PASS || '';
    export const FROM: string = process.env.SMTP_FROM || '';
}

export namespace AI {
    export const GEMINI_API_KEY: string = process.env.GEMINI_API_KEY || '';
}

export namespace Turnstile {
    export const SECRET_KEY: string = process.env.TURNSTILE_SECRET_KEY || '';
}

export namespace RateLimit {
    export const WHITELIST: string[] = (process.env.RATE_LIMIT_WHITELIST || '')
        .split(/[;,]/)
        .map((ip) => ip.trim())
        .filter(Boolean) ?? [];
}
