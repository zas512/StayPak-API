export async function sendEmailCode(email: string, otp: string, type: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Resend is not configured.");
  const purpose = type === "sign-in" ? "sign in" : type === "forget-password" ? "reset your password" : "verify your email";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from: process.env.RESEND_FROM || "StayPak <info@zaincodes.com>",
      to: [email], subject: "Your StayPak verification code",
      text: "Your code to " + purpose + " is " + otp + ". It expires in 5 minutes. If you did not request it, you can ignore this email.",
    }),
  });
  if (!response.ok) throw new Error("Resend could not deliver the email (HTTP " + response.status + ").");
}
