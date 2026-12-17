import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { sanitizeEmail, normalizeString } from "@/lib/inputSecurity";
import { rateLimit } from "@/lib/rateLimit";

/** Login attempts allowed per IP and per email in LOGIN_WINDOW_SEC. */
const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_SEC = 15 * 60;

function headerValue(headers: unknown, name: string): string {
  if (!headers) return "";
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name) || "";
  const value = (headers as Record<string, string | string[] | undefined>)[name];
  return Array.isArray(value) ? value[0] || "" : value || "";
}

const isProduction = process.env.NODE_ENV === "production";
const secret = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET || "your_jwt_secret_key_here_please_change_in_prod";

if (isProduction && !process.env.NEXTAUTH_SECRET) {
  console.warn("⚠️ WARNING: NEXTAUTH_SECRET is not set in production. NextAuth may fail with a Configuration error.");
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, req) {
        const email = sanitizeEmail(credentials?.email);
        const password = normalizeString(credentials?.password, 256);

        if (!email || !password) {
          throw new Error("Invalid credentials");
        }

        // Slow down password guessing: cap attempts per IP and per account.
        const ip = headerValue(req?.headers, "x-forwarded-for").split(",")[0].trim()
          || headerValue(req?.headers, "x-real-ip") || "unknown";
        const byIp = rateLimit(`login:ip:${ip}`, { limit: LOGIN_LIMIT, windowSec: LOGIN_WINDOW_SEC });
        const byEmail = rateLimit(`login:email:${email}`, { limit: LOGIN_LIMIT, windowSec: LOGIN_WINDOW_SEC });
        if (!byIp.success || !byEmail.success) {
          throw new Error("Too many login attempts. Please wait 15 minutes and try again.");
        }

        // 1. Check against Database FIRST (allows password reset to work)
        try {
          await connectDB();
          const user = await User.findOne({ email });

          if (user) {
            // User exists in database - use database password
            const isMatch = await user.comparePassword(password);

            if (isMatch) {
              return {
                id: user._id.toString(),
                email: user.email,
                role: user.role,
                name: user.name || "Admin User"
              };
            }
            // If password doesn't match database, don't fall back to env
            // This ensures reset passwords take priority
            return null;
          }
        } catch (error) {
          console.error("Auth DB error:", error);
        }

        // 2. Fall back to Environment Variables (Hardcoded Admin) if no DB user
        if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD &&
          email === process.env.ADMIN_EMAIL.toLowerCase() &&
            password === process.env.ADMIN_PASSWORD) {
          return {
            id: "static_admin_id",
            email: email,
            role: "admin",
            name: "Administrator"
          };
        }

        return null;
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role;
        session.user.id = token.id;
      }
      return session;
    }
  },
  pages: {
    signIn: '/7061452180',
  },
  session: {
    strategy: "jwt",
  },
  secret: secret,
};
