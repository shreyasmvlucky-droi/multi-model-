import { NextRequest } from "next/server";

import { MembershipRole } from "@/generated/prisma/client";
import { ApiError, empty, json, parseJson } from "@/lib/api/http";
import { withTenantGuard } from "@/lib/api/tenant-guard";
import type { RouteContext } from "@/lib/api/tenant-guard";
import { prisma } from "@/lib/db";
import { assertPermission, Permission } from "@/lib/rbac";
import {
  requireActiveMemberForTenant,
  requireTaskForTenant,
} from "@/lib/tenant/queries";
import { taskUpdateSchema } from "@/lib/validators";

type Params = {
  taskId: string;
};

export const GET = withTenantGuard<Params>(
  Permission.TasksRead,
  async (_request, tenant, context: RouteContext<Params>) => {
    const { taskId } = await context.params;

    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        organizationId: tenant.tenantId,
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
        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            body: true,
            createdAt: true,
            author: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!task) {
      await requireTaskForTenant(tenant.tenantId, taskId);
    }

    return json({ task });
  },
);

export const PATCH = withTenantGuard<Params>(
  undefined,
  async (request: NextRequest, tenant, context: RouteContext<Params>) => {
    const { taskId } = await context.params;
    const input = await parseJson(request, taskUpdateSchema);
    const task = await requireTaskForTenant(tenant.tenantId, taskId);
    const requestedFields = Object.keys(input);
    const completedAtUpdate =
      input.status === undefined
        ? undefined
        : input.status === "DONE"
          ? task.completedAt ?? new Date()
          : null;

    if (tenant.role === MembershipRole.MEMBER) {
      const statusOnlyUpdate =
        requestedFields.length === 1 && requestedFields[0] === "status";

      if (!statusOnlyUpdate || task.assignedToUserId !== tenant.user.id) {
        throw new ApiError(
          403,
          "forbidden",
          "Team members can only update the status of tasks assigned to them.",
        );
      }
    } else {
      assertPermission(tenant.role, Permission.TasksUpdate);
    }

    if (input.assignedToUserId) {
      await requireActiveMemberForTenant(tenant.tenantId, input.assignedToUserId);
    }

    await prisma.task.updateMany({
      where: {
        id: taskId,
        organizationId: tenant.tenantId,
      },
      data: {
        assignedToUserId: input.assignedToUserId,
        description: input.description,
        dueDate:
          input.dueDate === undefined
            ? undefined
            : input.dueDate
              ? new Date(input.dueDate)
              : null,
        priority: input.priority,
        rating: input.rating,
        completedAt: completedAtUpdate,
        status: input.status,
        title: input.title,
      },
    });

    const updatedTask = await prisma.task.findFirstOrThrow({
      where: {
        id: taskId,
        organizationId: tenant.tenantId,
      },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        dueDate: true,
        assignedToUserId: true,
        rating: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return json({ task: updatedTask });
  },
);

export const DELETE = withTenantGuard<Params>(
  Permission.TasksDelete,
  async (_request, tenant, context: RouteContext<Params>) => {
    const { taskId } = await context.params;

    await requireTaskForTenant(tenant.tenantId, taskId);
    await prisma.task.deleteMany({
      where: {
        id: taskId,
        organizationId: tenant.tenantId,
      },
    });

    return empty();
  },
);
