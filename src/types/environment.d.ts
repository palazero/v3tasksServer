declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV: 'development' | 'production' | 'test';
      PORT: string;
      DATABASE_URL: string;
      DB_TYPE: 'postgresql' | 'sqlserver';
      JWT_SECRET: string;
      JWT_EXPIRES_IN: string;
      JWT_REFRESH_SECRET: string;
      JWT_REFRESH_EXPIRES_IN: string;
      CORS_ORIGIN: string;
      RATE_LIMIT_WINDOW: string;
      RATE_LIMIT_MAX: string;
      BCRYPT_ROUNDS: string;
      LOG_LEVEL: string;
      API_PREFIX: string;
      MAX_FILE_SIZE: string;
      UPLOAD_DIR: string;
    }
  }
}

export {};