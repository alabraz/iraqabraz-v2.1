import type {
  ClientJourneyStage,
  CoreServicePillar,
  CorporateExperienceConfig,
  CorporateMethodologyStage,
  FoundingMemberOverride,
  ResolvedFoundingMember,
} from '../types/corporateExperience.ts';
import type { TeamMember } from '../types/platform.ts';

export const APPROVED_FOUNDER_IDS = [
  'tm-muhamad-alabraz',
  'tm-ahmed-alameen',
] as const;

export const OFFICIAL_PORTRAITS: Record<(typeof APPROVED_FOUNDER_IDS)[number], string> = {
  'tm-muhamad-alabraz': '/assets/aistudio/muhamadalabraz_4474b58e.jpg',
  'tm-ahmed-alameen': '/assets/aistudio/ahmedalameen_e04e9215.jpg',
};

export function createDefaultCorporateExperience(): CorporateExperienceConfig {
  return {
    servicesHeadlineAr: 'منظومة الخدمات الأساسية',
    servicesHeadlineEn: 'Core Corporate Services',
    servicesSubtitleAr:
      'أربع ركائز مترابطة تحوّل التحديات الإدارية والمالية والتشغيلية إلى أنظمة عمل واضحة وقابلة للمتابعة.',
    servicesSubtitleEn:
      'Four integrated service pillars turning administrative, financial, and operational challenges into clear, maintainable systems.',
    services: [
      {
        id: 'pillar-admin-engineering',
        number: '01',
        slug: 'administrative-organization',
        intakeCategory: 'administrative',
        titleAr: 'الهندسة الإدارية والتطوير التنظيمي',
        titleEn: 'Administrative Engineering & Organizational Development',
        subtitleAr: 'الهيكل، الصلاحيات، وأدلة الإجراءات التشغيلية',
        subtitleEn: 'Structure, authority matrices, and standard operating procedures',
        summaryAr:
          'نعيد ترتيب بيئة العمل الإدارية عبر بناء هياكل تنظيمية واضحة، وتحديد الصلاحيات والمسؤوليات، وتوثيق الإجراءات التشغيلية والأرشفة الإلكترونية لتقليل التعارض والاعتماد على الأفراد.',
        summaryEn:
          'We organize administrative environments through clear reporting structures, RACI authority matrices, documented SOPs, and indexed digital archiving.',
        problemsSolvedAr: [
          'تداخل الصلاحيات وغياب مرجعية واضحة للقرارات اليومية',
          'بطء الوصول إلى العقود والمراسلات والوثائق التاريخية',
          'اعتماد سير العمل على اجتهادات فردية غير موثقة',
        ],
        problemsSolvedEn: [
          'Overlapping responsibilities and unclear daily decision ownership',
          'Slow retrieval of contracts, correspondence, and institutional files',
          'Informal workflows dependent on individuals rather than systems',
        ],
        deliverablesAr: [
          'الهيكل التنظيمي ومصفوفة الصلاحيات والمسؤوليات',
          'دليل الإجراءات التشغيلية القياسية (SOP)',
          'نظام تصنيف وأرشفة إلكترونية قابل للتطبيق الفوري',
        ],
        deliverablesEn: [
          'Organizational chart and authority matrix',
          'Standard Operating Procedures (SOP) manual',
          'Structured digital archiving taxonomy',
        ],
        executionMethodAr:
          'نبدأ بجرد الواقع الإداري ومقابلة فرق العمل، ثم نعيد تصميم المسارات والنماذج الإدارية ونوثقها مع تهيئة الفريق للتشغيل اليومي.',
        executionMethodEn:
          'We audit existing workflows with operational leads, redesign procedures and forms, and document the framework alongside team onboarding.',
        relatedServiceSlugs: ['financial-accounting-feasibility', 'digital-technology-automation'],
        icon: 'building',
        featured: true,
        displayOrder: 1,
      },
      {
        id: 'pillar-financial-audit',
        number: '02',
        slug: 'financial-accounting-feasibility',
        intakeCategory: 'financial',
        titleAr: 'التدقيق المالي والرقابة والامتثال',
        titleEn: 'Financial Audit, Internal Control & Compliance',
        subtitleAr: 'فحص الدفاتر، ضبط الضوابط الداخلية، وتقليص المخاطر',
        subtitleEn: 'Ledger review, internal controls, and compliance discipline',
        summaryAr:
          'نراجع الدورات المستندية والسجلات المالية ونصمم ضوابط رقابية داخلية واضحة لمطابقة الفواتير والمصاريف والمستخلصات، بما يرفع موثوقية البيانات ويدعم الامتثال المالي.',
        summaryEn:
          'We review financial records and document cycles while establishing practical internal controls for invoices, expenses, and reconciliations.',
        problemsSolvedAr: [
          'ضعف المطابقة بين الصرف الفعلي والمستندات الداعمة',
          'غياب ضوابط اعتماد النفقات والعهد المالية',
          'صعوبة اكتشاف الأخطاء أو الانحرافات قبل إغلاق الفترة',
        ],
        problemsSolvedEn: [
          'Gaps between recorded disbursements and supporting vouchers',
          'Missing approval gates for expenses and petty cash advances',
          'Delayed detection of variances prior to period close',
        ],
        deliverablesAr: [
          'تقرير مراجعة الضوابط الداخلية والفجوات المالية',
          'مصفوفة اعتماد النفقات ودورات المطابقة المستندية',
          'قوائم تدقيق ومراجعة دورية جاهزة للاستخدام',
        ],
        deliverablesEn: [
          'Internal control gap assessment report',
          'Expense approval matrix and reconciliation workflow',
          'Structured periodic audit checklists',
        ],
        executionMethodAr:
          'نفصل بين فحص الواقع وتوثيق الملاحظات وبين صياغة خطة التحسين، لضمان وضوح الأولويات وقابلية تطبيق كل ضابط داخل فريقك.',
        executionMethodEn:
          'We separate diagnostic review findings from remediation design so each recommended control is clear, prioritized, and realistic to enforce.',
        relatedServiceSlugs: ['administrative-organization', 'business-development-strategy'],
        icon: 'shield-check',
        featured: false,
        displayOrder: 2,
      },
      {
        id: 'pillar-automation-databases',
        number: '03',
        slug: 'digital-technology-automation',
        intakeCategory: 'digital',
        titleAr: 'الأتمتة وقواعد البيانات والحلول الرقمية',
        titleEn: 'Automation, Databases & Digital Solutions',
        subtitleAr: 'تحويل العمليات اليدوية إلى أنظمة مترابطة',
        subtitleEn: 'Turning manual workflows into connected digital systems',
        summaryAr:
          'نصمم ونبني قواعد بيانات مهيكلة، ومنصات ويب تشغيلية، ومسارات أتمتة للطلبات والموافقات والتقارير، لتقليل الإدخال المتكرر وربط بيانات الأقسام في مصدر موحد.',
        summaryEn:
          'We architect structured databases, custom web portals, and automated request, approval, and reporting flows connected to one source of truth.',
        problemsSolvedAr: [
          'تشتت البيانات في ملفات Excel منفصلة ومتكررة',
          'استنزاف وقت الفريق في المهام الإدارية المتكررة يدوياً',
          'غياب صلاحيات دقيقة لتتبع التعديلات وحفظ السجلات',
        ],
        problemsSolvedEn: [
          'Fragmented records scattered across disconnected spreadsheets',
          'Hours lost to repetitive manual copying and follow-ups',
          'Lack of access permissions and audit trails across records',
        ],
        deliverablesAr: [
          'قاعدة بيانات علائقية أو نظام عمل مخصص حسب النشاط',
          'مسارات أتمتة للموافقات والإشعارات والتقارير الدورية',
          'توثيق تقني وتشغيلي مع نقل صلاحيات الإدارة كاملة',
        ],
        deliverablesEn: [
          'Structured relational database or bespoke operational portal',
          'Automated approval, notification, and reporting pipelines',
          'Technical documentation and complete admin handover',
        ],
        executionMethodAr:
          'نبدأ بتحليل تدفق البيانات ومتطلبات المستخدمين، ثم نصمم المخطط والواجهات، وبعدها ننفذ ونختبر النظام قبل التسليم والتدريب.',
        executionMethodEn:
          'We map data flows and user roles first, architect the schema and interface, then build, verify, and onboard your team prior to launch.',
        relatedServiceSlugs: ['administrative-organization', 'business-development-strategy'],
        icon: 'database',
        featured: false,
        displayOrder: 3,
      },
      {
        id: 'pillar-reporting-contracts',
        number: '04',
        slug: 'business-development-strategy',
        intakeCategory: 'financial',
        titleAr: 'التقارير المالية وإدارة العقود والمتابعة',
        titleEn: 'Financial Reporting, Contract Management & Tracking',
        subtitleAr: 'رؤية تنفيذية للالتزامات والسيولة وتقدم المشاريع',
        subtitleEn: 'Executive visibility into commitments, cash flow, and milestones',
        summaryAr:
          'نبني نماذج تقارير مالية وتنفيذية واضحة، مع سجل منظم لإدارة العقود والدفعات ومواعيد التجديد والالتزامات التعاقدية، لدعم الإدارة بقرارات مبنية على أرقام موثوقة.',
        summaryEn:
          'We establish reliable financial and executive reporting systems paired with organized contract registers, payment schedules, and renewal tracking.',
        problemsSolvedAr: [
          'صعوبة استخراج موقف مالي موحد ومحدّث للمشاريع والالتزامات',
          'تأخر متابعة مواعيد تجديد العقود والمستحقات الزمنية',
          'عرض تقارير مطولة يصعب على صاحب القرار قراءتها بسرعة',
        ],
        problemsSolvedEn: [
          'Delayed visibility into project margins and open obligations',
          'Missed contract renewal dates, retention releases, or milestones',
          'Dense raw sheets that fail to support rapid executive decisions',
        ],
        deliverablesAr: [
          'لوحات وتقارير مالية وإدارية دورية واضحة',
          'سجل فهرسة ومتابعة العقود والدفعات والضمانات',
          'مؤشرات أداء رئيسية ومقارنات الفعلي بالمخطط',
        ],
        deliverablesEn: [
          'Clear periodic financial and executive reporting dashboards',
          'Indexed register for contracts, billings, and retention terms',
          'KPI definitions and budget-versus-actual variance views',
        ],
        executionMethodAr:
          'نوحّد تعريف المؤشرات ومصادر الأرقام أولاً، ثم نصمم قوالب التقارير وسجل العقود ونربط آلية التحديث الدورية بمواعيد واضحة.',
        executionMethodEn:
          'We align KPI definitions and source data first, build clean report templates and contract registers, and establish recurring update rhythms.',
        relatedServiceSlugs: ['financial-accounting-feasibility', 'digital-technology-automation'],
        icon: 'file-spreadsheet',
        featured: false,
        displayOrder: 4,
      },
    ],
    journeyHeadlineAr: 'رحلة العميل مع الأبرز',
    journeyHeadlineEn: 'Your Journey With ABRAZ',
    journeySubtitleAr:
      'مسار عملي واضح من أربع محطات مترابطة، ينتقل فيه مشروعك من فهم التحدي بدقة إلى تسليم نظام مستدام وقابل للمتابعة.',
    journeySubtitleEn:
      'A clear four-stage engagement path guiding your organization from initial diagnosis to sustainable operational handover.',
    journeyStages: [
      {
        id: 'jrn-01-diagnosis',
        number: '01',
        titleAr: 'التشخيص والاستماع',
        titleEn: 'Listening & Diagnosis',
        summaryAr:
          'نستمع لتفاصيل النشاط، ونراجع السجلات والإجراءات القائمة، ونحدد أسباب التعثر أو الهدر بدقة قبل اقتراح أي أداة أو نظام.',
        summaryEn:
          'We listen to operational realities, inspect current records and processes, and pinpoint root bottlenecks before recommending solutions.',
        focusAr: 'فهم السياق الفعلي وأولويات القرار',
        focusEn: 'Understanding real context and priorities',
        outputsAr: ['ملخص تشخيص الفجوات', 'تحديد الأولويات الحرجة'],
        outputsEn: ['Gap diagnostic brief', 'Priority map'],
        side: 'right',
        displayOrder: 1,
      },
      {
        id: 'jrn-02-structuring',
        number: '02',
        titleAr: 'هيكلة الحل',
        titleEn: 'Solution Architecture',
        summaryAr:
          'نحوّل نتائج التشخيص إلى تصميم عملي يشمل الإجراءات، والضوابط المالية، وهيكلة البيانات، وخطة التنفيذ المرحلية بوضوح كامل.',
        summaryEn:
          'We translate findings into a structured blueprint covering procedures, financial controls, data models, and phased milestones.',
        focusAr: 'تحويل المتطلبات إلى نطاق واضح وقابل للقياس',
        focusEn: 'Shaping clear, measurable scope',
        outputsAr: ['خارطة الطريق ونطاق العمل', 'مخطط النظام والإجراءات'],
        outputsEn: ['Roadmap & scope of work', 'Process & system blueprint'],
        side: 'left',
        displayOrder: 2,
      },
      {
        id: 'jrn-03-execution',
        number: '03',
        titleAr: 'التنفيذ والضبط',
        titleEn: 'Execution & Calibration',
        summaryAr:
          'ننفّذ الحلول خطوة بخطوة مع مراجعة جودة التطبيق والتحقق من دقة البيانات وسلاسة الاستخدام داخل فريقك قبل الاعتماد النهائي.',
        summaryEn:
          'We execute step by step, reviewing implementation quality and calibrating data accuracy and usability with your team prior to handover.',
        focusAr: 'بناء منضبط ومراجعة مستمرة لجودة التطبيق',
        focusEn: 'Disciplined build with quality verification',
        outputsAr: ['أنظمة وأدلة عمل مطبقة', 'نتائج المراجعة والتصحيح'],
        outputsEn: ['Deployed tools & manuals', 'Review & calibration log'],
        side: 'right',
        displayOrder: 3,
      },
      {
        id: 'jrn-04-handover',
        number: '04',
        titleAr: 'التسليم والاستدامة',
        titleEn: 'Handover & Sustainability',
        summaryAr:
          'نسلّم الوثائق والأدلة المرجعية، ونؤهّل الفريق للتشغيل المستقل، مع إمكانية المتابعة الدورية وتطوير الحل كلما نما المشروع.',
        summaryEn:
          'We deliver full documentation, train your team for independent operation, and remain available for structured review and evolution.',
        focusAr: 'تمكين الفريق وضمان استمرارية الأثر',
        focusEn: 'Team enablement and lasting continuity',
        outputsAr: ['حزمة التوثيق والتدريب', 'إطار المتابعة والتحديث'],
        outputsEn: ['Documentation & training pack', 'Follow-up & review framework'],
        side: 'left',
        displayOrder: 4,
      },
    ],
    methodologyHeadlineAr: 'لا نبدأ بالتنفيذ قبل أن نفهم ما يجب تحسينه.',
    methodologyHeadlineEn: 'We do not begin execution before understanding what must improve.',
    methodologyHeadlineHighlightAr: 'نفهم ما يجب تحسينه',
    methodologyHeadlineHighlightEn: 'understanding what must improve',
    methodologySubtitleAr: 'من التحليل إلى الحل، ومن التنفيذ إلى قياس الأثر.',
    methodologySubtitleEn: 'From analysis to solution, and from execution to measurable review.',
    methodologyStages: [
      {
        id: 'cmeth-01-analysis',
        number: '01',
        key: 'analysis',
        track: 'understand',
        labelAr: 'التحليل',
        labelEn: 'Analysis',
        titleAr: 'تحليل الواقع والمشكلات الجذرية',
        titleEn: 'Current-State & Root-Cause Analysis',
        descriptionAr:
          'نجمع المعطيات التشغيلية والمالية والرقمية لنميّز بين الأعراض الظاهرية والمشكلات الهيكلية الحقيقية التي تعيق الأداء.',
        descriptionEn:
          'We examine operational, financial, and digital records to distinguish visible symptoms from structural root causes.',
        keyActionAr: 'فحص العمليات الحالية، مصادر البيانات، ومواضع التكرار أو التأخير.',
        keyActionEn: 'Inspect workflows, data sources, and delay or duplication points.',
        outputAr: 'صورة موثقة للفجوات والأولويات القابلة للمعالجة.',
        outputEn: 'Verified baseline of gaps and actionable priorities.',
        layerDepth: 0,
        displayOrder: 1,
      },
      {
        id: 'cmeth-02-planning',
        number: '02',
        key: 'planning',
        track: 'understand',
        labelAr: 'التخطيط',
        labelEn: 'Planning',
        titleAr: 'تخطيط النطاق وخارطة التنفيذ',
        titleEn: 'Scope & Milestone Planning',
        descriptionAr:
          'نحدد الأهداف القابلة للقياس، وترتيب الأولويات، والموارد المطلوبة، وتوقيت كل مرحلة بما يمنع التشتت أثناء العمل.',
        descriptionEn:
          'We define realistic objectives, sequenced priorities, resource needs, and clear milestone criteria before building.',
        keyActionAr: 'اعتماد نطاق العمل، جدول المراحل، ومعايير قبول كل مخرج.',
        keyActionEn: 'Lock scope boundaries, milestone timeline, and acceptance criteria.',
        outputAr: 'خطة تنفيذ مرحلية واضحة ومحددة المسؤوليات.',
        outputEn: 'Phased execution roadmap with clear accountability.',
        layerDepth: 1,
        displayOrder: 2,
      },
      {
        id: 'cmeth-03-design',
        number: '03',
        key: 'design',
        track: 'design',
        labelAr: 'التصميم',
        labelEn: 'Design',
        titleAr: 'تصميم البنية والإجراءات والأدوات',
        titleEn: 'Architecture, Controls & Workflow Design',
        descriptionAr:
          'نصمم الإجراءات الإدارية، والضوابط المالية، ونموذج البيانات أو الواجهات الرقمية في تصور متكامل قبل بدء التنفيذ الفعلي.',
        descriptionEn:
          'We design administrative workflows, financial controls, and data/UI structures into one coherent blueprint prior to implementation.',
        keyActionAr: 'رسم مسارات الموافقات، هيكلة الجداول، ونماذج التقارير أو الواجهات.',
        keyActionEn: 'Map approval flows, relational tables, and report or screen blueprints.',
        outputAr: 'مخطط حل معتمد وجاهز للتنفيذ والتطبيق.',
        outputEn: 'Approved architecture ready for execution.',
        layerDepth: 2,
        displayOrder: 3,
      },
      {
        id: 'cmeth-04-execution',
        number: '04',
        key: 'execution',
        track: 'execute',
        labelAr: 'التنفيذ',
        labelEn: 'Execution',
        titleAr: 'تطبيق الحل وبناء النظام التشغيلي',
        titleEn: 'Solution Implementation & Rollout',
        descriptionAr:
          'في هذه الطبقة نركّز حصراً على تطبيق التصميم المعتمد وبناء الأدلة أو الأنظمة أو النماذج المالية وتشغيلها ضمن بيئة العمل.',
        descriptionEn:
          'This layer focuses strictly on building and deploying the approved manuals, controls, financial models, or digital systems.',
        keyActionAr: 'إعداد النماذج، تهيئة قواعد البيانات، وتفعيل المسارات التشغيلية.',
        keyActionEn: 'Configure templates, databases, and active operational workflows.',
        outputAr: 'حل تطبيقي مكتمل وجاهز للانتقال إلى طبقة المراجعة.',
        outputEn: 'Completed operational build ready for separate review.',
        layerDepth: 3,
        displayOrder: 4,
      },
      {
        id: 'cmeth-05-review',
        number: '05',
        key: 'review',
        track: 'review',
        labelAr: 'المراجعة',
        labelEn: 'Review',
        titleAr: 'مراجعة جودة التنفيذ والتحقق من الدقة',
        titleEn: 'Execution Quality & Accuracy Review',
        descriptionAr:
          'مسار منفصل عن التنفيذ للتحقق من سلامة المخرجات، ومطابقة التطبيق مع التصميم المعتمد، ورصد أي فجوات أو ملاحظات تشغيلية بدقة.',
        descriptionEn:
          'A distinct stage separate from execution to verify deliverables against the approved blueprint and document any operational gaps.',
        keyActionAr: 'فحص مطابقة الإجراءات والأرقام والصلاحيات واختبار حالات الاستخدام الفعلية.',
        keyActionEn: 'Check procedure accuracy, data consistency, permissions, and live edge cases.',
        outputAr: 'سجل مراجعة واضح يحدد الملاحظات قبل اعتماد التطوير.',
        outputEn: 'Documented review log of verified items and findings.',
        layerDepth: 4,
        displayOrder: 5,
      },
      {
        id: 'cmeth-06-improvement',
        number: '06',
        key: 'improvement',
        track: 'improve',
        labelAr: 'التحسين',
        labelEn: 'Improvement',
        titleAr: 'معالجة الملاحظات وتطوير الأثر',
        titleEn: 'Finding Resolution & Continuous Improvement',
        descriptionAr:
          'مسار مخصص لإغلاق ملاحظات المراجعة وتحويل التغذية الراجعة التشغيلية إلى تحديثات مدروسة ترفع كفاءة الحل مع تطور المشروع.',
        descriptionEn:
          'A dedicated track to resolve review findings and translate real-world usage feedback into measured refinements as the business evolves.',
        keyActionAr: 'معالجة الفجوات المرصودة، تبسيط الخطوات المتكررة، وتحديث الأدلة والأنظمة.',
        keyActionEn: 'Close review items, remove friction points, and update documentation.',
        outputAr: 'نسخة محدثة ومستقرة وموثقة من الحل.',
        outputEn: 'Refined, stabilized, and updated operational framework.',
        layerDepth: 5,
        displayOrder: 6,
      },
    ],
    foundingTeamHeadlineAr: 'الأشخاص خلف الحلول',
    foundingTeamHeadlineEn: 'The People Behind the Solutions',
    foundingTeamSubtitleAr:
      'قيادة مباشرة تجمع بين هندسة الأعمال والتحليل المالي والتحول الرقمي، وبين العمليات وسلاسل التوريد والتدريب التطبيقي.',
    foundingTeamSubtitleEn:
      'Direct leadership combining business systems, financial analysis, and digital transformation with supply chain, operations, and applied training.',
    foundingTeamOverrides: [
      {
        memberId: 'tm-muhamad-alabraz',
        roleLabelAr: 'المؤسس',
        roleLabelEn: 'Founder',
        bioAr:
          'يقود تصميم الحلول الإدارية والمالية والرقمية في الأبرز، مع تركيز عملي على إدارة المشاريع والتحول الرقمي وتحليل البيانات وهندسة أنظمة الأعمال.',
        bioEn:
          'Leads administrative, financial, and digital solution design at ABRAZ, focusing on project management, digital transformation, financial analysis, and business systems.',
        focusAreasAr: [
          'إدارة المشاريع',
          'التحول الرقمي',
          'التحليل المالي',
          'الأنظمة والحلول الإدارية',
        ],
        focusAreasEn: [
          'Project Management',
          'Digital Transformation',
          'Financial Analysis',
          'Systems & Administrative Solutions',
        ],
        officialPhotoUrl: OFFICIAL_PORTRAITS['tm-muhamad-alabraz'],
      },
      {
        memberId: 'tm-ahmed-alameen',
        roleLabelAr: 'العمليات وسلاسل التوريد والتدريب',
        roleLabelEn: 'Operations, Supply Chain & Training',
        bioAr:
          'يتخصص في تنظيم سلاسل التوريد والعمليات التشغيلية والتدريب العملي للفرق، إضافة إلى تطوير الحضور والتسويق عبر منصات التواصل الاجتماعي.',
        bioEn:
          'Specializes in supply chain structuring, operational workflows, and applied team training, alongside social media marketing and digital presence.',
        focusAreasAr: [
          'سلاسل التوريد',
          'التسويق عبر منصات التواصل',
          'العمليات التشغيلية',
          'التدريب العملي',
        ],
        focusAreasEn: [
          'Supply Chain',
          'Social Media Marketing',
          'Operations',
          'Operational Training',
        ],
        officialPhotoUrl: OFFICIAL_PORTRAITS['tm-ahmed-alameen'],
      },
    ],
    finalCta: {
      headlineAr: 'لديك مشروع يحتاج إلى تنظيم أو تطوير؟ لنبدأ من فهم احتياجك.',
      headlineEn: 'Have a project that needs structure or growth? Let us start by understanding your need.',
      subtitleAr: 'تواصل مع الأبرز لمناقشة احتياجات مشروعك وتحديد الحل المناسب.',
      subtitleEn: 'Connect with ABRAZ to discuss your project requirements and identify the right path forward.',
      primaryButtonAr: 'ابدأ مشروعك معنا',
      primaryButtonEn: 'Start Your Project',
      secondaryButtonAr: 'تواصل مع الأبرز',
      secondaryButtonEn: 'Contact ABRAZ',
    },
    updatedAt: '2026-12-27T00:00:00.000Z',
  };
}

function isSafePathOrUrl(value?: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeCorporateExperience(
  raw?: Partial<CorporateExperienceConfig> | null
): CorporateExperienceConfig {
  const defaults = createDefaultCorporateExperience();
  if (!raw || typeof raw !== 'object') return defaults;

  const services: CoreServicePillar[] =
    Array.isArray(raw.services) && raw.services.length > 0
      ? [...raw.services]
          .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
          .slice(0, 4)
          .map((item, idx) => ({
            ...defaults.services[idx],
            ...item,
            number: item.number || String(idx + 1).padStart(2, '0'),
            displayOrder: idx + 1,
          }))
      : defaults.services;

  const journeyStages: ClientJourneyStage[] =
    Array.isArray(raw.journeyStages) && raw.journeyStages.length > 0
      ? [...raw.journeyStages]
          .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
          .slice(0, 4)
          .map((item, idx) => ({
            ...defaults.journeyStages[idx],
            ...item,
            number: item.number || String(idx + 1).padStart(2, '0'),
            side: idx % 2 === 0 ? 'right' : 'left',
            displayOrder: idx + 1,
          }))
      : defaults.journeyStages;

  const methodologyStages: CorporateMethodologyStage[] =
    Array.isArray(raw.methodologyStages) && raw.methodologyStages.length > 0
      ? [...raw.methodologyStages]
          .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
          .slice(0, 6)
          .map((item, idx) => ({
            ...defaults.methodologyStages[idx],
            ...item,
            number: item.number || String(idx + 1).padStart(2, '0'),
            layerDepth: idx,
            displayOrder: idx + 1,
          }))
      : defaults.methodologyStages;

  const foundingTeamOverrides: FoundingMemberOverride[] = APPROVED_FOUNDER_IDS.map((id) => {
    const def = defaults.foundingTeamOverrides.find((o) => o.memberId === id)!;
    const match = Array.isArray(raw.foundingTeamOverrides)
      ? raw.foundingTeamOverrides.find((o) => o.memberId === id)
      : undefined;
    if (!match) return def;
    return {
      ...def,
      ...match,
      memberId: id,
      officialPhotoUrl: isSafePathOrUrl(match.officialPhotoUrl)
        ? match.officialPhotoUrl
        : def.officialPhotoUrl,
    };
  });

  return {
    ...defaults,
    ...raw,
    services,
    journeyStages,
    methodologyStages,
    foundingTeamOverrides,
    finalCta: {
      ...defaults.finalCta,
      ...(raw.finalCta || {}),
    },
    updatedAt: raw.updatedAt || defaults.updatedAt,
  };
}

/**
 * Strictly selects EXACTLY the two approved founding/core leaders:
 * 1) Muhamad Omar Al-Abraz (Founder)
 * 2) Ahmed Al-Ameen (Operations, Supply Chain, Social Media Marketing & Training)
 * Never returns any other team member record.
 */
export function selectFoundingTeamMembers(
  team: TeamMember[] | undefined,
  overrides?: FoundingMemberOverride[]
): ResolvedFoundingMember[] {
  const defaults = createDefaultCorporateExperience().foundingTeamOverrides;
  const safeTeam = Array.isArray(team) ? team : [];

  return APPROVED_FOUNDER_IDS.map((approvedId) => {
    const member = safeTeam.find((m) => m.id === approvedId);
    const override =
      overrides?.find((o) => o.memberId === approvedId) ||
      defaults.find((o) => o.memberId === approvedId)!;

    const isFounder = approvedId === 'tm-muhamad-alabraz';
    const candidatePhoto =
      (isSafePathOrUrl(member?.photoUrl) ? member?.photoUrl : '') ||
      (isSafePathOrUrl(override.officialPhotoUrl) ? override.officialPhotoUrl : '') ||
      OFFICIAL_PORTRAITS[approvedId];

    const linkedIn = member?.socialLinks?.find(
      (s) => s.platform.toLowerCase().includes('linkedin') && isSafePathOrUrl(s.url)
    )?.url;

    return {
      id: approvedId,
      slug: member?.slug || (isFounder ? 'muhamad-omar-al-abraz' : 'ahmed-al-ameen'),
      isFounder,
      nameAr: isFounder ? member?.nameAr || 'محمد عمر الأبرز' : member?.nameAr || 'أحمد الأمين',
      nameEn: isFounder
        ? member?.nameEn || 'Muhamad Omar Al-Abraz'
        : member?.nameEn || 'Ahmed Alameen',
      roleLabelAr: override.roleLabelAr,
      roleLabelEn: override.roleLabelEn,
      bioAr: override.bioAr,
      bioEn: override.bioEn,
      focusAreasAr: override.focusAreasAr,
      focusAreasEn: override.focusAreasEn,
      photoUrl: candidatePhoto,
      monogramAr: isFounder ? 'م.أ' : 'أ.أ',
      monogramEn: isFounder ? 'MA' : 'AA',
      linkedInUrl: linkedIn,
    };
  });
}

/**
 * Computes active step index (0 .. totalSteps - 1) from a normalized scroll progress value (0 .. 1).
 */
export function computeJourneyStepProgress(progress: number, totalSteps = 4): number {
  if (totalSteps <= 1) return 0;
  const clamped = Math.max(0, Math.min(1, progress));
  return Math.min(totalSteps - 1, Math.floor(clamped * totalSteps));
}

/**
 * Builds a validated deep link into the existing /request-service intake page.
 */
export function buildServiceRequestUrl(intakeCategory: string, pillarId?: string): string {
  const allowed = new Set([
    'administrative',
    'financial',
    'digital',
    'consulting',
    'erp_systems',
    'websites',
    'feasibility_studies',
    'design_branding',
    'training',
    'other',
  ]);
  const safeCategory = allowed.has(intakeCategory) ? intakeCategory : 'consulting';
  const params = new URLSearchParams({ service: safeCategory });
  if (pillarId) params.set('pillar', pillarId);
  return `/request-service?${params.toString()}`;
}

/**
 * Verifies the signature ABRAZ methodology rule:
 * Execution, Review, and Improvement exist as 3 distinct governance tracks.
 */
export function validateMethodologyTrackSeparation(
  stages: CorporateMethodologyStage[]
): boolean {
  const exec = stages.find((s) => s.key === 'execution');
  const review = stages.find((s) => s.key === 'review');
  const improve = stages.find((s) => s.key === 'improvement');
  if (!exec || !review || !improve) return false;
  return new Set([exec.track, review.track, improve.track]).size === 3;
}
