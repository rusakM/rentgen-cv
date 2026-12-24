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