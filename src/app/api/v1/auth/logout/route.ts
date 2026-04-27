import { empty, handleApiError } from "@/lib/api/http";
import { SESSION_COOKIE_NAME, sessionCookieOptions } from "@/lib/auth/session";

export async function POST() {
  try {
    const response = empty();

    response.cookies.set(SESSION_COOKIE_NAME, "", sessionCookieOptions(0));

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
