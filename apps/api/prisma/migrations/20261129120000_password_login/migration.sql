-- Login with full name / email and password stored as a scrypt hash.
ALTER TABLE "users" ADD COLUMN "login_key" TEXT;
ALTER TABLE "users" ADD COLUMN "password_hash" TEXT;
CREATE UNIQUE INDEX "users_login_key_key" ON "users"("login_key");

-- The mock Platonus login is replaced by local password login.
UPDATE "users" SET "auth_provider" = 'local' WHERE "auth_provider" = 'mock';
