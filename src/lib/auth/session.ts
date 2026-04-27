import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE_NAME = "pm_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type SessionClaims = {
  userId: string;
  activeOrganizationId?: string | null;
};

const encoder = new TextEncoder();

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters.");
  }

  return encoder.encode(secret);
}

export async function createSessionToken(claims: SessionClaims) {
  return new SignJWT({
    activeOrganizationId: claims.activeOrganizationId ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSessionSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());

    if (!payload.sub) {
      return null;
    }

    return {
      userId: payload.sub,
      activeOrganizationId:
        typeof payload.activeOrganizationId === "string"
          ? payload.activeOrganizationId
          : null,
    };
  } catch {
    return null;
  }
}

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  let domain: string | undefined;

  try {
    if (process.env.NEXTAUTH_URL) {
      domain = new URL(process.env.NEXTAUTH_URL).hostname;
    }
  } catch {
    domain = undefined;
  }

  return {
    httpOnly: true,
    maxAge,
    path: "/",
    sameSite: "lax" as const,
    secure: false, // HTTP (no SSL)
    // domain is intentionally omitted so the browser defaults to the request host.
    // Explicitly setting domain="localhost" causes browsers to reject the cookie 
    // when accessed via an IP address like 51.21.250.207.
  };
}