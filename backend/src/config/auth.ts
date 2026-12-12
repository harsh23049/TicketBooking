import jwt from "jsonwebtoken";
import { z } from "zod";

function signingKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("JWT_SECRET must contain at least 32 bytes.");
  }
  return secret;
}

export function issueToken(userId: string) {
  return jwt.sign({}, signingKey(), { algorithm: "HS256", subject: userId, expiresIn: "2h" });
}

export function verifyToken(token: string) {
  const key = signingKey();
  try {
    const claims = jwt.verify(token, key, { algorithms: ["HS256"] });
    if (typeof claims === "string" || typeof claims.exp !== "number") return undefined;
    const id = z.uuid().safeParse(claims.sub);
    return id.success ? id.data : undefined;
  } catch {
    return undefined;
  }
}
