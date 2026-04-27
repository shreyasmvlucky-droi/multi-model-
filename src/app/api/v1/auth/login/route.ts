import { NextRequest, NextResponse } from "next/server";
import { MembershipStatus } from "@/generated/prisma/client";
import { ApiError, handleApiError, parseJson } from "@/lib/api/http";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const input = await parseJson(request, loginSchema);

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        createdAt: true,
        updatedAt: true,
        memberships: {
          where: { status: MembershipStatus.ACTIVE },
          orderBy: { createdAt: "asc" },
          select: {
            organizationId: true,
            role: true,
            organization: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
      },
    });

    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new ApiError(401, "invalid_credentials", "Email or password is incorrect.");
    }

    const activeMembership = user.memberships[0] ?? null;

    const token = await createSessionToken({
      activeOrganizationId: activeMembership?.organizationId ?? null,
      userId: user.id,
    });

    // Use cookies() from next/headers
    const response = NextResponse.json({
      activeOrganization: activeMembership?.organization ?? null,
      needsOrganization: !activeMembership,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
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
    console.error("LOGIN ERROR: - route.ts", error);
    return handleApiError(error);
  }
}