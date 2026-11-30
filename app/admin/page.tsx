"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  Flame,
  RotateCcw,
  ShieldCheck,
  TableProperties,
} from "lucide-react";
import Card from "@/components/Card";
import ConfirmModal from "@/components/ConfirmModal";
import RequireRole from "@/components/RequireRole";
import StatCards from "@/components/StatCards";
import StatusBadge from "@/components/StatusBadge";
import UrgencyBadge from "@/components/UrgencyBadge";
import { sortQueue } from "@/lib/queue";
import { useStore } from "@/lib/store";
import { useToast } from "@/lib/toast";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function AdminDashboard() {
  const { user, appointments, auditLogs, resetDemo, hydrated } = useStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const toast = useToast();
  const queue = sortQueue(appointments);
  const logs = [...auditLogs].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp),
  );

  // Client-side filter states
  const [searchUserId, setSearchUserId] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [actionFilter, setActionFilter] = useState("All");

  // Dynamically extract distinct action strings from the audit logs
  const distinctActions = useMemo(() => {
    const set = new Set<string>();
    for (const log of logs) {
      if (log.action) set.add(log.action);
    }
    return Array.from(set).sort();
  }, [logs]);

  // Check if any filter is currently applied
  const hasActiveFilters =
    searchUserId.trim() !== "" ||
    roleFilter !== "All" ||
    actionFilter !== "All";

  const handleResetFilters = () => {
    setSearchUserId("");
    setRoleFilter("All");
    setActionFilter("All");
  };

  // Pure client-side filtering using useMemo
  const filteredLogs = useMemo(() => {
    const query = searchUserId.trim().toLowerCase();
    return logs.filter((log) => {
      if (query && !log.userId.toLowerCase().includes(query)) {
        return false;
      }
      if (roleFilter !== "All" && log.role !== roleFilter) {
        return false;
      }
      if (actionFilter !== "All" && log.action !== actionFilter) {
        return false;
      }
      return true;
    });
  }, [logs, searchUserId, roleFilter, actionFilter]);

  // Metadata-only metrics: derived from queue metadata
  const total = appointments.length;
  const completed = appointments.filter(
    (a) => a.status === "Completed",
  ).length;
  const active = total - completed;
  const highPriority = appointments.filter(
    (a) => a.urgency === "High" && a.status !== "Completed",
  ).length;

  const stats = [
    {
      label: "Total Appointments",
      value: String(total),
      hint: `${active} active · ${completed} completed`,
      icon: CalendarClock,
      tone: "bg-slate-100 text-slate-600",
    },
    {
      label: "High Priority in Queue",
      value: String(highPriority),
      hint: "High urgency, awaiting completion",
      icon: Flame,
      tone: "bg-rose-50 text-rose-600",
    },
    {
      label: "Active vs Completed",
      value: `${active}/${completed}`,
      hint: "Live queue throughput",
      icon: Activity,
      tone: "bg-amber-50 text-amber-600",
    },
    {
      label: "Audit Events",
      value: String(logs.length),
      hint: "Immutable audit trail entries",
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-800 to-slate-600 p-6 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-200">
              Admin / Audit
            </p>
            <h1 className="mt-0.5 text-2xl font-bold">{user?.name}</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-4 py-2.5 text-sm font-medium text-white backdrop-blur transition-colors hover:bg-white/25"
        >
          <RotateCcw className="h-4 w-4" /> Reset demo data
        </button>
      </div>

      <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3">
        <p className="flex items-center gap-2 text-xs text-blue-700">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          RBAC active — hidden fields: chief complaint, symptoms, severity and
          encrypted clinical notes.
        </p>
      </div>

      {/* Metadata-only clinic stats */}
      <StatCards stats={stats} />

      {/* Queue metadata only */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
          <TableProperties className="h-4 w-4 text-slate-400" />
          <h2 className="font-semibold text-slate-800">
            Appointment Queue (metadata)
          </h2>
        </div>

        {/* Mobile: stacked cards */}
        <div className="divide-y divide-slate-100 lg:hidden">
          {queue.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-400">
              No appointments.
            </p>
          ) : (
            queue.map((a) => (
              <div
                key={a.id}
                className="flex items-start justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] text-slate-400">
                    {a.studentId}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    Slot {a.slot}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <UrgencyBadge urgency={a.urgency} />
                  <StatusBadge status={a.status} />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop (lg+): table view */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-5 py-2.5 font-medium">Student ID</th>
                <th className="px-5 py-2.5 font-medium">Slot Time</th>
                <th className="px-5 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 font-medium">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {queue.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-6 text-center text-slate-400"
                  >
                    No appointments.
                  </td>
                </tr>
              ) : (
                queue.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-5 py-2.5 font-medium text-slate-700">
                      {a.studentId}
                    </td>
                    <td className="px-5 py-2.5 text-slate-600">{a.slot}</td>
                    <td className="px-5 py-2.5">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="px-5 py-2.5">
                      <UrgencyBadge urgency={a.urgency} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Immutable audit log */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-400" />
            <h2 className="font-semibold text-slate-800">
              Immutable Audit Log
            </h2>
          </div>
          <span className="text-xs text-slate-400">read-only</span>
        </div>

        {/* Client-Side Audit Log Filter Toolbar */}
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* User ID text search */}
            <div className="min-w-[140px] flex-1 sm:max-w-xs">
              <input
                type="text"
                value={searchUserId}
                onChange={(e) => setSearchUserId(e.target.value)}
                placeholder="Search User ID..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-1 focus:ring-blue-100"
              />
            </div>

            {/* Role Filter */}
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100"
            >
              <option value="All">All Roles</option>
              <option value="student">student</option>
              <option value="doctor">doctor</option>
              <option value="admin">admin</option>
            </select>

            {/* Action Filter */}
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="max-w-[220px] truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100"
            >
              <option value="All">All Actions</option>
              {distinctActions.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>

            {/* Reset Filters button (visible only when filters are active) */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
              >
                <RotateCcw className="h-3 w-3" />
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Mobile: stacked audit entries */}
        <div className="divide-y divide-slate-100 lg:hidden">
          {!hydrated || filteredLogs.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-400">
              {!hydrated
                ? "Loading audit trail…"
                : logs.length === 0
                  ? "No events recorded."
                  : "No events match the selected filters."}
            </p>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium text-slate-700">
                      {log.userId}
                    </span>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-500">
                      {log.role}
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatTime(log.timestamp)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-slate-700">
                  {log.action}
                </p>
                <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-500">
                  <dt className="text-slate-400">Resource</dt>
                  <dd className="truncate">{log.resourceId}</dd>
                  <dt className="text-slate-400">IP</dt>
                  <dd className="truncate">{log.ipAddress}</dd>
                </dl>
              </div>
            ))
          )}
        </div>

        {/* Desktop (lg+): table view */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-5 py-2.5 font-medium">Timestamp</th>
                <th className="px-5 py-2.5 font-medium">User_ID / Role</th>
                <th className="px-5 py-2.5 font-medium">Action</th>
                <th className="px-5 py-2.5 font-medium">Resource_ID</th>
                <th className="px-5 py-2.5 font-medium">IP_Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!hydrated || filteredLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-6 text-center text-slate-400"
                  >
                    {!hydrated
                      ? "Loading audit trail…"
                      : logs.length === 0
                        ? "No events recorded."
                        : "No events match the selected filters."}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">
                      {formatTime(log.timestamp)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-2.5">
                      <span className="font-medium text-slate-700">
                        {log.userId}
                      </span>
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-500">
                        {log.role}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-slate-600">{log.action}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-slate-500">
                      {log.resourceId}
                    </td>
                    <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-slate-500">
                      {log.ipAddress}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Demo reset confirmation */}
      <ConfirmModal
        open={confirmReset}
        title="Reset demo data?"
        tone="danger"
        message={
          <>
            This will wipe all current appointments and audit events, then
            reseed the demo dataset. Useful before a presentation, but it
            cannot be undone.
          </>
        }
        confirmLabel="Reset demo data"
        onConfirm={async () => {
          setConfirmReset(false);
          await resetDemo();
          toast.success("Demo data reset.");
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}

export default function AdminPage() {
  return (
    <RequireRole role="admin">
      <AdminDashboard />
    </RequireRole>
  );
}