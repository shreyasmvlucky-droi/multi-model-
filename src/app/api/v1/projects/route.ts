import { NextRequest } from "next/server";

import { json, parseJson } from "@/lib/api/http";
import { withTenantGuard } from "@/lib/api/tenant-guard";
import { prisma } from "@/lib/db";
import { Permission } from "@/lib/rbac";
import { projectCreateSchema } from "@/lib/validators";

export const GET = withTenantGuard(Permission.ProjectsRead, async (_request, tenant) => {
  const projects = await prisma.project.findMany({
    where: {
      organizationId: tenant.tenantId,
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      startDate: true,
      endDate: true,
      createdAt: true,
      updatedAt: true,
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      _count: {
        select: {
          tasks: true,
        },
      },
    },
  });

  return json({ projects });
});

export const POST = withTenantGuard(
  Permission.ProjectsCreate,
  async (request: NextRequest, tenant) => {
    const input = await parseJson(request, projectCreateSchema);

    const project = await prisma.project.create({
      data: {
        createdByUserId: tenant.user.id,
        description: input.description,
        name: input.name,
        organizationId: tenant.tenantId,
        status: input.status,
        startDate: input.startDate,
        endDate: input.endDate,
      },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        startDate: true,
        endDate: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return json({ project }, 201);
  },
);
