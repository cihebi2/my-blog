import { useEffect, useMemo, useState } from "react";
import ReactECharts from "echarts-for-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/utils/cn";
import NcaaChatWidget from "@/components/NcaaChatWidget";
import type {
  RoadmapPhase,
  RoadmapStatus,
  RoadmapTask,
} from "@/data/ncaaRoadmap";

type Props = {
  roadmap: {
    projectTitle: string;
    finalGoal: string;
    lastUpdated: string;
    phases: RoadmapPhase[];
  };
};

type ViewMode = "overview" | "kanban";
type StatusFilter = RoadmapStatus | "all";
type CategoryFilter = NonNullable<RoadmapTask["category"]> | "all";

type TaskOverride = {
  status?: RoadmapStatus;
  progress?: number;
  /** 本地稍后提醒到期时间（ISO string） */
  snoozeUntil?: string;
};

const STORAGE_KEY = "ncaa-roadmap-overrides-v1";

const statusLabel: Record<RoadmapStatus, string> = {
  done: "已完成",
  in_progress: "进行中",
  todo: "待开始",
  blocked: "受阻",
};

const statusEmoji: Record<RoadmapStatus, string> = {
  done: "✅",
  in_progress: "🚀",
  todo: "📝",
  blocked: "🧱",
};

const statusClass: Record<RoadmapStatus, string> = {
  done: "bg-green-500/15 text-green-700 dark:text-green-300 border-green-500/30",
  in_progress:
    "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
  todo: "bg-gray-500/10 text-gray-700 dark:text-gray-300 border-gray-500/30",
  blocked: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
};

const categoryLabel: Record<NonNullable<RoadmapTask["category"]>, string> = {
  data: "数据",
  baseline: "基线",
  pretrain: "预训练",
  adapt: "适配",
  downstream: "下游评测",
  writing: "写作",
  opensource: "开源",
};

const categoryEmoji: Record<NonNullable<RoadmapTask["category"]>, string> = {
  data: "🧪",
  baseline: "📊",
  pretrain: "🧬",
  adapt: "🔧",
  downstream: "🎯",
  writing: "✍️",
  opensource: "📦",
};

const categoryClass: Record<NonNullable<RoadmapTask["category"]>, string> = {
  data: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  baseline:
    "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
  pretrain:
    "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30",
  adapt:
    "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  downstream:
    "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
  writing:
    "bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30",
  opensource:
    "bg-lime-500/15 text-lime-700 dark:text-lime-300 border-lime-500/30",
};

const defaultTaskProgress: Record<RoadmapStatus, number> = {
  done: 100,
  in_progress: 50,
  todo: 0,
  blocked: 0,
};

type FlatTask = RoadmapTask & {
  phaseId: string;
  phaseTitle: string;
};

export default function NcaaRoadmapDashboard({ roadmap }: Props) {
  const phases = roadmap.phases;

  const [viewMode, setViewMode] = useState<ViewMode>("overview");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [phaseFilter, setPhaseFilter] = useState<string | "all">("all");
  const [overrides, setOverrides] = useState<Record<string, TaskOverride>>({});
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setOverrides(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
    } catch {
      // ignore
    }
  }, [overrides]);

  const flatTasks: FlatTask[] = useMemo(
    () =>
      phases.flatMap(phase =>
        phase.tasks.map(t => ({
          ...t,
          phaseId: phase.id,
          phaseTitle: phase.title,
        }))
      ),
    [phases]
  );

  const getEffectiveTask = (task: FlatTask) => {
    const ov = overrides[task.id];
    const effectiveStatus = ov?.status ?? task.status;
    const effectiveProgress =
      typeof ov?.progress === "number"
        ? ov.progress
        : typeof task.progress === "number"
        ? task.progress
        : defaultTaskProgress[effectiveStatus];
    return { ...task, effectiveStatus, effectiveProgress };
  };

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flatTasks
      .map(getEffectiveTask)
      .filter(t => (statusFilter === "all" ? true : t.effectiveStatus === statusFilter))
      .filter(t =>
        categoryFilter === "all" ? true : t.category === categoryFilter
      )
      .filter(t => (phaseFilter === "all" ? true : t.phaseId === phaseFilter))
      .filter(t => {
        if (!q) return true;
        const hay =
          `${t.title} ${t.notes ?? ""} ${(t.deliverables ?? []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      });
  }, [flatTasks, overrides, statusFilter, categoryFilter, phaseFilter, searchQuery]);

  const computed = useMemo(() => {
    const overallProgress = Math.round(
      filteredTasks.reduce((acc, t) => acc + t.effectiveProgress, 0) /
        (filteredTasks.length || 1)
    );

    const statusCounts = filteredTasks.reduce(
      (acc, t) => {
        acc[t.effectiveStatus] += 1;
        return acc;
      },
      { done: 0, in_progress: 0, todo: 0, blocked: 0 }
    );

    const phaseRemaining = phases.map(p => {
      const tasks = p.tasks
        .map(t =>
          getEffectiveTask({
            ...t,
            phaseId: p.id,
            phaseTitle: p.title,
          })
        )
        .filter(t => (categoryFilter === "all" ? true : t.category === categoryFilter));
      return {
        id: p.id,
        title: p.title,
        remaining: tasks.filter(t => t.effectiveStatus !== "done").length,
      };
    });

    return { overallProgress, statusCounts, phaseRemaining };
  }, [filteredTasks, phases, categoryFilter, overrides]);

  const reminders = useMemo(() => {
    const allEffective = flatTasks.map(getEffectiveTask);
    const byId = new Map(allEffective.map(t => [t.id, t]));
    const now = new Date();

    const isSnoozed = (t: any) => {
      const until = overrides[t.id]?.snoozeUntil;
      if (!until) return false;
      const d = new Date(until);
      return !Number.isNaN(d.getTime()) && d > now;
    };

    const depsDone = (t: any) => {
      if (!t.dependsOn?.length) return true;
      return t.dependsOn.every((id: string) => {
        const dep = byId.get(id);
        return dep && dep.effectiveStatus === "done";
      });
    };

    const waitingOn = (t: any) =>
      (t.dependsOn ?? []).filter((id: string) => {
        const dep = byId.get(id);
        return !dep || dep.effectiveStatus !== "done";
      });

    const readyTasks = allEffective.filter(
      t => t.effectiveStatus === "todo" && depsDone(t) && !isSnoozed(t)
    );
    const blockedTasks = allEffective.filter(
      t =>
        (t.effectiveStatus === "blocked" ||
          (t.effectiveStatus === "todo" && !depsDone(t))) &&
        !isSnoozed(t)
    );

    const dueTasks = allEffective
      .filter(t => t.effectiveStatus !== "done" && t.due && !isSnoozed(t))
      .map(t => {
        const dueDate = new Date(`${t.due}T00:00:00`);
        const daysLeft = Math.ceil(
          (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );
        return { ...t, dueDate, daysLeft };
      })
      .filter(t => !Number.isNaN(t.dueDate.getTime()));

    const overdue = dueTasks
      .filter(t => t.daysLeft < 0)
      .sort((a, b) => a.daysLeft - b.daysLeft);
    const dueSoon = dueTasks
      .filter(t => t.daysLeft >= 0 && t.daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const priorityValue = (t: any) => t.priority ?? 2;
    const estimateValue = (t: any) => t.estimateDays ?? 999;

    const readySorted = [...readyTasks].sort((a, b) => {
      const pa = priorityValue(a) - priorityValue(b);
      if (pa !== 0) return pa;
      const da = a.due ? new Date(`${a.due}T00:00:00`).getTime() : Infinity;
      const db = b.due ? new Date(`${b.due}T00:00:00`).getTime() : Infinity;
      if (da !== db) return da - db;
      return estimateValue(a) - estimateValue(b);
    });

    return {
      ready: readySorted.slice(0, 5),
      blocked: blockedTasks.slice(0, 5),
      overdue: overdue.slice(0, 5),
      dueSoon: dueSoon.slice(0, 5),
      waitingOn,
    };
  }, [flatTasks, overrides]);

  const roadmapSnapshot = useMemo(() => {
    const phasesSnap = phases.map(p => ({
      id: p.id,
      title: p.title,
      goal: p.goal,
      status: p.status,
      progress: p.progress,
      tasks: p.tasks.map(t => {
        const ft = {
          ...t,
          phaseId: p.id,
          phaseTitle: p.title,
        } as any;
        const et = getEffectiveTask(ft);
        return {
          ...t,
          status: et.effectiveStatus,
          progress: et.effectiveProgress,
        };
      }),
    }));

    return {
      projectTitle: roadmap.projectTitle,
      finalGoal: roadmap.finalGoal,
      lastUpdated: roadmap.lastUpdated,
      phases: phasesSnap,
    };
  }, [phases, overrides, roadmap.projectTitle, roadmap.finalGoal, roadmap.lastUpdated]);

  const pieOption = useMemo(
    () => ({
      tooltip: { trigger: "item" },
      legend: { bottom: 0, textStyle: { color: "inherit" } },
      series: [
        {
          name: "任务状态",
          type: "pie",
          radius: ["40%", "70%"],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 8,
            borderWidth: 2,
            borderColor: "transparent",
          },
          label: { show: false },
          emphasis: {
            label: { show: true, fontSize: 14, fontWeight: "bold" },
          },
          data: (["done", "in_progress", "todo", "blocked"] as RoadmapStatus[]).map(
            s => ({
              value: computed.statusCounts[s],
              name: `${statusEmoji[s]} ${statusLabel[s]}`,
              status: s,
            })
          ),
        },
      ],
    }),
    [computed.statusCounts]
  );

  const burndownOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" },
      grid: { left: 12, right: 12, top: 30, bottom: 30, containLabel: true },
      xAxis: {
        type: "category",
        data: computed.phaseRemaining.map(p => p.title.replace("：", "\n")),
        axisLabel: { color: "inherit", interval: 0 },
      },
      yAxis: {
        type: "value",
        name: "剩余任务数",
        axisLabel: { color: "inherit" },
        splitLine: { lineStyle: { color: "rgba(127,127,127,0.2)" } },
      },
      series: [
        {
          type: "line",
          smooth: true,
          data: computed.phaseRemaining.map(p => p.remaining),
          areaStyle: { opacity: 0.15 },
          symbolSize: 6,
        },
      ],
    }),
    [computed.phaseRemaining]
  );

  const updateTask = (id: string, patch: TaskOverride) => {
    setOverrides(prev => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const resetOverrides = () => setOverrides({});

  const snoozeTask = (id: string, days = 1) => {
    const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    updateTask(id, { snoozeUntil: until });
  };

  const activeTask = activeTaskId
    ? filteredTasks.find(t => t.id === activeTaskId) ??
      flatTasks.map(getEffectiveTask).find(t => t.id === activeTaskId)
    : null;

  const kanbanColumns: RoadmapStatus[] = [
    "todo",
    "in_progress",
    "blocked",
    "done",
  ];

  const tasksByStatus = useMemo(() => {
    const map: Record<RoadmapStatus, typeof filteredTasks> = {
      done: [],
      in_progress: [],
      todo: [],
      blocked: [],
    };
    filteredTasks.forEach(t => map[t.effectiveStatus].push(t));
    return map;
  }, [filteredTasks]);

  const handleDropToStatus = (status: RoadmapStatus, taskId: string) => {
    updateTask(taskId, {
      status,
      progress:
        status === "done" ? 100 : status === "todo" ? 0 : undefined,
    });
  };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-skin-line bg-gradient-to-br from-pink-200/40 via-amber-100/30 to-sky-200/40 p-6 dark:from-pink-500/10 dark:via-amber-500/10 dark:to-sky-500/10">
        <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/40 blur-2xl animate-float" />
        <div className="absolute -bottom-12 -left-12 h-48 w-48 rounded-full bg-white/30 blur-3xl animate-float animate-delay-300" />
        <h1 className="text-3xl font-bold text-accent">
          {roadmap.projectTitle}
        </h1>
        <p className="mt-2 text-skin-base/80">{roadmap.finalGoal}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-skin-base/70">
          <span>最近更新：{roadmap.lastUpdated}</span>
          <button
            onClick={resetOverrides}
            className="rounded-full border border-skin-line bg-skin-card px-3 py-1.5 hover:opacity-90"
          >
            重置本地调整
          </button>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-sm">
            <div className="font-semibold">总体进度</div>
            <div className="text-skin-base/70">{computed.overallProgress}%</div>
          </div>
          <Progress
            value={computed.overallProgress}
            className="mt-2 h-3"
            indicatorClassName="bg-gradient-to-r from-accent to-emerald-400"
          />
        </div>
      </div>

      {/* Reminders */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="card-animated">
          <CardHeader className="flex items-center justify-between">
            <div className="text-sm font-semibold">✨ 现在就能做</div>
            <Badge className="bg-skin-card-muted text-skin-base/70 border-skin-line">
              {reminders.ready.length}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {reminders.ready.length ? (
              reminders.ready.map(t => (
                <div
                  key={t.id}
                  onClick={() => setActiveTaskId(t.id)}
                  className="rounded-xl border border-skin-line bg-skin-card p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
                        {t.title}
                      </div>
                      <div className="mt-1 text-xs text-skin-base/70 line-clamp-2">
                        {t.reminder || t.notes || "点击查看详情并开始～"}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 text-[11px]">
                      <Badge className={statusClass[t.effectiveStatus]}>
                        {statusEmoji[t.effectiveStatus]}
                      </Badge>
                      {t.priority && (
                        <Badge className="bg-skin-card-muted text-skin-base/70 border-skin-line">
                          P{t.priority}
                        </Badge>
                      )}
                      {t.estimateDays && (
                        <Badge className="bg-skin-card-muted text-skin-base/70 border-skin-line">
                          {t.estimateDays}d
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        updateTask(t.id, {
                          status: "in_progress",
                          progress: Math.max(1, t.effectiveProgress),
                        });
                      }}
                      className="rounded-full border border-skin-line bg-skin-card-muted px-3 py-1 hover:opacity-90"
                    >
                      🚀 开始
                    </button>
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        snoozeTask(t.id, 1);
                      }}
                      className="rounded-full border border-skin-line bg-skin-card-muted px-3 py-1 hover:opacity-90"
                    >
                      ⏰ 明天提醒
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-skin-line bg-skin-card-muted/30 p-3 text-xs text-skin-base/60">
                暂无可立即开始的任务～
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="card-animated">
          <CardHeader className="flex items-center justify-between">
            <div className="text-sm font-semibold">🧱 被卡住的</div>
            <Badge className="bg-skin-card-muted text-skin-base/70 border-skin-line">
              {reminders.blocked.length}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {reminders.blocked.length ? (
              reminders.blocked.map(t => {
                const waiting = reminders.waitingOn(t);
                return (
                  <div
                    key={t.id}
                    onClick={() => setActiveTaskId(t.id)}
                    className="rounded-xl border border-skin-line bg-skin-card p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {t.title}
                        </div>
                        <div className="mt-1 text-xs text-skin-base/70">
                          {t.effectiveStatus === "blocked"
                            ? "当前标记为受阻，点击查看原因。"
                            : waiting.length
                            ? `等待依赖：${waiting.join(", ")}`
                            : "依赖未满足"}
                        </div>
                      </div>
                      <Badge className={statusClass[t.effectiveStatus]}>
                        {statusEmoji[t.effectiveStatus]} {statusLabel[t.effectiveStatus]}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          snoozeTask(t.id, 3);
                        }}
                        className="rounded-full border border-skin-line bg-skin-card-muted px-3 py-1 hover:opacity-90"
                      >
                        💤 3天后再提醒
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-xl border border-dashed border-skin-line bg-skin-card-muted/30 p-3 text-xs text-skin-base/60">
                太棒了！没有被卡住的任务。
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="card-animated">
          <CardHeader className="flex items-center justify-between">
            <div className="text-sm font-semibold">⏳ 到期提醒</div>
            <Badge className="bg-skin-card-muted text-skin-base/70 border-skin-line">
              {reminders.overdue.length + reminders.dueSoon.length}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {reminders.overdue.length === 0 &&
            reminders.dueSoon.length === 0 ? (
              <div className="rounded-xl border border-dashed border-skin-line bg-skin-card-muted/30 p-3 text-xs text-skin-base/60">
                还没有设置截止日期～在任务里加 `due: YYYY-MM-DD` 就会出现提醒。
              </div>
            ) : (
              <>
                {reminders.overdue.map(t => (
                  <div
                    key={t.id}
                    onClick={() => setActiveTaskId(t.id)}
                    className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {t.title}
                        </div>
                        <div className="mt-1 text-xs text-red-600 dark:text-red-300">
                          已逾期 {Math.abs(t.daysLeft)} 天（截止 {t.due}）
                        </div>
                      </div>
                      <Badge className="bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30">
                        🔥 逾期
                      </Badge>
                    </div>
                  </div>
                ))}
                {reminders.dueSoon.map(t => (
                  <div
                    key={t.id}
                    onClick={() => setActiveTaskId(t.id)}
                    className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {t.title}
                        </div>
                        <div className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                          {t.daysLeft} 天后到期（截止 {t.due}）
                        </div>
                      </div>
                      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                        ⚡ 临近
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          snoozeTask(t.id, 1);
                        }}
                        className="rounded-full border border-skin-line bg-skin-card-muted px-3 py-1 hover:opacity-90"
                      >
                        ⏰ 明天提醒
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Toolbar */}
      <Card className="card-animated">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full bg-skin-card-muted p-1 text-xs">
              {(
                [
                  { id: "overview", label: "概览" },
                  { id: "kanban", label: "看板" },
                ] as const
              ).map(v => (
                <button
                  key={v.id}
                  onClick={() => setViewMode(v.id)}
                  className={cn(
                    "rounded-full px-3 py-1.5 transition-colors",
                    viewMode === v.id
                      ? "bg-skin-card text-accent shadow-sm"
                      : "text-skin-base/70 hover:text-accent"
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <select
              value={phaseFilter}
              onChange={e => setPhaseFilter(e.target.value)}
              className="rounded-full border border-skin-line bg-skin-card px-3 py-1.5 text-xs"
            >
              <option value="all">全部 Phase</option>
              {phases.map(p => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="搜索任务/备注/交付物…"
              className="w-full max-w-xs rounded-full border border-skin-line bg-skin-card px-3 py-1.5 text-xs focus:border-accent focus:outline-none"
            />
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-full border border-skin-line bg-skin-card px-3 py-1.5 text-xs"
            >
              <option value="all">全部状态</option>
              {(Object.keys(statusLabel) as RoadmapStatus[]).map(s => (
                <option key={s} value={s}>
                  {statusEmoji[s]} {statusLabel[s]}
                </option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={e =>
                setCategoryFilter(e.target.value as CategoryFilter)
              }
              className="rounded-full border border-skin-line bg-skin-card px-3 py-1.5 text-xs"
            >
              <option value="all">全部类别</option>
              {(Object.keys(categoryLabel) as NonNullable<
                RoadmapTask["category"]
              >[]).map(c => (
                <option key={c} value={c}>
                  {categoryEmoji[c]} {categoryLabel[c]}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {viewMode === "overview" && (
        <>
          {/* Charts */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="card-animated">
              <CardHeader>
                <div className="text-sm font-semibold">任务状态分布</div>
              </CardHeader>
              <CardContent className="h-72">
                <ReactECharts
                  option={pieOption}
                  style={{ height: "100%" }}
                  onEvents={{
                    click: (params: any) => {
                      const s = (params as any)?.data?.status as
                        | RoadmapStatus
                        | undefined;
                      if (s) setStatusFilter(s);
                    },
                  }}
                />
              </CardContent>
            </Card>
            <Card className="card-animated">
              <CardHeader>
                <div className="text-sm font-semibold">
                  伪燃尽图（按 Phase）
                </div>
              </CardHeader>
              <CardContent className="h-72">
                <ReactECharts
                  option={burndownOption}
                  style={{ height: "100%" }}
                  onEvents={{
                    click: (params: any) => {
                      const idx = (params as any)?.dataIndex;
                      const phaseId = computed.phaseRemaining[idx]?.id;
                      if (phaseId) setPhaseFilter(phaseId);
                    },
                  }}
                />
              </CardContent>
            </Card>
          </div>

          {/* Phase list */}
          <div className="space-y-4">
            {phases.map(phase => {
              const phaseTasks = filteredTasks.filter(
                t => t.phaseId === phase.id
              );
              if (!phaseTasks.length) return null;
              const phaseProgress = Math.round(
                phaseTasks.reduce((acc, t) => acc + t.effectiveProgress, 0) /
                  phaseTasks.length
              );
              return (
                <Card key={phase.id} className="card-animated">
                  <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-semibold">
                          {phase.title}
                        </h2>
                        <Badge className={statusClass[phase.status]}>
                          {statusLabel[phase.status]}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-skin-base/75">
                        {phase.goal}
                      </p>
                    </div>
                    <div className="w-full sm:w-64">
                      <div className="flex items-center justify-between text-xs text-skin-base/70">
                        <span>Phase 进度</span>
                        <span>{phaseProgress}%</span>
                      </div>
                      <Progress
                        value={phaseProgress}
                        className="mt-1 h-2.5"
                        indicatorClassName="bg-gradient-to-r from-accent to-sky-400"
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    {phaseTasks.map(task => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onOpen={() => setActiveTaskId(task.id)}
                        onQuickUpdate={patch => updateTask(task.id, patch)}
                      />
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {viewMode === "kanban" && (
        <div className="grid gap-4 md:grid-cols-4">
          {kanbanColumns.map(col => (
            <div
              key={col}
              className="flex min-h-[200px] flex-col gap-3 rounded-2xl border border-skin-line bg-skin-card/70 p-3"
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                const id = e.dataTransfer.getData("text/plain");
                if (id) handleDropToStatus(col, id);
              }}
            >
              <div className="flex items-center justify-between px-1">
                <div className="text-sm font-semibold">
                  {statusEmoji[col]} {statusLabel[col]}
                </div>
                <Badge className={statusClass[col]}>
                  {tasksByStatus[col].length}
                </Badge>
              </div>

              {tasksByStatus[col].map(task => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={e =>
                    e.dataTransfer.setData("text/plain", task.id)
                  }
                  onClick={() => setActiveTaskId(task.id)}
                  className="cursor-grab rounded-xl border border-skin-line bg-skin-card p-3 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md active:cursor-grabbing"
                >
                  <div className="text-sm font-medium">{task.title}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {task.category && (
                      <Badge className={categoryClass[task.category]}>
                        {categoryEmoji[task.category]} {categoryLabel[task.category]}
                      </Badge>
                    )}
                    <Badge className="bg-skin-card-muted text-skin-base/70 border-skin-line">
                      {task.phaseTitle}
                    </Badge>
                  </div>
                  <Progress
                    value={task.effectiveProgress}
                    className="mt-2 h-2"
                    indicatorClassName={
                      task.effectiveStatus === "done"
                        ? "bg-gradient-to-r from-green-400 to-emerald-500"
                        : task.effectiveStatus === "in_progress"
                        ? "bg-gradient-to-r from-blue-400 to-sky-500"
                        : task.effectiveStatus === "blocked"
                        ? "bg-gradient-to-r from-red-400 to-rose-500"
                        : "bg-gradient-to-r from-gray-300 to-gray-400"
                    }
                  />
                </div>
              ))}

              {!tasksByStatus[col].length && (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-skin-line bg-skin-card-muted/30 text-xs text-skin-base/60">
                  拖拽任务到这里～
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTask && (
        <TaskModal
          task={activeTask}
          onClose={() => setActiveTaskId(null)}
          onUpdate={patch => updateTask(activeTask.id, patch)}
        />
      )}

      <NcaaChatWidget roadmapSnapshot={roadmapSnapshot} />
    </div>
  );
}

function TaskCard({
  task,
  onOpen,
  onQuickUpdate,
}: {
  task: FlatTask & { effectiveStatus: RoadmapStatus; effectiveProgress: number };
  onOpen: () => void;
  onQuickUpdate: (patch: TaskOverride) => void;
}) {
  return (
    <div className="rounded-xl border border-skin-line bg-skin-card p-4 card-animated">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="font-medium">{task.title}</div>
            <Badge className={statusClass[task.effectiveStatus]}>
              {statusEmoji[task.effectiveStatus]} {statusLabel[task.effectiveStatus]}
            </Badge>
            {task.category && (
              <Badge className={categoryClass[task.category]}>
                {categoryEmoji[task.category]} {categoryLabel[task.category]}
              </Badge>
            )}
          </div>
          {task.notes && (
            <p className="mt-1 text-sm text-skin-base/70 line-clamp-2">
              {task.notes}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 text-xs">
          {(["todo", "in_progress", "blocked", "done"] as RoadmapStatus[]).map(
            s => (
              <button
                key={s}
                onClick={() => onQuickUpdate({ status: s })}
                className={cn(
                  "rounded-full border px-2 py-1 transition-colors",
                  statusClass[s],
                  task.effectiveStatus === s && "ring-1 ring-accent"
                )}
                title={`标记为${statusLabel[s]}`}
              >
                {statusEmoji[s]}
              </button>
            )
          )}
          <button
            onClick={onOpen}
            className="ml-1 rounded-full border border-skin-line bg-skin-card-muted px-2 py-1 hover:opacity-90"
            title="查看/编辑详情"
          >
            详情
          </button>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] text-skin-base/70">
          <span>任务进度</span>
          <span>{task.effectiveProgress}%</span>
        </div>
        <Progress
          value={task.effectiveProgress}
          className="mt-1 h-2.5"
          indicatorClassName={
            task.effectiveStatus === "done"
              ? "bg-gradient-to-r from-green-400 to-emerald-500"
              : task.effectiveStatus === "in_progress"
              ? "bg-gradient-to-r from-blue-400 to-sky-500"
              : task.effectiveStatus === "blocked"
              ? "bg-gradient-to-r from-red-400 to-rose-500"
              : "bg-gradient-to-r from-gray-300 to-gray-400"
          }
        />
      </div>
    </div>
  );
}

function TaskModal({
  task,
  onClose,
  onUpdate,
}: {
  task: FlatTask & { effectiveStatus: RoadmapStatus; effectiveProgress: number };
  onClose: () => void;
  onUpdate: (patch: TaskOverride) => void;
}) {
  const [localProgress, setLocalProgress] = useState(task.effectiveProgress);

  useEffect(() => setLocalProgress(task.effectiveProgress), [task.id]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-skin-line bg-skin-card p-6 shadow-xl animate-scaleIn"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm text-skin-base/60">{task.phaseTitle}</div>
            <h3 className="text-xl font-semibold">{task.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-skin-line bg-skin-card-muted px-3 py-1 text-xs hover:opacity-90"
          >
            关闭
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <div className="text-xs font-semibold text-skin-base/70 mb-1">
              状态
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(statusLabel) as RoadmapStatus[]).map(s => (
                <button
                  key={s}
                  onClick={() =>
                    onUpdate({
                      status: s,
                      progress: s === "done" ? 100 : undefined,
                    })
                  }
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs transition-colors",
                    statusClass[s],
                    task.effectiveStatus === s && "ring-1 ring-accent"
                  )}
                >
                  {statusEmoji[s]} {statusLabel[s]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-skin-base/70">
              <span>进度</span>
              <span>{localProgress}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={localProgress}
              onChange={e => setLocalProgress(Number(e.target.value))}
              onMouseUp={() => onUpdate({ progress: localProgress })}
              onTouchEnd={() => onUpdate({ progress: localProgress })}
              className="mt-2 w-full accent-[rgb(var(--color-accent))]"
            />
            <Progress
              value={localProgress}
              className="mt-2 h-2.5"
              indicatorClassName="bg-gradient-to-r from-accent to-emerald-400"
            />
          </div>

          {task.notes && (
            <div className="rounded-xl border border-skin-line bg-skin-card-muted/30 p-3 text-sm">
              {task.notes}
            </div>
          )}

          {task.dependsOn?.length && (
            <div className="text-xs text-skin-base/60">
              依赖：{task.dependsOn.join(", ")}
            </div>
          )}

          {task.deliverables?.length && (
            <div>
              <div className="text-xs font-semibold text-skin-base/70 mb-1">
                交付物
              </div>
              <ul className="list-disc pl-5 text-sm text-skin-base/80">
                {task.deliverables.map(d => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
