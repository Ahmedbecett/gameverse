-- Phone sign-in identity (code delivered via Brevo SMS, same pattern as the email OTP).
ALTER TABLE gameverse.users ADD COLUMN IF NOT EXISTS phone TEXT UNIQUE;
