import type { Role } from "@/lib/ui/permissions";

export type ApiUser = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
};

export type ApiOrganization = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
};

export type ApiMembership = {
  id: string;
  organizationId: string;
  role: Role;
  status: string;
  createdAt: string;
  updatedAt: string;
  organization: ApiOrganization;
};

export type AuthMe = {
  activeOrganizationId: string | null;
  memberships: ApiMembership[];
  user: ApiUser;
};

export type Project = {
  id: string;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
  _count?: { tasks: number };
  createdBy?: Pick<ApiUser, "id" | "name" | "email">;
};

export type Task = {
  id: string;
  title: string;
  description: string | null;
  status: "TODO" | "IN_PROGRESS" | "BLOCKED" | "DONE";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  dueDate: string | null;
  assignedToUserId?: string | null;
  rating?: number | null;
  completedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  assignedTo?: Pick<ApiUser, "id" | "name" | "email"> | null;
  createdBy?: Pick<ApiUser, "id" | "name" | "email">;
  project?: { id: string; name: string };
  comments?: Array<{
    id: string;
    body: string;
    createdAt: string;
    author: Pick<ApiUser, "id" | "name" | "email">;
  }>;
};

export type Member = {
  id: string;
  role: Role;
  status: string;
  createdAt: string;
  updatedAt: string;
  user: Pick<ApiUser, "id" | "name" | "email">;
};

type ApiErrorBody = {
  error?: {
    code: string;
    message: string;
  };
};

export class ClientApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function apiRequest<T>(
  path: string,
  options: Omit<RequestInit, "body"> & { body?: BodyInit | object | null } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  let body = options.body;

  if (body && typeof body === "object" && !(body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }

  const response = await fetch(path, {
    ...options,
    body: body as BodyInit | null | undefined,
    credentials: "include",
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json().catch(() => ({}))) as ApiErrorBody | T;

  if (!response.ok) {
    const error = data as ApiErrorBody;

    throw new ClientApiError(
      response.status,
      error.error?.code ?? "request_failed",
      error.error?.message ?? "Request failed.",
    );
  }

  return data as T;
}

export function formatStatus(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

export function activeMembership(auth: AuthMe | null) {
  if (!auth?.activeOrganizationId) {
    return null;
  }

  return (
    auth.memberships.find(
      (membership) => membership.organizationId === auth.activeOrganizationId,
    ) ?? null
  );
}
