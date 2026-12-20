"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Coins, Cpu, Flag, Save, Shield, Users } from "lucide-react";
import type { ContentReport, PlanRecord, UserProfile } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

interface AdminUserRow extends UserProfile {
  usage: { calls: number; tokens: number; costInr: number };
}

interface AdminData {
  users: AdminUserRow[];
  plans: PlanRecord[];
  reports: ContentReport[];
  analytics: {
    totalUsers: number;
    proUsers: number;
    conversionRatePct: number;
    totalSubjects: number;
    totalExamsTaken: number;
    totalRevenueInr: number;
    totalAiCalls: number;
    totalAiCostInr: number;
    popularSubjects: Array<{ title: string; count: number }>;
  };
}

export function AdminClient() {
  const { toast } = useApp();
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [planEdits, setPlanEdits] = useState<Record<string, PlanRecord>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin");
      if (!res.ok) throw new Error("Failed to load admin console");
      const json = (await res.json()) as AdminData;
      setData(json);
      const map: Record<string, PlanRecord> = {};
      json.plans.forEach((p) => {
        map[p.slug] = p;
      });
      setPlanEdits(map);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Admin load failed", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeUserPlan(targetUserId: string, planSlug: string) {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_user_plan", targetUserId, planSlug }),
    });
    if (res.ok) {
      toast("User plan updated & audited!", "success");
      load();
    }
  }

  async function savePlan(slug: string) {
    const p = planEdits[slug];
    if (!p) return;
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_plan",
        slug: p.slug,
        name: p.name,
        priceInr: Number(p.priceInr),
        maxSubjects: Number(p.limits.maxSubjects),
        monthlyUploads: Number(p.limits.monthlyUploads),
        dailyAiCalls: Number(p.limits.dailyAiCalls),
        monthlyExams: Number(p.limits.monthlyExams),
        pdfExport: Boolean(p.limits.pdfExport),
      }),
    });
    if (res.ok) {
      toast(`Saved ${p.name} limits & pricing!`, "success");
      load();
    }
  }

  async function resolveReport(reportId: string, status: "reviewed" | "resolved") {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resolve_report", reportId, status }),
    });
    if (res.ok) {
      toast("Report updated.", "success");
      load();
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const { analytics } = data;

  return (
    <div className="space-y-6" data-testid="admin-console">
      <div className="flex items-center gap-2">
        <Shield className="h-6 w-6 text-amber-500" />
        <div>
          <h1 className="text-2xl font-extrabold">Admin Control Center</h1>
          <p className="text-xs text-slate-500">
            Users, configurable plans & quotas, AI token costs, revenue, and flagged content queue.
          </p>
        </div>
      </div>

      {/* Top Analytics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Total Users (Pro %)</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">
            {analytics.totalUsers} <span className="text-sm font-semibold text-emerald-600">({analytics.conversionRatePct}% Pro)</span>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Revenue Collected</span>
            <Coins className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">₹{analytics.totalRevenueInr}</div>
        </Card>
        <Card className="p-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>AI Calls & Cost</span>
            <Cpu className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">
            {analytics.totalAiCalls} <span className="text-sm font-medium text-slate-500">(₹{analytics.totalAiCostInr})</span>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Subjects / Exams</span>
            <CheckCircle2 className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">
            {analytics.totalSubjects} / {analytics.totalExamsTaken}
          </div>
        </Card>
      </div>

      {/* Editable Plan Quotas & Pricing */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Editable Plans, Prices & Quotas</CardTitle>
          <CardDescription>
            Changes take effect immediately across Pricing and server quota checks.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {Object.values(planEdits).map((plan) => (
            <div
              key={plan.slug}
              className="space-y-3 rounded-2xl border border-slate-200 p-4 text-xs dark:border-slate-800"
            >
              <div className="flex items-center justify-between">
                <Badge>{plan.slug}</Badge>
              </div>
              <div>
                <label className="font-bold">Plan Name</label>
                <Input
                  value={plan.name}
                  onChange={(e) =>
                    setPlanEdits((prev) => ({
                      ...prev,
                      [plan.slug]: { ...plan, name: e.target.value },
                    }))
                  }
                  className="mt-1 h-9 min-h-[36px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold">Price (₹)</label>
                  <Input
                    type="number"
                    value={plan.priceInr}
                    onChange={(e) =>
                      setPlanEdits((prev) => ({
                        ...prev,
                        [plan.slug]: { ...plan, priceInr: Number(e.target.value) },
                      }))
                    }
                    className="mt-1 h-9 min-h-[36px]"
                  />
                </div>
                <div>
                  <label className="font-bold">Max Subjects</label>
                  <Input
                    type="number"
                    value={plan.limits.maxSubjects}
                    data-testid={`admin-plan-${plan.slug}-subjects`}
                    onChange={(e) =>
                      setPlanEdits((prev) => ({
                        ...prev,
                        [plan.slug]: {
                          ...plan,
                          limits: { ...plan.limits, maxSubjects: Number(e.target.value) },
                        },
                      }))
                    }
                    className="mt-1 h-9 min-h-[36px]"
                  />
                </div>
                <div>
                  <label className="font-bold">Uploads/mo</label>
                  <Input
                    type="number"
                    value={plan.limits.monthlyUploads}
                    onChange={(e) =>
                      setPlanEdits((prev) => ({
                        ...prev,
                        [plan.slug]: {
                          ...plan,
                          limits: { ...plan.limits, monthlyUploads: Number(e.target.value) },
                        },
                      }))
                    }
                    className="mt-1 h-9 min-h-[36px]"
                  />
                </div>
                <div>
                  <label className="font-bold">Daily AI Calls</label>
                  <Input
                    type="number"
                    value={plan.limits.dailyAiCalls}
                    onChange={(e) =>
                      setPlanEdits((prev) => ({
                        ...prev,
                        [plan.slug]: {
                          ...plan,
                          limits: { ...plan.limits, dailyAiCalls: Number(e.target.value) },
                        },
                      }))
                    }
                    className="mt-1 h-9 min-h-[36px]"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={plan.limits.pdfExport}
                  onChange={(e) =>
                    setPlanEdits((prev) => ({
                      ...prev,
                      [plan.slug]: {
                        ...plan,
                        limits: { ...plan.limits, pdfExport: e.target.checked },
                      },
                    }))
                  }
                />
                Allow PDF Export
              </label>
              <Button
                size="sm"
                className="w-full"
                onClick={() => savePlan(plan.slug)}
                data-testid={`save-plan-${plan.slug}`}
              >
                <Save className="h-3.5 w-3.5" /> Save Plan
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Users & Usage Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Users & AI Usage Costs</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 pr-3">Student</th>
                <th className="py-2 pr-3">Plan</th>
                <th className="py-2 pr-3">AI Calls / Tokens</th>
                <th className="py-2 pr-3">Cost (₹)</th>
                <th className="py-2">Manage Plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold">{u.fullName}</div>
                    <div className="text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <Badge variant={u.planSlug === "free" ? "secondary" : "success"}>
                      {u.planSlug}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-3">
                    {u.usage.calls} calls • {u.usage.tokens} tokens
                  </td>
                  <td className="py-2.5 pr-3">₹{u.usage.costInr}</td>
                  <td className="py-2.5">
                    <select
                      value={u.planSlug}
                      onChange={(e) => changeUserPlan(u.id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="free">free</option>
                      <option value="pro_monthly">pro_monthly</option>
                      <option value="pro_yearly">pro_yearly</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Flagged Content Queue */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Flag className="h-4 w-4 text-rose-500" />
            Content Flagging Queue ({data.reports.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.reports.length === 0 ? (
            <p className="text-xs text-slate-500">No flagged items in queue.</p>
          ) : (
            data.reports.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
              >
                <div>
                  <Badge variant="outline" className="mr-2">{r.itemType}</Badge>
                  <span className="font-semibold">{r.reason}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={r.status === "resolved" ? "success" : "warning"}>{r.status}</Badge>
                  {r.status !== "resolved" && (
                    <Button size="sm" variant="outline" onClick={() => resolveReport(r.id, "resolved")}>
                      Mark Resolved
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
