"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, MessageSquare, Pencil, Trash2, UserPlus } from "lucide-react";

import { AppShell, RoleNotice } from "@/components/app-shell";
import { EmptyState, InlineError, LoadingState } from "@/components/page-state";
import { PermissionAction } from "@/components/permission-action";
import { SectionCard } from "@/components/section-card";
import { apiRequest, formatStatus, type Task, type Member } from "@/lib/ui/api-client";
import { can } from "@/lib/ui/permissions";
import { useAuthSession } from "@/lib/ui/use-auth-session";

export default function TaskViewPage() {
  const params = useParams<{ taskId: string }>();
  const router = useRouter();
  const { error: authError, loading: authLoading, organization, role } = useAuthSession({
    requireOrganization: true,
  });
  const [task, setTask] = useState<Task | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadTask() {
    setError(null);
    setLoading(true);

    try {
      let taskId = params.taskId;

      if (taskId === "latest") {
        const myTasks = await apiRequest<{ tasks: Task[] }>("/api/v1/dashboard/my-tasks");
        const firstTask = myTasks.tasks[0];

        if (!firstTask) {
          setTask(null);
          return;
        }

        taskId = firstTask.id;
        router.replace(`/tasks/${taskId}`);
      }

      const response = await apiRequest<{ task: Task }>(`/api/v1/tasks/${taskId}`);
      setTask(response.task);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load task.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (organization) {
      queueMicrotask(() => {
        void loadTask();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization, params.taskId]);

  async function markDone() {
    if (!task || !can(role, "tasks:updateAssignedStatus")) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await apiRequest<{ task: Task }>(`/api/v1/tasks/${task.id}`, {
        method: "PATCH",
        body: { status: "DONE" },
      });
      setTask((current) => (current ? { ...current, ...response.task } : response.task));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update task.");
    } finally {
      setSaving(false);
    }
  }

  async function editTask() {
    if (!task || !can(role, "tasks:update")) return;
    const newTitle = window.prompt("Enter new task title:", task.title);
    if (!newTitle || newTitle === task.title) return;
    
    setSaving(true);
    try {
      await apiRequest(`/api/v1/tasks/${task.id}`, { method: "PATCH", body: { title: newTitle } });
      await loadTask();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to edit task.");
    } finally {
      setSaving(false);
    }
  }

  async function assignTask() {
    if (!task || !can(role, "tasks:assign")) return;
    setSaving(true);
    try {
      const { members } = await apiRequest<{members: Member[]}>("/api/v1/members");
      const emailList = members.map(m => m.user.email).join(`\n`);
      const email = window.prompt(`Enter assignee email:\n${emailList}`);
      if (!email) return;
      
      const target = members.find(
        (m) => m.user.email.toLowerCase() === email.trim().toLowerCase(),
      );
      if (!target) { 
        alert("User not found in organization"); 
        return; 
      }
      
      await apiRequest(`/api/v1/tasks/${task.id}`, { method: "PATCH", body: { assignedToUserId: target.user.id } });
      await loadTask();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to assign task.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTask() {
    if (!task || !can(role, "tasks:delete")) {
      return;
    }

    if (!window.confirm("Delete this task? This cannot be undone.")) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await apiRequest(`/api/v1/tasks/${task.id}`, { method: "DELETE" });
      router.push("/projects");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to delete task.");
    } finally {
      setSaving(false);
    }
  }

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task || !comment.trim()) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await apiRequest(`/api/v1/tasks/${task.id}/comments`, {
        method: "POST",
        body: { body: comment },
      });
      setComment("");
      await loadTask();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add comment.");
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
      eyebrow="Task view"
      organizationName={organization?.name}
      role={role}
      title={task?.title ?? "Task view"}
      description="A detailed task workspace where visible controls come from the active membership role."
    >
      {error && <InlineError message={error} />}

      {!task && !loading ? (
        <EmptyState
          title="No task available"
          description="Create a project task first, then the task view will load the latest assigned item."
          action={<Link className="text-sm font-semibold text-teal-200" href="/projects">Open project board</Link>}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
          <SectionCard>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-medium text-teal-200">
                  {task?.project?.name ?? "Project"}
                </p>
                <h2 className="mt-3 text-2xl font-semibold text-white">
                  {task?.title ?? "Loading task..."}
                </h2>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-400">
                  {task?.description ?? "No description added yet."}
                </p>
              </div>
              {task && (
                <span className="rounded-full bg-blue-300/10 px-3 py-1 text-xs font-semibold text-blue-200">
                  {formatStatus(task.status)}
                </span>
              )}
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                ["Priority", task ? formatStatus(task.priority) : "..."],
                ["Assignee", task?.assignedTo?.name ?? "Unassigned"],
                ["Due", task?.dueDate ? new Date(task.dueDate).toLocaleDateString() : "No due date"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-3xl border border-white/10 bg-white/[0.035] p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
                  <p className="mt-2 text-sm font-semibold text-white">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={() => void markDone()}
                disabled={!task || saving || !can(role, "tasks:updateAssignedStatus")}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-teal-300 px-4 text-sm font-semibold text-slate-950 transition-all hover:bg-teal-200 disabled:cursor-not-allowed disabled:bg-white/[0.04] disabled:text-slate-600"
              >
                <CheckCircle2 size={16} />
                {saving ? "Saving..." : "Mark done"}
              </button>
              <PermissionAction onClick={editTask} role={role} permission="tasks:update" variant="secondary">
                <Pencil size={16} />
                Edit task
              </PermissionAction>
              <PermissionAction onClick={assignTask} role={role} permission="tasks:assign" variant="secondary">
                <UserPlus size={16} />
                Assign
              </PermissionAction>
              <PermissionAction
                onClick={deleteTask}
                role={role}
                permission="tasks:delete"
                variant="danger"
              >
                <Trash2 size={16} />
                Delete
              </PermissionAction>
            </div>

            {!can(role, "tasks:update") && (
              <div className="mt-5">
                <RoleNotice text="Team Members can update status on assigned tasks, while edits and reassignment stay locked." />
              </div>
            )}
          </SectionCard>

          <SectionCard>
            <h2 className="text-xl font-semibold text-white">Comments</h2>
            <div className="mt-5 space-y-4">
              {task?.comments?.length ? (
                task.comments.map((item) => (
                  <div key={item.id} className="rounded-3xl border border-white/10 bg-white/[0.035] p-4">
                    <p className="text-sm leading-6 text-slate-300">{item.body}</p>
                    <p className="mt-3 text-xs text-slate-500">
                      {item.author.name} · {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No comments yet.</p>
              )}
            </div>

            <form onSubmit={addComment} className="mt-8 rounded-3xl border border-white/10 bg-white/[0.035] p-4">
              <div className="flex items-center gap-3">
                <MessageSquare className="text-teal-300" size={18} />
                <p className="text-sm font-semibold text-white">Add comment</p>
              </div>
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                className="mt-4 min-h-28 w-full rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-teal-300/60"
                placeholder="Write a tenant-scoped note..."
              />
              <div className="mt-4">
                <PermissionAction
                  role={role}
                  permission="tasks:comment"
                  variant="secondary"
                  type="submit"
                >
                  {saving ? "Saving..." : "Add comment"}
                </PermissionAction>
              </div>
            </form>
          </SectionCard>
        </div>
      )}
    </AppShell>
  );
}
