import { NextResponse } from "next/server";
import { z, ZodError } from "zod";

type ErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export function empty(status = 204) {
  return new NextResponse(null, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function parseJson<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "invalid_json", "Request body must be valid JSON.");
  }

  const result = schema.safeParse(body);

  if (!result.success) {
    throw new ApiError(
      422,
      "validation_failed",
      "Request body failed validation.",
      result.error.flatten(),
    );
  }

  return result.data;
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return errorResponse(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      },
      error.status,
    );
  }

  if (error instanceof ZodError) {
    return errorResponse(
      {
        error: {
          code: "validation_failed",
          message: "Request body failed validation.",
          details: error.flatten(),
        },
      },
      422,
    );
  }

  console.error(error);

  return errorResponse(
    {
      error: {
        code: "internal_error",
        message: "An unexpected server error occurred.",
      },
    },
    500,
  );
}

function errorResponse(body: ErrorBody, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
