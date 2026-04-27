import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { parseJson } from "@/lib/api/http";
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
      return NextResponse.json(
        { error: "User already exists" },
        { status: 400 }
      );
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

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: false, // because you're using HTTP
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Signup error: - route.ts", error);

    return NextResponse.json(
      { error: "Signup failed" },
      { status: 500 }
    );
  }
}