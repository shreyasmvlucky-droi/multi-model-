"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, ShieldCheck } from "lucide-react";

import { AppShell, RoleNotice } from "@/components/app-shell";
import { EmptyState, InlineError, LoadingState } from "@/components/page-state";
import { PermissionAction } from "@/components/permission-action";
import { SectionCard } from "@/components/section-card";
import {
  apiRequest,
  formatStatus,
  type Member,
  type Project,
  type Task,
} from "@/lib/ui/api-client";
import { can } from "@/lib/ui/permissions";
import { useAuthSession } from "@/lib/ui/use-auth-session";

const lanes: Array<Task["status"]> = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"];

function formatDate(value?: string | null) {
  if (!value) {
    return "Not set";
  }
  return new Date(value).toLocaleDateString();
}

export default function ProjectsPage() {
  const { error: authError, loading: authLoading, organization, role } = useAuthSession({
    requireOrganization: true,
  });
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [assignedToUserId, setAssignedToUserId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? projects[0] ?? null,
    [projects, selectedProjectId],
  );

  async function loadWorkspace() {
    setError(null);
    setLoading(true);

    try {
      const [projectsResponse, membersResponse] = await Promise.all([
        apiRequest<{ projects: Project[] }>("/api/v1/projects"),
        apiRequest<{ members: Member[] }>("/api/v1/members"),
      ]);

      setProjects(projectsResponse.projects);
      setMembers(membersResponse.members.filter((member) => member.status === "ACTIVE"));
      const project =
        projectsResponse.projects.find((item) => item.id === selectedProjectId) ??
        projectsResponse.projects[0] ??
        null;
      setSelectedProjectId(project?.id ?? null);

      if (project?.id) {
        const tasksResponse = await apiRequest<{ tasks: Task[] }>(
          `/api/v1/projects/${project.id}/tasks`,
        );
        setTasks(tasksResponse.tasks);
      } else {
        setTasks([]);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load project board.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (organization) {
      queueMicrotask(() => {
        void loadWorkspace();
      });
    }
  }, [organization]);

  useEffect(() => {
    if (!selectedProjectId) {
      return;
    }

    let mounted = true;

    apiRequest<{ tasks: Task[] }>(`/api/v1/projects/${selectedProjectId}/tasks`)
      .then((response) => {
        if (mounted) {
          setTasks(response.tasks);
        }
      })
      .catch((caught) => {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Unable to load tasks.");
        }
      });

    return () => {
      mounted = false;
    };
  }, [selectedProjectId]);

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!can(role, "projects:create") || !projectName.trim()) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await apiRequest<{ project: Project }>("/api/v1/projects", {
        method: "POST",
        body: { name: projectName, description: "Created from the integrated project board." },
      });

      setProjects((current) => [response.project, ...current]);
      setSelectedProjectId(response.project.id);
      setProjectName("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create project.");
    } finally {
      setSaving(false);
    }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || !can(role, "tasks:create") || !taskTitle.trim()) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await apiRequest<{ task: Task }>(
        `/api/v1/projects/${selectedProject.id}/tasks`,
        {
          method: "POST",
          body: {
            assignedToUserId: assignedToUserId || null,
            description: "Created from the integrated task board.",
            priority: "MEDIUM",
            status: "TODO",
            title: taskTitle,
          },
        },
      );

      setTasks((current) => [response.task, ...current]);
      setTaskTitle("");
      setAssignedToUserId("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create task.");
    } finally {
      setSaving(false);
    }
  }

  if (authLoading) {
    return <LoadingState />;
  }

  if (authError) {
    return <LoadingState label={authError} />;
  }

  return (
    <AppShell
      eyebrow="Project board"
      organizationName={organization?.name}
      role={role}
      title="Work moves through a focused tenant board."
      description="Projects and tasks are loaded from the tenant-scoped backend, with restricted actions locked by role."
    >
      {error && <InlineError message={error} />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 rounded-2xl border border-teal-300/20 bg-teal-300/10 px-4 py-3 text-sm font-medium text-teal-100">
          <ShieldCheck size={17} />
          Queries use session tenant context
        </div>
        <button
          onClick={() => void loadWorkspace()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-4 text-sm font-semibold text-white transition-all hover:bg-white/[0.1]"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <SectionCard>
            <h2 className="text-lg font-semibold text-white">Create project</h2>
            <form onSubmit={createProject} className="mt-4 space-y-3">
              <input
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                disabled={!can(role, "projects:create")}
                placeholder="Project name"
                className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-teal-300/60 disabled:cursor-not-allowed disabled:text-slate-600"
              />
              <PermissionAction role={role} permission="projects:create" type="submit">
                <Plus size={16} />
                {saving ? "Saving..." : "Create project"}
              </PermissionAction>
            </form>
          </SectionCard>

          <SectionCard>
            <h2 className="text-lg font-semibold text-white">Create task</h2>
            <form onSubmit={createTask} className="mt-4 space-y-3">
              <input
                value={taskTitle}
                onChange={(event) => setTaskTitle(event.target.value)}
                disabled={!can(role, "tasks:create") || !selectedProject}
                placeholder="Task title"
                className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-teal-300/60 disabled:cursor-not-allowed disabled:text-slate-600"
              />
              <select
                value={assignedToUserId}
                onChange={(event) => setAssignedToUserId(event.target.value)}
                disabled={!can(role, "tasks:assign") || members.length === 0}
                className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition-all focus:border-teal-300/60 disabled:cursor-not-allowed disabled:text-slate-600"
              >
                <option className="bg-slate-950 text-white" value="">Unassigned</option>
                {members.map((member) => (
                  <option className="bg-slate-950 text-white" key={member.id} value={member.user.id}>
                    {member.user.name}
                  </option>
                ))}
              </select>
              <PermissionAction
                role={role}
                permission="tasks:create"
                variant="secondary"
                type="submit"
              >
                <Plus size={16} />
                {saving ? "Saving..." : "Add task"}
              </PermissionAction>
            </form>
          </SectionCard>

          {!can(role, "tasks:create") && (
            <RoleNotice text="Team Members can update assigned task status, but cannot create or assign tasks." />
          )}
        </div>

        <SectionCard>
          {selectedProject && (
            <div className="mb-5 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Timeline / Deadline
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Start date</p>
                  <p className="text-sm font-semibold text-white">
                    {formatDate(selectedProject.startDate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">End date</p>
                  <p className="text-sm font-semibold text-white">
                    {formatDate(selectedProject.endDate)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => setSelectedProjectId(project.id)}
                className={`rounded-2xl px-4 py-2 text-sm font-semibold transition-all ${
                  selectedProject?.id === project.id
                    ? "bg-teal-300 text-slate-950"
                    : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.09]"
                }`}
              >
                {project.name}
              </button>
            ))}
          </div>

          {projects.length === 0 && !loading ? (
            <div className="mt-6">
              <EmptyState
                title="No project board yet"
                description="Create your first project to unlock task lanes."
              />
            </div>
          ) : (
            <div className="mt-6 grid gap-4 xl:grid-cols-4">
              {lanes.map((lane) => (
                <div
                  key={lane}
                  className="min-h-[420px] rounded-3xl border border-white/10 bg-white/[0.025] p-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                      {formatStatus(lane)}
                    </h2>
                    <span className="rounded-full bg-white/8 px-2 py-1 text-xs text-slate-400">
                      {tasks.filter((task) => task.status === lane).length}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    {tasks
                      .filter((task) => task.status === lane)
                      .map((task) => (
                        <Link
                          key={task.id}
                          href={`/tasks/${task.id}`}
                          className="group block rounded-3xl border border-white/10 bg-white/[0.04] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-300/30 hover:bg-white/[0.07]"
                        >
                          <p className="text-sm font-semibold leading-6 text-white">{task.title}</p>
                          <div className="mt-4 flex items-center justify-between gap-3">
                            <span className="text-xs text-slate-400">
                              {task.assignedTo?.name ?? "Unassigned"}
                            </span>
                            <span className="rounded-full bg-white/8 px-2 py-1 text-[11px] text-slate-300">
                              {formatStatus(task.priority)}
                            </span>
                          </div>
                        </Link>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </AppShell>
  );
}
