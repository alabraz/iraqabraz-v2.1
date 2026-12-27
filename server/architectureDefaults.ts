import type {
  ArticleRecord,
  ContentCategoryRecord,
  DigitalProductRecord,
  MethodologyStage,
  ServiceItem,
  StrategicServiceCategory,
} from '../src/types/platform.ts';

export function createDefaultServiceCategories(): StrategicServiceCategory[] {
  return [
    {
      id: 'scat-erp',
      slug: 'business_systems_erp',
      nameAr: 'أنظمة الأعمال و ERP',
      nameEn: 'Business Systems & ERP',
      descriptionAr: 'بناء وتشغيل أنظمة تخطيط موارد المؤسسات والحسابات والمخزون والصلاحيات.',
      descriptionEn: 'Unified ERP, accounting, inventory, and role-governed operational systems.',
      icon: 'Server',
      displayOrder: 1,
      isActive: true,
    },
    {
      id: 'scat-crm',
      slug: 'crm_customer_management',
      nameAr: 'إدارة العملاء و CRM',
      nameEn: 'CRM & Customer Management',
      descriptionAr: 'تنظيم مسار العملاء والطلبات والمتابعة الدورية وتقارير المبيعات.',
      descriptionEn: 'Structured customer lifecycle, lead intake, and service tracking pipelines.',
      icon: 'UserCheck',
      displayOrder: 2,
      isActive: true,
    },
    {
      id: 'scat-auto',
      slug: 'workflow_automation',
      nameAr: 'أتمتة سير العمل',
      nameEn: 'Workflow Automation',
      descriptionAr: 'تحويل الإجراءات المتكررة إلى مسارات رقمية موثقة وسريعة.',
      descriptionEn: 'Eliminating manual repetition through automated approvals and data flows.',
      icon: 'Workflow',
      displayOrder: 3,
      isActive: true,
    },
    {
      id: 'scat-web',
      slug: 'web_app_development',
      nameAr: 'تطوير المواقع والتطبيقات',
      nameEn: 'Web & Application Development',
      descriptionAr: 'مواقع مؤسسية وتطبيقات ويب مخصصة عالية الأداء متوافقة مع الهواتف.',
      descriptionEn: 'High-performance corporate platforms and custom web applications.',
      icon: 'Globe',
      displayOrder: 4,
      isActive: true,
    },
    {
      id: 'scat-dx',
      slug: 'digital_transformation',
      nameAr: 'التحول الرقمي',
      nameEn: 'Digital Transformation',
      descriptionAr: 'الانتقال التدريجي من الملفات المبعثرة إلى بيئة عمل رقمية متكاملة.',
      descriptionEn: 'End-to-end operational digitization and modern workplace architecture.',
      icon: 'Cpu',
      displayOrder: 5,
      isActive: true,
    },
    {
      id: 'scat-fin',
      slug: 'financial_admin_consulting',
      nameAr: 'الاستشارات المالية والإدارية',
      nameEn: 'Financial & Administrative Consulting',
      descriptionAr: 'هيكلة الإجراءات (SOPs)، المحاسبة الإدارية، ودراسات الجدوى الاقتصادية.',
      descriptionEn: 'SOP governance, financial architecture, and investment-grade feasibility studies.',
      icon: 'ClipboardCheck',
      displayOrder: 6,
      isActive: true,
    },
    {
      id: 'scat-bi',
      slug: 'business_analysis_reporting',
      nameAr: 'تحليل الأعمال والتقارير',
      nameEn: 'Business Analysis & Reporting',
      descriptionAr: 'لوحات مؤشرات الأداء، النماذج المالية، وتقارير اتخاذ القرار.',
      descriptionEn: 'Executive KPI dashboards, analytical models, and decision reporting.',
      icon: 'BarChart3',
      displayOrder: 7,
      isActive: true,
    },
    {
      id: 'scat-train',
      slug: 'training_digital_products',
      nameAr: 'التدريب والمنتجات الرقمية',
      nameEn: 'Training & Digital Products',
      descriptionAr: 'برامج تطبيقية وحقائب تدريبية وكتيبات عملية للفرق والشركات.',
      descriptionEn: 'Applied workshops, executive booklets, and deployable templates.',
      icon: 'GraduationCap',
      displayOrder: 8,
      isActive: true,
    },
  ];
}

export function createDefaultMethodologyStages(): MethodologyStage[] {
  const now = new Date().toISOString();
  const base: Array<Omit<MethodologyStage, 'previousStageId' | 'nextStageId' | 'updatedAt'>> = [
    {
      id: 'stg-01-discovery',
      stageNumber: '01',
      slug: 'discovery',
      titleAr: 'الاستكشاف وفهم النشاط',
      titleEn: 'Discovery',
      descriptionAr: 'نبدأ بجلسات استكشافية لفهم طبيعة نشاطك التجاري، أهدافك الاستراتيجية، والتحديات اليومية التي تواجه فريقك.',
      descriptionEn: 'We open with structured discovery sessions to map your business model, objectives, and operational bottlenecks.',
      goalAr: 'بناء صورة واضحة ومشتركة للواقع الحالي والفرص القابلة للتحقيق.',
      goalEn: 'Establish a shared baseline of current reality and measurable goals.',
      activitiesAr: ['جلسات مقابلة مع أصحاب القرار', 'رسم خريطة أصحاب المصلحة', 'حصر الأنظمة والملفات القائمة'],
      activitiesEn: ['Stakeholder discovery interviews', 'Current tools & document inventory', 'Strategic objective alignment'],
      inputsAr: ['نبذة عن المؤسسة', 'الأهداف التجارية الأولية', 'نماذج الملفات الحالية'],
      inputsEn: ['Organization overview', 'High-level business goals', 'Sample operational records'],
      deliverables: [
        { id: 'del-01-a', titleAr: 'ملخص الاستكشاف الأولي', titleEn: 'Discovery Brief', descriptionAr: 'وثيقة تجمع التحديات والأولويات.', descriptionEn: 'Consolidated findings and priority map.' },
        { id: 'del-01-b', titleAr: 'مصفوفة أصحاب المصلحة', titleEn: 'Stakeholder Matrix', descriptionAr: 'تحديد الأدوار ونطاق التأثير.', descriptionEn: 'Roles and decision owners.' },
      ],
      linkedDocuments: [],
      estimatedDurationAr: 'أسبوع واحد',
      estimatedDurationEn: '1 week',
      icon: 'Compass',
      displayOrder: 1,
      status: 'published',
    },
    {
      id: 'stg-02-analysis',
      stageNumber: '02',
      slug: 'business-analysis',
      titleAr: 'تحليل الأعمال والبيانات',
      titleEn: 'Business Analysis',
      descriptionAr: 'نحلل تدفق العمليات الإدارية والمالية، ومصادر البيانات، والفجوات التشغيلية بدقة مهنية.',
      descriptionEn: 'Deep analysis of administrative workflows, financial flows, data sources, and compliance gaps.',
      goalAr: 'تحديد المتطلبات الوظيفية وغير الوظيفية ومصادر البيانات الموحدة.',
      goalEn: 'Define clear functional requirements and a single source of truth.',
      activitiesAr: ['تحليل العمليات الحالية (As-Is)', 'توثيق متطلبات البيانات والحوكمة', 'تحديد مخاطر التكرار والضياع'],
      activitiesEn: ['As-Is process modeling', 'Data & governance requirements', 'Gap and risk identification'],
      inputsAr: ['ملخص الاستكشاف', 'مقابلات الفرق التشغيلية', 'التقارير الحالية'],
      inputsEn: ['Discovery Brief', 'Operational team walkthroughs', 'Existing reports & sheets'],
      deliverables: [
        { id: 'del-02-a', titleAr: 'وثيقة تحليل المتطلبات (BRD)', titleEn: 'Business Requirements Doc', descriptionAr: 'تفصيل كامل للمتطلبات.', descriptionEn: 'Full functional specification.' },
        { id: 'del-02-b', titleAr: 'خريطة تدفق البيانات', titleEn: 'Data Flow Blueprint', descriptionAr: 'علاقات الجداول ومصادر الحقيقة.', descriptionEn: 'Entities and truth sources.' },
      ],
      linkedDocuments: [],
      estimatedDurationAr: '1 – 2 أسبوع',
      estimatedDurationEn: '1–2 weeks',
      icon: 'BarChart3',
      displayOrder: 2,
      status: 'published',
    },
    {
      id: 'stg-03-strategy',
      stageNumber: '03',
      slug: 'strategy-planning',
      titleAr: 'الاستراتيجية والتخطيط',
      titleEn: 'Strategy & Planning',
      descriptionAr: 'نضع الحلول المقترحة، خارطة الطريق المرحلية، نطاق العمل، ومعايير القبول والقياس.',
      descriptionEn: 'Translating analysis into a phased roadmap, clear scope definition, and measurable KPIs.',
      goalAr: 'اعتماد خطة تنفيذ متوازنة تمنع التشتت وتضمن تسليماً واضحاً.',
      goalEn: 'Lock an actionable, phased execution roadmap before engineering starts.',
      activitiesAr: ['تحديد أولويات التنفيذ', 'جدولة المراحل والمخرجات', 'اعتماد مؤشرات النجاح والميزانية'],
      activitiesEn: ['Scope prioritization', 'Milestone & release scheduling', 'Acceptance criteria & governance'],
      inputsAr: ['وثيقة المتطلبات BRD', 'الأولويات التنفيذية'],
      inputsEn: ['Approved BRD', 'Executive priorities'],
      deliverables: [
        { id: 'del-03-a', titleAr: 'خارطة الطريق التنفيذية', titleEn: 'Execution Roadmap', descriptionAr: 'جدول زمني مرحلي واضح.', descriptionEn: 'Phased milestone schedule.' },
        { id: 'del-03-b', titleAr: 'نطاق العمل المعتمد (SOW)', titleEn: 'Scope of Work', descriptionAr: 'التزامات ومخرجات كل مرحلة.', descriptionEn: 'Signed deliverable boundaries.' },
      ],
      linkedDocuments: [],
      estimatedDurationAr: 'أسبوع واحد',
      estimatedDurationEn: '1 week',
      icon: 'Map',
      displayOrder: 3,
      status: 'published',
    },
    {
      id: 'stg-04-design',
      stageNumber: '04',
      slug: 'design-architecture',
      titleAr: 'التصميم والمعمارية التقنية',
      titleEn: 'Design & Architecture',
      descriptionAr: 'نصمم تجربة المستخدم (UI/UX)، نظام الهوية، ومخطط قاعدة البيانات والعلاقات الأمنية.',
      descriptionEn: 'Designing intuitive UX systems alongside normalized database schemas, APIs, and security rules.',
      goalAr: 'تجهيز مخطط بصري وتقني متماسك قبل كتابة سطر برمجي واحد.',
      goalEn: 'Validate experience and technical architecture prior to build.',
      activitiesAr: ['تصميم نماذج الواجهات ونظام الألوان', 'تصميم مخطط PostgreSQL وRLS', 'هيكلة واجهات API'],
      activitiesEn: ['UI/UX system & prototypes', 'Normalized DB & RLS schema design', 'API contract specification'],
      inputsAr: ['خارطة الطريق', 'الهوية البصرية للجهة'],
      inputsEn: ['Execution roadmap', 'Brand guidelines'],
      deliverables: [
        { id: 'del-04-a', titleAr: 'مخطط قاعدة البيانات والعلاقات', titleEn: 'Database Architecture', descriptionAr: 'جداول وعلاقات وسياسات أمان.', descriptionEn: 'Normalized ERD & RLS policies.' },
        { id: 'del-04-b', titleAr: 'نظام الواجهات التفاعلية', titleEn: 'Interactive UI Blueprint', descriptionAr: 'تصميم متوافق مع الحاسوب والهاتف.', descriptionEn: 'Desktop & mobile responsive spec.' },
      ],
      linkedDocuments: [],
      estimatedDurationAr: '1 – 2 أسبوع',
      estimatedDurationEn: '1–2 weeks',
      icon: 'Layers',
      displayOrder: 4,
      status: 'published',
    },
    {
      id: 'stg-05-development',
      stageNumber: '05',
      slug: 'development-implementation',
      titleAr: 'التطوير والتنفيذ والربط',
      titleEn: 'Development & Implementation',
      descriptionAr: 'نحوّل المخططات إلى أنظمة وواجهات مترابطة مع ربط آمن لقواعد البيانات والخدمات.',
      descriptionEn: 'Iterative full-stack implementation connecting UI, business logic, APIs, storage, and security.',
      goalAr: 'بناء منصة قابلة للتوسع وسهلة الصيانة وفق أفضل المعايير الهندسية.',
      goalEn: 'Deliver clean, modular, type-safe production code.',
      activitiesAr: ['تطوير الواجهات ولوحة الإدارة', 'بناء مسارات API وطبقة التحقق', 'ربط التخزين والمصادقة'],
      activitiesEn: ['Frontend & CMS implementation', 'Validated API & RBAC layer', 'Storage & auth integration'],
      inputsAr: ['المخطط التقني المعتمد', 'محتوى وأصول الجهة'],
      inputsEn: ['Approved architecture', 'Brand & content assets'],
      deliverables: [
        { id: 'del-05-a', titleAr: 'النظام التشغيلي المتكامل', titleEn: 'Integrated System Build', descriptionAr: 'نسخة عاملة متصلة بقاعدة البيانات.', descriptionEn: 'Connected working platform.' },
        { id: 'del-05-b', titleAr: 'لوحة الإدارة الموحدة', titleEn: 'Unified Admin Console', descriptionAr: 'إدارة كاملة للمحتوى والبيانات.', descriptionEn: 'CMS & governance tooling.' },
      ],
      linkedDocuments: [],
      estimatedDurationAr: '3 – 6 أسابيع',
      estimatedDurationEn: '3–6 weeks',
      icon: 'Boxes',
      displayOrder: 5,
      status: 'published',
    },
    {
      id: 'stg-06-qa',
      stageNumber: '06',
      slug: 'quality-assurance',
      titleAr: 'ضمان الجودة والأمان',
      titleEn: 'Quality Assurance',
      descriptionAr: 'نختبر سلامة العلاقات، صلاحيات الوصول، سرعة الأداء، وتجربة المستخدم عبر مختلف الشاشات.',
      descriptionEn: 'Automated testing, security audits, RLS checks, and responsive QA across desktop and mobile.',
      goalAr: 'ضمان خلو النظام من الأخطاء الحرجة أو الثغرات قبل الإطلاق.',
      goalEn: 'Verify correctness, security, and performance before go-live.',
      activitiesAr: ['اختبارات الوحدة والتكامل', 'فحص سياسات الصلاحيات والأمان', 'مراجعة الأداء وSEO'],
      activitiesEn: ['Unit & integration test suite', 'Security & RBAC verification', 'Performance & SEO audit'],
      inputsAr: ['النسخة التشغيلية المرشحة'],
      inputsEn: ['Release candidate build'],
      deliverables: [
        { id: 'del-06-a', titleAr: 'تقرير فحص الجودة والأمان', titleEn: 'QA & Security Report', descriptionAr: 'نتائج الاختبارات والتحقق.', descriptionEn: 'Verified pass results & audit notes.' },
      ],
      linkedDocuments: [],
      estimatedDurationAr: 'أسبوع واحد',
      estimatedDurationEn: '1 week',
      icon: 'ShieldCheck',
      displayOrder: 6,
      status: 'published',
    },
    {
      id: 'stg-07-deployment',
      stageNumber: '07',
      slug: 'deployment-delivery',
      titleAr: 'الإطلاق والتسليم والتوثيق',
      titleEn: 'Deployment & Delivery',
      descriptionAr: 'ننشر المنصة بأمان مع توثيق كامل وتدريب الفريق على الإدارة والتشغيل اليومي.',
      descriptionEn: 'Controlled production release with documentation, handover checklists, and team onboarding.',
      goalAr: 'تمكين الجهة من تشغيل النظام بثقة واستقلالية كاملة.',
      goalEn: 'Empower the client team for confident independent operations.',
      activitiesAr: ['النشر على بيئة الإنتاج', 'تحديث خرائط الموقع وSEO', 'جلسات التدريب والتسليم'],
      activitiesEn: ['Production deployment', 'Sitemap & DNS/SSL verification', 'Team onboarding & handover'],
      inputsAr: ['تقرير قبول الجودة'],
      inputsEn: ['QA sign-off'],
      deliverables: [
        { id: 'del-07-a', titleAr: 'دليل الاستخدام والتشغيل', titleEn: 'Operations Handover Pack', descriptionAr: 'توثيق المسارات والصلاحيات.', descriptionEn: 'Runbooks & admin guides.' },
      ],
      linkedDocuments: [],
      estimatedDurationAr: '3 – 5 أيام',
      estimatedDurationEn: '3–5 days',
      icon: 'Rocket',
      displayOrder: 7,
      status: 'published',
    },
    {
      id: 'stg-08-improvement',
      stageNumber: '08',
      slug: 'continuous-improvement',
      titleAr: 'التحسين والنمو المستمر',
      titleEn: 'Continuous Improvement',
      descriptionAr: 'نرافقك بعد الإطلاق بمراقبة الأداء، تحديثات الأمان، وتطوير المزايا الجديدة وفق نمو الأعمال.',
      descriptionEn: 'Post-launch monitoring, iterative feature evolution, and governance audits aligned with growth.',
      goalAr: 'تحويل النظام إلى أصل رقمي حي ينمو ويتكيف مع متغيرات السوق.',
      goalEn: 'Keep the platform fast, secure, and aligned with evolving strategy.',
      activitiesAr: ['مراجعة مؤشرات الأداء والجودة', 'التحديثات الأمنية الدورية', 'توسعة الوحدات والتقارير'],
      activitiesEn: ['KPI & data quality reviews', 'Security & dependency patching', 'Incremental capability rollout'],
      inputsAr: ['ملاحظات المستخدمين', 'بيانات التشغيل الفعلية'],
      inputsEn: ['User feedback', 'Live operational metrics'],
      deliverables: [
        { id: 'del-08-a', titleAr: 'تقارير التحسين الدورية', titleEn: 'Optimization Reviews', descriptionAr: 'توصيات تطوير مبنية على البيانات.', descriptionEn: 'Evidence-based roadmap updates.' },
      ],
      linkedDocuments: [],
      estimatedDurationAr: 'مستمر حسب الاتفاق',
      estimatedDurationEn: 'Ongoing retainer',
      icon: 'TrendingUp',
      displayOrder: 8,
      status: 'published',
    },
  ];

  return base.map((stage, idx) => ({
    ...stage,
    previousStageId: idx > 0 ? base[idx - 1].id : null,
    nextStageId: idx < base.length - 1 ? base[idx + 1].id : null,
    updatedAt: now,
  }));
}

export function createDefaultContentCategories(): ContentCategoryRecord[] {
  return [
    {
      id: 'ccat-dx',
      slug: 'digital-transformation',
      nameAr: 'التحول الرقمي',
      nameEn: 'Digital Transformation',
      descriptionAr: 'مقالات وأدلة عملية حول رقمنة الشركات والمؤسسات.',
      descriptionEn: 'Practical guides on digitizing operations.',
      displayOrder: 1,
      isActive: true,
    },
    {
      id: 'ccat-sys',
      slug: 'business-systems',
      nameAr: 'أنظمة الأعمال و ERP',
      nameEn: 'Business Systems & ERP',
      descriptionAr: 'مقارنات وهندسة الأنظمة التشغيلية والمحاسبية.',
      descriptionEn: 'Operational and financial systems architecture.',
      displayOrder: 2,
      isActive: true,
    },
    {
      id: 'ccat-fin',
      slug: 'financial-governance',
      nameAr: 'الحوكمة المالية والإدارية',
      nameEn: 'Financial & Admin Governance',
      descriptionAr: 'الضوابط المالية وهيكلة الإجراءات القياسية.',
      descriptionEn: 'Internal controls, SOPs, and decision analytics.',
      displayOrder: 3,
      isActive: true,
    },
  ];
}

export function createDefaultArticles(): ArticleRecord[] {
  const now = '2026-12-20T00:00:00.000Z';
  return [
    {
      id: 'art-data-architecture-guide',
      slug: 'why-normalized-data-architecture-matters',
      categorySlug: 'business-systems',
      titleAr: 'لماذا تفشل المواقع الإدارية عند غياب معمارية بيانات مترابطة؟',
      titleEn: 'Why Business Platforms Break Without Normalized Data Architecture',
      excerptAr: 'دليل عملي لربط العملاء والمشاريع والخدمات ومنهجية العمل في مصدر حقيقة واحد يمنع التكرار وتضارب المعلومات.',
      excerptEn: 'A practical overview of linking clients, projects, services, and methodology in a single source of truth.',
      contentAr:
        'تبدأ معظم الشركات بملفات متفرقة وصفحات ثابتة تكرر نفس المعلومة في أكثر من مكان. ومع نمو الأعمال تظهر ثلاث مشكلات حرجة: تضارب التواريخ والأسماء، صعوبة تحديث حالة المشاريع، وضعف الثقة في الأرقام المعروضة.\n\nالحل المستدام يبدأ من هندسة نموذج بيانات علائقي واضح يفصل بين:\n1. طبقة العرض (Presentation Layer)\n2. طبقة منطق الأعمال والتحقق (Validation & Business Logic)\n3. طبقة الوصول إلى البيانات (Data Access Layer)\n\nعندما يكون لكل عميل ومشروع وخدمة سجل مستقل مرتبط بعلاقات صحيحة، يمكن تحديث المعلومة مرة واحدة لتنعكس تلقائياً في الموقع ولوحة الإدارة وخريطة الموقع.',
      contentEn:
        'Many organizations start with static pages and disconnected spreadsheets that duplicate the same facts across screens. As operations scale, inconsistencies multiply: outdated client details, conflicting numbers, and broken references.\n\nA resilient digital platform separates presentation, business validation, and relational data access so each client, service, project, and methodology stage lives in a single authoritative record.',
      coverImageUrl: '/assets/systems-erp.jpg',
      tags: ['Data Architecture', 'ERP', 'Governance'],
      readingTimeMinutes: 4,
      status: 'published',
      publishedAt: now,
      seoTitleAr: 'أهمية معمارية البيانات المترابطة لمنصات الأعمال | الأبرز',
      seoTitleEn: 'Normalized Data Architecture for Business Platforms | ABRAZ',
      seoDescriptionAr: 'كيف تبني منصة أعمال مترابطة تمنع تكرار البيانات وتضارب المعلومات.',
      seoDescriptionEn: 'Learn how relational architecture prevents data duplication in enterprise platforms.',
      revisions: [{ id: 'rev-1', actor: 'system', summary: 'Initial published guide', savedAt: now }],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'art-from-strategy-to-execution',
      slug: 'from-strategy-to-execution-methodology',
      categorySlug: 'digital-transformation',
      titleAr: 'من الاستراتيجية إلى التنفيذ: المراحل الثماني لبناء حل رقمي ناجح',
      titleEn: 'From Strategy to Execution: 8 Stages for Reliable Digital Delivery',
      excerptAr: 'كيف تقلل مخاطر مشاريع التحول الرقمي عبر فصل مراحل الاستكشاف والتحليل والتصميم عن التطوير والإطلاق.',
      excerptEn: 'Reducing digital transformation risk by separating discovery, analysis, and architecture from build and launch.',
      contentAr:
        'يتسرع كثيرون بالانتقال مباشرة من فكرة أولية إلى البرمجة، مما يؤدي إلى إعادة العمل وتضخم التكلفة.\n\nتعتمد الأبرز منهجية واضحة من ثماني مراحل مترابطة تبدأ بالاستكشاف وتحليل الأعمال، ثم التخطيط والتصميم المعماري، وبعدها التطوير وضمان الجودة والإطلاق والتحسين المستمر. كل مرحلة تمتلك مدخلات ومخرجات محددة قابلة للقياس قبل الانتقال إلى المرحلة التي تليها.',
      contentEn:
        'Jumping straight from an idea into code often causes expensive rework. ABRAZ runs an 8-stage delivery lifecycle—Discovery, Business Analysis, Strategy & Planning, Design & Architecture, Development, Quality Assurance, Deployment, and Continuous Improvement—with explicit inputs and deliverables at every gate.',
      coverImageUrl: '/assets/hero-abraz.jpg',
      tags: ['Methodology', 'Digital Transformation'],
      readingTimeMinutes: 3,
      status: 'published',
      publishedAt: now,
      seoTitleAr: 'منهجية الأبرز في تنفيذ المشاريع الرقمية | الأبرز',
      seoTitleEn: 'ABRAZ 8-Stage Execution Methodology | ABRAZ',
      seoDescriptionAr: 'استعراض عملي للمراحل الثماني لتحويل الاستراتيجية إلى نظام رقمي فعلي.',
      seoDescriptionEn: 'Practical breakdown of the 8-stage methodology from strategy to launch.',
      revisions: [{ id: 'rev-1', actor: 'system', summary: 'Initial published article', savedAt: now }],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultDigitalProducts(): DigitalProductRecord[] {
  const now = '2026-12-20T00:00:00.000Z';
  return [
    {
      id: 'dprod-sop-kit',
      slug: 'enterprise-sop-governance-toolkit',
      category: 'toolkit',
      titleAr: 'حقيبة هيكلة الإجراءات القياسية (SOP Toolkit)',
      titleEn: 'Enterprise SOP Governance Toolkit',
      shortDescAr: 'قوالب عملية جاهزة لتوثيق الإجراءات الإدارية ومسارات الاعتماد داخل الشركات.',
      shortDescEn: 'Ready-to-use templates to document operational procedures and approval workflows.',
      descriptionAr: 'مجموعة منظمة من قوالب توثيق الإجراءات التشغيلية القياسية (SOP) تساعد الشركات والمكاتب على ضبط المسؤوليات وتقليل الأخطاء اليومية.',
      descriptionEn: 'Structured templates enabling SMEs and offices to formalize roles, approval gates, and repeatable operations.',
      featuresAr: ['قالب دليل إجراءات موحد', 'نموذج مصفوفة الصلاحيات', 'قائمة تدقيق الجودة الداخلية'],
      featuresEn: ['Standard SOP template', 'Responsibility matrix', 'Internal QA checklist'],
      format: 'PDF / XLSX',
      priceUSD: null,
      priceIQD: null,
      coverImageUrl: '/assets/hero-abraz.jpg',
      downloadUrl: '/library',
      isPublicDownload: true,
      status: 'published',
      displayOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

const SERVICE_STRATEGIC_MAP: Record<string, string> = {
  'srv-admin': 'financial_admin_consulting',
  'srv-finance': 'financial_admin_consulting',
  'srv-digital': 'web_app_development',
  'srv-bizdev': 'business_analysis_reporting',
  'srv-design': 'digital_transformation',
  'srv-training': 'training_digital_products',
};

const SERVICE_ENRICHMENTS: Record<
  string,
  Pick<
    ServiceItem,
    | 'businessProblemsAr'
    | 'businessProblemsEn'
    | 'proposedSolutionsAr'
    | 'proposedSolutionsEn'
    | 'targetAudienceAr'
    | 'targetAudienceEn'
    | 'requirementsAr'
    | 'requirementsEn'
    | 'technologies'
    | 'faqs'
    | 'implementationStageIds'
  >
> = {
  'srv-admin': {
    businessProblemsAr: ['تداخل الصلاحيات وغياب مرجع موحد للإجراءات', 'صعوبة الوصول إلى الوثائق والعقود القديمة'],
    businessProblemsEn: ['Unclear role ownership and missing SOPs', 'Slow retrieval of historical contracts and records'],
    proposedSolutionsAr: ['بناء دليل إجراءات قياسي (SOP) قابل للتطبيق', 'تصميم أرشيف رقمي مفهرس ومصنف بالصلاحيات'],
    proposedSolutionsEn: ['Practical SOP governance manual', 'Role-indexed digital archive taxonomy'],
    targetAudienceAr: ['الشركات المتوسطة والصغيرة', 'المكاتب الهندسية والقانونية', 'المؤسسات المتنامية'],
    targetAudienceEn: ['Growing SMEs', 'Consulting & law offices', 'Multi-branch organizations'],
    requirementsAr: ['توفير هيكل الأقسام الحالي', 'تسمية منسق داخلي للمقابلات'],
    requirementsEn: ['Current org chart overview', 'Assigned internal point of contact'],
    technologies: ['Digital Archiving', 'SOP Governance', 'Workflow Design'],
    implementationStageIds: ['stg-01-discovery', 'stg-02-analysis', 'stg-04-design', 'stg-07-deployment'],
    faqs: [
      { id: 'faq-adm-1', questionAr: 'هل يتم تدريب الفريق على الأرشيف الجديد؟', questionEn: 'Is team onboarding included?', answerAr: 'نعم، تتضمن الخدمة جلسة تدريب وتسليم دليل استخدام مبسط.', answerEn: 'Yes, handover includes a practical onboarding session and guide.' },
    ],
  },
  'srv-finance': {
    businessProblemsAr: ['غياب رؤية واضحة للتدفقات النقدية والربحية', 'اتخاذ قرارات استثمارية بدون نماذج حساسية ومخاطر'],
    businessProblemsEn: ['Limited visibility into cash flow and unit margins', 'Investment decisions made without modeled risk analysis'],
    proposedSolutionsAr: ['نماذج مالية ديناميكية ولوحات موازنة', 'دراسات جدوى اقتصادية متكاملة'],
    proposedSolutionsEn: ['Dynamic financial models and budget trackers', 'Comprehensive feasibility studies'],
    targetAudienceAr: ['رواد الأعمال والمستثمرون', 'الشركات الصناعية والتجارية', 'المشاريع الجديدة'],
    targetAudienceEn: ['Founders & investors', 'Commercial & industrial firms', 'New ventures'],
    requirementsAr: ['البيانات المالية أو التقديرات الأولية', 'نطاق المشروع المستهدف'],
    requirementsEn: ['Historical or projected financials', 'Target project parameters'],
    technologies: ['Financial Modeling', 'Excel Systems', 'KPI Reporting'],
    implementationStageIds: ['stg-01-discovery', 'stg-02-analysis', 'stg-03-strategy', 'stg-07-deployment'],
    faqs: [
      { id: 'faq-fin-1', questionAr: 'هل النموذج المالي قابل للتعديل مستقبلاً؟', questionEn: 'Can we update assumptions later?', answerAr: 'نعم، نبني النماذج بمدخلات ديناميكية واضحة تسهل التحديث.', answerEn: 'Yes, all models separate assumptions from calculations for easy updates.' },
    ],
  },
  'srv-digital': {
    businessProblemsAr: ['الاعتماد على جداول منفصلة وتكرار الإدخال يدوياً', 'موقع قديم لا يعكس هوية الشركة ولا يرتبط بلوحة إدارة'],
    businessProblemsEn: ['Disconnected spreadsheets and manual data entry', 'Outdated website lacking structured CMS or mobile UX'],
    proposedSolutionsAr: ['منصات ويب وأنظمة ERP/CRM مترابطة', 'لوحة إدارة موحدة مع حوكمة وصلاحيات'],
    proposedSolutionsEn: ['Connected web platforms and custom ERP/CRM systems', 'Unified CMS with RBAC and audit logging'],
    targetAudienceAr: ['الشركات والمؤسسات الساعية للتحول الرقمي', 'الجهات التي تحتاج أنظمة تشغيلية مخصصة'],
    targetAudienceEn: ['Organizations undergoing digital transformation', 'Teams needing bespoke internal tools'],
    requirementsAr: ['وصف مختصر للأهداف والعمليات', 'الأصول البصرية إن توفرت'],
    requirementsEn: ['Brief overview of target workflows', 'Brand assets if available'],
    technologies: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Supabase'],
    implementationStageIds: ['stg-01-discovery', 'stg-02-analysis', 'stg-03-strategy', 'stg-04-design', 'stg-05-development', 'stg-06-qa', 'stg-07-deployment', 'stg-08-improvement'],
    faqs: [
      { id: 'faq-dig-1', questionAr: 'هل أتمكن من تعديل المحتوى بنفسي بعد التسليم؟', questionEn: 'Can our team manage content after launch?', answerAr: 'نعم، جميع المنصات تأتي بلوحة إدارة ديناميكية كاملة.', answerEn: 'Yes, every build includes a full database-backed admin panel.' },
    ],
  },
};

export function enrichServiceRecord(srv: ServiceItem, allServiceIds: Set<string>): ServiceItem {
  const enrich = SERVICE_ENRICHMENTS[srv.id];
  // Repair known legacy broken reference 'srv-dev' -> 'srv-digital' non-destructively
  const cleanedRelated = Array.from(
    new Set(
      (srv.relatedServiceIds || []).map((id) => (id === 'srv-dev' && allServiceIds.has('srv-digital') ? 'srv-digital' : id))
    )
  ).filter((id) => id !== srv.id);

  return {
    ...srv,
    strategicCategoryId: srv.strategicCategoryId || SERVICE_STRATEGIC_MAP[srv.id] || srv.category,
    publicationStatus: srv.publicationStatus || (srv.isVisible ? 'published' : 'draft'),
    relatedServiceIds: cleanedRelated,
    businessProblemsAr: srv.businessProblemsAr?.length ? srv.businessProblemsAr : enrich?.businessProblemsAr || [],
    businessProblemsEn: srv.businessProblemsEn?.length ? srv.businessProblemsEn : enrich?.businessProblemsEn || [],
    proposedSolutionsAr: srv.proposedSolutionsAr?.length ? srv.proposedSolutionsAr : enrich?.proposedSolutionsAr || [],
    proposedSolutionsEn: srv.proposedSolutionsEn?.length ? srv.proposedSolutionsEn : enrich?.proposedSolutionsEn || [],
    targetAudienceAr: srv.targetAudienceAr?.length ? srv.targetAudienceAr : enrich?.targetAudienceAr || [],
    targetAudienceEn: srv.targetAudienceEn?.length ? srv.targetAudienceEn : enrich?.targetAudienceEn || [],
    requirementsAr: srv.requirementsAr?.length ? srv.requirementsAr : enrich?.requirementsAr || [],
    requirementsEn: srv.requirementsEn?.length ? srv.requirementsEn : enrich?.requirementsEn || [],
    technologies: srv.technologies?.length ? srv.technologies : enrich?.technologies || [],
    implementationStageIds: srv.implementationStageIds?.length
      ? srv.implementationStageIds
      : enrich?.implementationStageIds || [],
    faqs: srv.faqs?.length ? srv.faqs : enrich?.faqs || [],
    seoTitleAr: srv.seoTitleAr || `${srv.titleAr} | الأبرز ABRAZ`,
    seoTitleEn: srv.seoTitleEn || `${srv.titleEn} | ABRAZ`,
    seoDescriptionAr: srv.seoDescriptionAr || srv.shortDescAr,
    seoDescriptionEn: srv.seoDescriptionEn || srv.shortDescEn,
    updatedAt: srv.updatedAt || new Date().toISOString(),
  };
}
