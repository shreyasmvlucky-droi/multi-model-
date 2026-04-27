import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { ApiError, handleApiError, parseJson } from "@/lib/api/http";
import { registerSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    // ✅ Parse input
    const input = await parseJson(request, registerSchema);

    // ✅ Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existingUser) {
      throw new ApiError(409, "user_exists", "An account with this email already exists.");
    }

    // ✅ Hash password
    const passwordHash = await hashPassword(input.password);

    // ✅ Create user
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
    });

    // ✅ Create session token
    const token = await createSessionToken({
      userId: user.id,
      activeOrganizationId: null,
    });

    // 🔥 CRITICAL FIX: Set cookie properly using cookies()
    const response = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      needsOrganization: true,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}