import { NextRequest } from "next/server";

import { json, parseJson } from "@/lib/api/http";
import { withTenantGuard } from "@/lib/api/tenant-guard";
import type { RouteContext } from "@/lib/api/tenant-guard";
import { prisma } from "@/lib/db";
import { Permission } from "@/lib/rbac";
import {
  requireActiveMemberForTenant,
  requireProjectForTenant,
} from "@/lib/tenant/queries";
import { taskCreateSchema } from "@/lib/validators";

type Params = {
  projectId: string;
};

export const GET = withTenantGuard<Params>(
  Permission.TasksRead,
  async (_request, tenant, context: RouteContext<Params>) => {
    const { projectId } = await context.params;

    await requireProjectForTenant(tenant.tenantId, projectId);

    const tasks = await prisma.task.findMany({
      where: {
        organizationId: tenant.tenantId,
        projectId,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        dueDate: true,
        rating: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return json({ tasks });
  },
);

export const POST = withTenantGuard<Params>(
  Permission.TasksCreate,
  async (request: NextRequest, tenant, context: RouteContext<Params>) => {
    const { projectId } = await context.params;
    const input = await parseJson(request, taskCreateSchema);

    await requireProjectForTenant(tenant.tenantId, projectId);

    if (input.assignedToUserId) {
      await requireActiveMemberForTenant(tenant.tenantId, input.assignedToUserId);
    }

    const task = await prisma.task.create({
      data: {
        assignedToUserId: input.assignedToUserId ?? null,
        completedAt: input.status === "DONE" ? new Date() : null,
        createdByUserId: tenant.user.id,
        description: input.description,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        organizationId: tenant.tenantId,
        priority: input.priority,
        projectId,
        rating: input.rating ?? null,
        status: input.status,
        title: input.title,
      },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        dueDate: true,
        rating: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return json({ task }, 201);
  },
);
