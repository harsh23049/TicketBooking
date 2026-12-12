import { testDatabaseUrl } from "../prisma.test.config.js";

process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = "test-only-signing-key-not-for-deployment";
