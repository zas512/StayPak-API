import "dotenv/config";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { compare } from "bcrypt";
import { createAuthMiddleware } from "better-auth/api";
import { betterAuth } from "better-auth";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { emailOTP, twoFactor } from "better-auth/plugins";
import { expo } from "@better-auth/expo";
import { sendEmailCode } from "./resend";

const production = process.env.NODE_ENV === "production";
const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || secret.length < 32) throw new Error("Set BETTER_AUTH_SECRET to a random secret of at least 32 characters.");
const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:4200";
if (production && !baseURL.startsWith("https://")) throw new Error("BETTER_AUTH_URL must use HTTPS in production.");
const mfa = twoFactor({issuer:"StayPak", allowPasswordless:true});
const challenge = mfa.hooks.after[0];
// Apply the library's session revocation and signed challenge to passwordless logins too.
const extendedChallenge: typeof challenge = {
  matcher: ctx => challenge.matcher(ctx) || ["/sign-in/email-otp", "/sign-in/social", "/callback/:id"].includes(ctx.path || "") || !!ctx.path?.startsWith("/callback/"),
  handler: challenge.handler,
};
const restoreOAuthRedirect = {
  matcher: (ctx: {path?:string}) => !!ctx.path?.startsWith("/callback/"),
  handler: createAuthMiddleware(async ctx => {
    const location = ctx.context.responseHeaders?.get("location");
    if (location && (ctx.context.returned as {twoFactorRedirect?:boolean} | undefined)?.twoFactorRedirect) return ctx.redirect(location);
  }),
};
const pool = new Pool({connectionString:process.env.DATABASE_URL});
export const auth = betterAuth({
  appName:"StayPak", baseURL, secret, database:pool,
  trustedOrigins:[...new Set([new URL(baseURL).origin, ...(process.env.FRONTEND_URL || "").split(",").filter(Boolean), "staypak://"])],
  advanced:{useSecureCookies:production || baseURL.startsWith("https:"),cookiePrefix:"staypak", database:{generateId:()=>randomUUID()}},
  session:{expiresIn:7*86400,updateAge:86400,freshAge:900,cookieCache:{enabled:false}},
  user:{modelName:"users",fields:{name:"full_name",image:"avatar_url",createdAt:"created_at",updatedAt:"updated_at"}},
  account:{encryptOAuthTokens:true,accountLinking:{enabled:true,allowDifferentEmails:false}},
  rateLimit:{enabled:true,window:60,max:100,storage:"database"},
  emailAndPassword:{enabled:true,requireEmailVerification:true,minPasswordLength:10,
    password:{hash:hashPassword,verify:({hash,password})=>hash.startsWith("$2")?compare(password,hash):verifyPassword({hash,password})}},
  emailVerification:{autoSignInAfterVerification:false},
  socialProviders:process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? {
    google:{clientId:process.env.GOOGLE_CLIENT_ID,clientSecret:process.env.GOOGLE_CLIENT_SECRET}
  }:{},
  plugins:[emailOTP({expiresIn:300,allowedAttempts:5,storeOTP:"hashed",overrideDefaultEmailVerification:true,
    sendVerificationOTP:({email,otp,type})=>sendEmailCode(email,otp,type)}),
    {...mfa,hooks:{after:[extendedChallenge,restoreOAuthRedirect]}},expo()],
});
