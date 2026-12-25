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
    export const CORS_ORIGIN: string =
        process.env.CORS_ORIGIN || (NODE_ENV === 'production' ? '' : 'http://localhost:3000');
    export const ALLOWED_ORIGINS: string[] = (process.env.ALLOWED_ORIGINS?.toString() || CORS_ORIGIN)
        .split(';')
        .map((origin) => origin.trim())
        .filter(Boolean);
}

export namespace AI {
    export const GEMINI_API_KEY: string = process.env.GEMINI_API_KEY || '';
}
