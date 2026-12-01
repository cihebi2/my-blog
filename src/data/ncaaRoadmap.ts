export type RoadmapStatus = "done" | "in_progress" | "todo" | "blocked";

export type RoadmapTask = {
  id: string;
  title: string;
  status: RoadmapStatus;
  progress?: number; // 0-100 for partial tasks
  category?: "data" | "baseline" | "pretrain" | "adapt" | "downstream" | "writing" | "opensource";
  /** 1=高优先级 2=中 3=低 */
  priority?: 1 | 2 | 3;
  /** 目标截止日期（YYYY-MM-DD），用于到期提醒 */
  due?: string;
  /** 你自定义的提醒/下一步提示 */
  reminder?: string;
  /** 预计耗时（天），用于排序“现在就能做” */
  estimateDays?: number;
  notes?: string;
  deliverables?: string[];
  dependsOn?: string[];
};

export type RoadmapPhase = {
  id: string;
  title: string;
  goal: string;
  status: RoadmapStatus;
  progress: number; // 0-100 phase estimate
  tasks: RoadmapTask[];
};

export const ncaaRoadmap: {
  projectTitle: string;
  finalGoal: string;
  lastUpdated: string;
  phases: RoadmapPhase[];
} = {
  projectTitle: "ncAA 性质预测与双教师蒸馏框架",
  finalGoal:
    "以 NeurIPS/ICLR 级别标准完成课题、开源复现材料，并投稿发表。",
  lastUpdated: "2025-12-12",
  phases: [
    {
      id: "p0",
      title: "Phase 0：数据与基线体系",
      goal:
        "完成 ncAA 数据清洗/配对/拆分与特征工程，建立可复现的全基线对照与统计检验。",
      status: "in_progress",
      progress: 40,
      tasks: [
        {
          id: "p0-1",
          title: "整理原始数据与标签来源清单",
          status: "todo",
          category: "data",
          priority: 1,
          estimateDays: 2,
          reminder: "先把所有原始表/字段/来源/单位整理成一页清单。",
          deliverables: ["data/eval 数据清单", "来源与许可说明"],
        },
        {
          id: "p0-2",
          title: "标签修复与质检（fix_labels / validate_split）",
          status: "todo",
          category: "data",
          priority: 1,
          estimateDays: 4,
          reminder: "完成修复后立即冻结 split，避免泄漏与分布漂移。",
          deliverables: ["修复脚本", "缺失/异常报告", "可复现 split"],
        },
        {
          id: "p0-3",
          title: "序列↔SMILES 配对语料构建",
          status: "todo",
          category: "data",
          priority: 1,
          estimateDays: 3,
          reminder: "统一 canonical 流程并记录配对失败原因/比例。",
          deliverables: ["paired_canonical.csv", "配对失败统计与过滤规则"],
        },
        {
          id: "p0-4",
          title: "ncAA 知识/修饰词典结构化特征",
          status: "todo",
          category: "data",
          priority: 1,
          estimateDays: 5,
          reminder: "抽取修饰类别/官能团/实验环境，形成 ncaa_master_table。",
          deliverables: ["ncaa_master_table", "修饰词典 v1"],
        },
        {
          id: "p0-5",
          title: "基线模型训练与评估（RF/XGB/MLP/ChemBERTa/GNN）",
          status: "todo",
          category: "baseline",
          priority: 1,
          estimateDays: 7,
          reminder: "跑齐所有基线并输出显著性检验主表/消融表。",
          deliverables: [
            "train_baselines.py",
            "evaluate_baselines.py",
            "metrics + 显著性检验",
          ],
        },
        {
          id: "p0-6",
          title: "Phase 0 数据/基线文档化",
          status: "todo",
          category: "writing",
          priority: 2,
          estimateDays: 2,
          reminder: "把 Phase0 的数据流程与基线结果固化成可审稿文档。",
          deliverables: ["docs/data_report.md", "docs/baseline_report.md"],
        },
      ],
    },
    {
      id: "p1",
      title: "Phase 1：双教师蒸馏预训练",
      goal:
        "构建 Dual-Modality Student，融合蛋白与分子教师知识，形成通用表征。",
      status: "done",
      progress: 100,
      tasks: [
        {
          id: "p1-1",
          title: "学生模型与双教师蒸馏损失实现",
          status: "done",
          category: "pretrain",
        },
        {
          id: "p1-2",
          title: "V3 七条实验链路训练与对比",
          status: "done",
          category: "pretrain",
          notes:
            "训练日志显示 protein Spearman ~0.924–0.928，CKA ~0.60；已选定 pure_distill 为主模型。",
        },
        {
          id: "p1-3",
          title: "Phase 1 结论/推荐 checkpoint 固化",
          status: "done",
          category: "writing",
          deliverables: ["final.pt/best.pt 归档", "phase1_report.md"],
        },
      ],
    },
    {
      id: "p2",
      title: "Phase 2：ncAA 适配与多模态特征增强",
      goal:
        "将预训练表征迁移到 ncAA 特定任务，补充结构化特征并做对比学习增强。",
      status: "todo",
      progress: 0,
      tasks: [
        {
          id: "p2-1",
          title: "多模态特征流水线与对比学习增强",
          status: "todo",
          category: "adapt",
          priority: 2,
          estimateDays: 5,
          deliverables: ["feature_pipeline.py", "demo_feature_extraction.py"],
          dependsOn: ["p1-1", "p0-3", "p0-4"],
        },
        {
          id: "p2-2",
          title: "ncaa_master_table 字段定义与质检规范",
          status: "todo",
          category: "data",
          priority: 2,
          estimateDays: 2,
          deliverables: ["ncaa_plan.md", "interface_spec.md"],
          dependsOn: ["p0-4"],
        },
        {
          id: "p2-3",
          title: "ncAA dataloader + 适配训练配置",
          status: "todo",
          category: "adapt",
          priority: 2,
          estimateDays: 3,
          deliverables: ["ncaa_dataloader.py", "phase2_adapt.yaml"],
          dependsOn: ["p1-3", "p0-2"],
        },
      ],
    },
    {
      id: "p3",
      title: "Phase 3：下游任务与全链路评测",
      goal:
        "在渗透性/亲和力/CPP 等下游任务上验证提升，完成鲁棒性、消融与解释。",
      status: "todo",
      progress: 0,
      tasks: [
        {
          id: "p3-1",
          title: "下游任务定义与数据划分冻结",
          status: "todo",
          category: "downstream",
          priority: 2,
          estimateDays: 2,
          deliverables: ["task_spec.md", "frozen_splits/"],
          dependsOn: ["p0-2"],
        },
        {
          id: "p3-2",
          title: "迁移训练：预训练 vs 不预训练 vs 传统特征",
          status: "todo",
          category: "downstream",
          priority: 2,
          estimateDays: 6,
          deliverables: ["downstream_results/", "stat_tests/"],
          dependsOn: ["p2-3", "p0-5"],
        },
        {
          id: "p3-3",
          title: "鲁棒性测试（小样本/噪声/跨域）",
          status: "todo",
          category: "downstream",
          priority: 2,
          estimateDays: 3,
          deliverables: ["robustness_report.md"],
        },
        {
          id: "p3-4",
          title: "可解释性分析（关键修饰/官能团贡献）",
          status: "todo",
          category: "downstream",
          priority: 2,
          estimateDays: 3,
          deliverables: ["interpretability_figures/", "case_studies.md"],
        },
        {
          id: "p3-5",
          title: "全文对照实验与消融表格定稿",
          status: "todo",
          category: "writing",
          priority: 2,
          estimateDays: 2,
          deliverables: ["main_tables.tex", "ablation_tables.tex"],
        },
      ],
    },
    {
      id: "pub",
      title: "论文与开源交付",
      goal: "将全链路结果组织成可投稿论文与可复现开源包。",
      status: "todo",
      progress: 0,
      tasks: [
        {
          id: "pub-1",
          title: "论文大纲与故事线（动机→方法→实验→结论）",
          status: "todo",
          category: "writing",
          priority: 2,
          estimateDays: 2,
          deliverables: ["paper_outline.md"],
        },
        {
          id: "pub-2",
          title: "图表与可视化（pipeline、性能、消融、解释）",
          status: "todo",
          category: "writing",
          priority: 2,
          estimateDays: 3,
          deliverables: ["figures/"],
          dependsOn: ["p3-5"],
        },
        {
          id: "pub-3",
          title: "写作与反复审稿修订",
          status: "todo",
          category: "writing",
          priority: 3,
          estimateDays: 10,
          deliverables: ["paper_draft_v1.pdf", "paper_final.pdf"],
        },
        {
          id: "pub-4",
          title: "开源整理：代码/数据/训练脚本/说明",
          status: "todo",
          category: "opensource",
          priority: 2,
          estimateDays: 3,
          deliverables: ["github repo release", "reproducibility checklist"],
          dependsOn: ["p0-6", "p1-3", "p3-5"],
        },
        {
          id: "pub-5",
          title: "投稿准备与提交（选会、格式、匿名）",
          status: "todo",
          category: "writing",
          priority: 3,
          estimateDays: 2,
          deliverables: ["submission package"],
        },
      ],
    },
  ],
};
