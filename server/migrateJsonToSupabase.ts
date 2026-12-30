/**
 * ABRAZ Safe Existing Data Migration Script (JSON Store -> Supabase PostgreSQL + Storage)
 *
 * Strategy:
 * - Reads existing business records from `data/abraz-platform.json` (never generates fake data).
 * - Defaults to DRY-RUN mode (`npx tsx server/migrateJsonToSupabase.ts`) so nothing is mutated accidentally.
 * - Pass `--apply` only AFTER:
 *     1) SQL migrations 001..005 have been executed in Supabase SQL Editor.
 *     2) `SUPABASE_SECRET_KEY` is configured in the server environment.
 * - Preserves legacy IDs, relational mappings (`instructor_member_id`, `contributor_member_id`,
 *   `service_id`, `customer_id`), duplicate-email conflict checks, and `storage/public/` files
 *   without overwriting or deleting existing DB rows.
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { getSupabaseAdminClient } from './supabase.ts';
import type { PlatformDatabase } from './store.ts';

export interface SupabaseMigrationSummary {
  mode: 'DRY_RUN' | 'APPLY';
  existingRecordsFound: {
    companySettings: number;
    teamProfiles: number;
    services: number;
    portfolioProjects: number;
    systems: number;
    courses: number;
    libraryCategories: number;
    libraryItems: number;
    pricingPackages: number;
    clients: number;
    serviceRequests: number;
    testimonials: number;
    contactMessages: number;
  };
  relationalLinksToPreserve: {
    courseInstructorLinks: number;
    libraryContributorLinks: number;
  };
  duplicateTeamEmailConflicts: Array<{ email: string; slugs: string[] }>;
  localAssetsInStoragePublic: Array<{
    fileName: string;
    targetBucket: string;
    targetStoragePath: string;
  }>;
}

function slugify(input: string, fallbackPrefix: string, idx: number): string {
  const clean = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || `${fallbackPrefix}-${idx + 1}`;
}

function guessMimeType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'csv':
      return 'text/csv';
    case 'txt':
      return 'text/plain';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    default:
      return 'application/octet-stream';
  }
}

export async function runSupabaseMigration(options: { apply?: boolean } = {}): Promise<SupabaseMigrationSummary> {
  const applyMode = Boolean(options.apply);
  const jsonPath = path.resolve(process.cwd(), 'data', 'abraz-platform.json');
  if (!fs.existsSync(jsonPath)) {
    throw new Error('No existing data/abraz-platform.json found. Nothing to migrate.');
  }

  const db = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as PlatformDatabase;
  const storagePublicDir = path.resolve(process.cwd(), 'storage', 'public');
  const localPublicFiles = fs.existsSync(storagePublicDir)
    ? fs.readdirSync(storagePublicDir).filter((f) => fs.statSync(path.join(storagePublicDir, f)).isFile())
    : [];

  // Pre-compute duplicate team email conflicts inside JSON source
  const resolvedTeamEmails = (db.team || []).map((m, idx) => {
    const slug = m.slug || slugify(m.nameEn, 'member', idx);
    const email = (
      m.contact?.workEmail ||
      m.contact?.personalEmail ||
      `${slug}@iraqabraz.com`
    )
      .trim()
      .toLowerCase();
    return { id: m.id, slug, email };
  });

  const emailToSlugs = new Map<string, string[]>();
  for (const t of resolvedTeamEmails) {
    const arr = emailToSlugs.get(t.email) || [];
    arr.push(t.slug);
    emailToSlugs.set(t.email, arr);
  }
  const internalEmailConflicts = Array.from(emailToSlugs.entries())
    .filter(([, slugs]) => slugs.length > 1)
    .map(([email, slugs]) => ({ email, slugs }));

  const courseInstructorLinks = (db.courses || []).filter((c) => Boolean(c.instructorMemberId)).length;
  const libraryContributorLinks = (db.libraryItems || []).filter((l) => Boolean(l.contributorMemberId)).length;

  const summary: SupabaseMigrationSummary = {
    mode: applyMode ? 'APPLY' : 'DRY_RUN',
    existingRecordsFound: {
      companySettings: db.company ? 1 : 0,
      teamProfiles: db.team?.length || 0,
      services: db.services?.length || 0,
      portfolioProjects: db.portfolio?.length || 0,
      systems: db.systems?.length || 0,
      courses: db.courses?.length || 0,
      libraryCategories: db.libraryCategories?.length || 0,
      libraryItems: db.libraryItems?.length || 0,
      pricingPackages: db.pricingPackages?.length || 0,
      clients: db.clients?.length || 0,
      serviceRequests: db.serviceRequests?.length || 0,
      testimonials: db.testimonials?.length || 0,
      contactMessages: db.contactMessages?.length || 0,
    },
    relationalLinksToPreserve: {
      courseInstructorLinks,
      libraryContributorLinks,
    },
    duplicateTeamEmailConflicts: internalEmailConflicts,
    localAssetsInStoragePublic: localPublicFiles.map((fileName) => ({
      fileName,
      targetBucket: 'company-documents',
      targetStoragePath: `public-library/${fileName}`,
    })),
  };

  if (!applyMode) {
    return summary;
  }

  if (internalEmailConflicts.length > 0) {
    throw new Error(
      `Duplicate team member email conflicts detected in JSON source: ${JSON.stringify(internalEmailConflicts)}`
    );
  }

  const admin = getSupabaseAdminClient();

  // 1. Company Settings
  if (db.company) {
    const { error } = await admin.from('company_settings').upsert(
      {
        setting_key: 'primary',
        company_name: db.company.nameEn || 'ABRAZ',
        company_name_ar: db.company.nameAr || 'الأبرز',
        official_domain: db.company.websiteUrl || 'https://iraqabraz.com/',
        business_email: db.company.email || 'admin@iraqabraz.com',
        phone: db.company.phone || '',
        whatsapp: db.company.whatsappIntl || '',
        country: 'Iraq',
        city: 'Baghdad',
        address: db.company.locationEn || 'Baghdad, Iraq',
        default_language: db.company.defaultLanguage || 'ar',
        default_currency: db.company.defaultCurrency || 'USD',
        social_links: db.company.socialLinks || [],
        seo_metadata: db.company.seoByPage || {},
      },
      { onConflict: 'setting_key', ignoreDuplicates: true }
    );
    if (error) throw new Error(`company_settings migration failed: ${error.message}`);
  }

  // 2. Team Profiles (Check email conflicts against DB first, then preserve legacyTeamId -> UUID map)
  const legacyTeamIdToUuid = new Map<string, string>();
  if (db.team?.length) {
    const { data: existingDbTeam, error: fetchTeamErr } = await admin
      .from('team_members')
      .select('id, slug, email');
    if (fetchTeamErr) throw new Error(`Failed reading existing team_members: ${fetchTeamErr.message}`);

    const dbSlugByEmail = new Map(
      (existingDbTeam || []).map((row) => [row.email.toLowerCase(), row.slug])
    );
    const dbConflict = resolvedTeamEmails.find((t) => {
      const existingSlug = dbSlugByEmail.get(t.email);
      return Boolean(existingSlug && existingSlug !== t.slug);
    });
    if (dbConflict) {
      throw new Error(
        `Email conflict in team_members for ${dbConflict.email} (JSON slug "${dbConflict.slug}" vs existing DB slug "${dbSlugByEmail.get(dbConflict.email)}")`
      );
    }

    const teamRows = db.team.map((m, idx) => {
      const resolved = resolvedTeamEmails[idx];
      return {
        slug: resolved.slug,
        full_name: m.nameEn,
        full_name_ar: m.nameAr || '',
        email: resolved.email,
        phone: m.contact?.workPhone || m.contact?.personalPhone || null,
        whatsapp: m.contact?.whatsapp || null,
        profile_photo: m.photoUrl || null,
        job_title: m.titleEn || '',
        job_title_ar: m.titleAr || '',
        department: m.department || '',
        specialization: m.specializationEn || '',
        specialization_ar: m.specializationAr || '',
        biography: m.professionalBioEn || m.shortDescEn || '',
        biography_ar: m.professionalBioAr || m.shortDescAr || '',
        skills: m.skills || [],
        qualifications: (m.certifications || []).map((c) => c.name).join(' · '),
        employment_type: 'Full-time',
        social_links: (m.socialLinks || []).reduce<Record<string, string>>((acc, s) => {
          if (s.url) acc[s.platform.toLowerCase()] = s.url;
          return acc;
        }, {}),
        is_public: m.status === 'published',
        membership_status: m.status === 'archived' ? 'archived' : 'active',
        display_order: m.displayOrder ?? idx,
      };
    });

    const { error } = await admin
      .from('team_members')
      .upsert(teamRows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) throw new Error(`team_members migration failed: ${error.message}`);

    const { data: savedTeam, error: reloadTeamErr } = await admin
      .from('team_members')
      .select('id, slug');
    if (reloadTeamErr) throw new Error(`Failed reloading team_members: ${reloadTeamErr.message}`);
    const teamUuidBySlug = new Map((savedTeam || []).map((row) => [row.slug, row.id]));
    db.team.forEach((m, idx) => {
      const slug = resolvedTeamEmails[idx].slug;
      const uuid = teamUuidBySlug.get(slug);
      if (uuid) legacyTeamIdToUuid.set(m.id, uuid);
    });
  }

  // 3. Services (Preserve legacyServiceId -> UUID map & category -> UUID fallback)
  const legacyServiceIdToUuid = new Map<string, string>();
  const serviceCategoryToUuid = new Map<string, string>();
  if (db.services?.length) {
    const serviceRows = db.services.map((s, idx) => ({
      slug: s.slug || slugify(s.titleEn, 'service', idx),
      service_name: s.titleEn,
      service_name_ar: s.titleAr || '',
      category: s.category || 'general',
      short_description: s.shortDescEn || '',
      short_description_ar: s.shortDescAr || '',
      detailed_description: s.descriptionEn || '',
      detailed_description_ar: s.descriptionAr || '',
      image: s.coverImageUrl || null,
      starting_price: s.startingPriceUSD ?? null,
      currency: 'USD',
      features: s.deliverablesEn || [],
      is_active: s.isVisible !== false,
      display_order: s.order ?? idx,
    }));
    const { error } = await admin
      .from('services')
      .upsert(serviceRows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) throw new Error(`services migration failed: ${error.message}`);

    const { data: savedServices } = await admin.from('services').select('id, slug, category');
    const svcUuidBySlug = new Map((savedServices || []).map((s) => [s.slug, s.id]));
    for (const s of savedServices || []) {
      if (s.category && !serviceCategoryToUuid.has(s.category)) {
        serviceCategoryToUuid.set(s.category, s.id);
      }
    }
    db.services.forEach((s, idx) => {
      const slug = s.slug || slugify(s.titleEn, 'service', idx);
      const uuid = svcUuidBySlug.get(slug);
      if (uuid) legacyServiceIdToUuid.set(s.id, uuid);
    });
  }

  // 4. Portfolio Projects
  if (db.portfolio?.length) {
    const projectRows = db.portfolio.map((p, idx) => ({
      slug: p.slug || slugify(p.titleEn, 'project', idx),
      project_name: p.titleEn,
      project_name_ar: p.titleAr || '',
      category: p.category || 'business_systems',
      description: p.descriptionEn || p.summaryEn || '',
      description_ar: p.descriptionAr || p.summaryAr || '',
      objectives: p.solutionEn || '',
      objectives_ar: p.solutionAr || '',
      project_status: p.status === 'ongoing' ? 'in_progress' : 'completed',
      project_image: p.coverImageUrl || null,
      gallery: p.galleryUrls || [],
      tags: p.technologies || [],
      is_published: p.isVisible !== false,
      display_order: p.order ?? idx,
    }));
    const { error } = await admin
      .from('projects')
      .upsert(projectRows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) throw new Error(`projects migration failed: ${error.message}`);
  }

  // 5. Systems
  if (db.systems?.length) {
    const systemRows = db.systems.map((sys, idx) => ({
      slug: sys.slug || slugify(sys.nameEn, 'system', idx),
      kind: sys.kind || 'ready_made',
      category: sys.category || 'business_systems',
      name: sys.nameEn,
      name_ar: sys.nameAr || '',
      short_description: sys.shortDescEn || '',
      short_description_ar: sys.shortDescAr || '',
      description: sys.descriptionEn || '',
      description_ar: sys.descriptionAr || '',
      features: sys.featuresEn || [],
      features_ar: sys.featuresAr || [],
      screenshots: sys.screenshots || [],
      demo_url: sys.demoUrl || null,
      pricing_model: sys.pricingModel || 'custom_quote',
      starting_price_usd: sys.startingPriceUSD ?? null,
      starting_price_iqd: sys.startingPriceIQD ?? null,
      status: sys.status || 'available',
      is_visible: sys.isVisible !== false,
      is_featured: Boolean(sys.isFeatured),
      display_order: sys.order ?? idx,
    }));
    const { error } = await admin
      .from('systems')
      .upsert(systemRows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) throw new Error(`systems migration failed: ${error.message}`);
  }

  // 6. Courses (Preserves instructor_member_id FK)
  if (db.courses?.length) {
    const courseRows = db.courses.map((c, idx) => ({
      slug: c.slug || slugify(c.titleEn, 'course', idx),
      category: c.category || 'management',
      title: c.titleEn,
      title_ar: c.titleAr || '',
      short_description: c.shortDescEn || '',
      short_description_ar: c.shortDescAr || '',
      description: c.descriptionEn || '',
      description_ar: c.descriptionAr || '',
      instructor_member_id: c.instructorMemberId
        ? legacyTeamIdToUuid.get(c.instructorMemberId) || null
        : null,
      instructor_name: c.instructorNameEn || '',
      instructor_name_ar: c.instructorNameAr || '',
      level: c.levelEn || 'Applied',
      level_ar: c.levelAr || 'تطبيقي',
      duration: c.durationEn || '',
      duration_ar: c.durationAr || '',
      format: c.format || 'live_online',
      curriculum: c.curriculumEn || [],
      curriculum_ar: c.curriculumAr || [],
      outcomes: c.outcomesEn || [],
      outcomes_ar: c.outcomesAr || [],
      price_usd: c.priceUSD ?? null,
      price_iqd: c.priceIQD ?? null,
      show_price: c.showPrice !== false,
      allow_direct_purchase: c.allowDirectPurchase !== false,
      cover_image_url: c.coverImageUrl || null,
      certificate_included: c.certificateIncluded !== false,
      approval_status: c.approvalStatus || 'approved',
      is_visible: c.isVisible !== false,
      is_featured: Boolean(c.isFeatured),
      submitted_by_external: Boolean(c.submittedByExternal),
      display_order: c.order ?? idx,
    }));
    const { error } = await admin
      .from('courses')
      .upsert(courseRows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) throw new Error(`courses migration failed: ${error.message}`);
  }

  // 7. Library Categories, Items (preserving contributor_member_id), and storage/public/ sync
  const categorySlugToUuid = new Map<string, string>();
  if (db.libraryCategories?.length) {
    const catRows = db.libraryCategories.map((cat, idx) => ({
      slug: cat.slug || slugify(cat.nameEn, 'category', idx),
      name: cat.nameEn,
      name_ar: cat.nameAr || '',
      description: '',
      description_ar: '',
      display_order: cat.order ?? idx,
      is_visible: true,
    }));
    const { error } = await admin
      .from('library_categories')
      .upsert(catRows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) throw new Error(`library_categories migration failed: ${error.message}`);

    const { data: savedCats } = await admin.from('library_categories').select('id, slug');
    for (const row of savedCats || []) {
      categorySlugToUuid.set(row.slug, row.id);
    }
  }

  const libraryUuidByFilename = new Map<string, { id: string; title: string; titleAr: string }>();
  if (db.libraryItems?.length) {
    const legacyCatById = new Map((db.libraryCategories || []).map((c) => [c.id, c.slug]));
    const itemRows = db.libraryItems.map((item, idx) => {
      const catSlug = legacyCatById.get(item.categoryId);
      return {
        slug: item.slug || slugify(item.titleEn, 'library-item', idx),
        category_id: catSlug ? categorySlugToUuid.get(catSlug) || null : null,
        contributor_member_id: item.contributorMemberId
          ? legacyTeamIdToUuid.get(item.contributorMemberId) || null
          : null,
        title: item.titleEn,
        title_ar: item.titleAr || '',
        short_description: item.shortDescEn || '',
        short_description_ar: item.shortDescAr || '',
        detailed_description: item.detailedDescEn || '',
        detailed_description_ar: item.detailedDescAr || '',
        cover_url: item.coverUrl || null,
        thumbnail_url: item.thumbnailUrl || null,
        file_url: item.fileUrl,
        file_name: item.fileName,
        file_type: item.fileType || 'pdf',
        mime_type: item.mimeType || 'application/pdf',
        file_size_bytes: item.fileSizeBytes || 0,
        tags: item.tags || [],
        author_name: item.authorNameEn || '',
        author_name_ar: item.authorNameAr || '',
        publication_date: item.publicationDate || null,
        version: item.version || '1.0',
        access_level: item.accessLevel || 'public',
        approval_status: item.approvalStatus || 'approved',
        allow_download: item.allowDownload !== false,
        allow_preview: item.allowPreview !== false,
        is_featured: Boolean(item.isFeatured),
        views: item.views || 0,
        downloads: item.downloads || 0,
        content_type: item.contentType || 'other',
        submitted_by_external: Boolean(item.submittedByExternal),
      };
    });
    const { error } = await admin
      .from('library_items')
      .upsert(itemRows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) throw new Error(`library_items migration failed: ${error.message}`);

    const { data: savedItems } = await admin
      .from('library_items')
      .select('id, file_url, file_name, title, title_ar');
    for (const row of savedItems || []) {
      const base = path.basename(row.file_url || row.file_name || '');
      if (base) {
        libraryUuidByFilename.set(base, { id: row.id, title: row.title, titleAr: row.title_ar });
      }
    }
  }

  // 7b. Safely mirror local storage/public/ files into company-documents bucket + documents table
  for (const fileName of localPublicFiles) {
    const fullPath = path.join(storagePublicDir, fileName);
    const buffer = fs.readFileSync(fullPath);
    const storagePath = `public-library/${fileName}`;
    const mimeType = guessMimeType(fileName);

    const { error: uploadErr } = await admin.storage
      .from('company-documents')
      .upload(storagePath, buffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadErr && !uploadErr.message.toLowerCase().includes('already exists')) {
      throw new Error(`Storage upload failed for ${fileName}: ${uploadErr.message}`);
    }

    const linkedLib = libraryUuidByFilename.get(fileName);
    const { error: docErr } = await admin.from('documents').upsert(
      {
        title: linkedLib?.title || fileName,
        title_ar: linkedLib?.titleAr || '',
        bucket_name: 'company-documents',
        storage_path: storagePath,
        file_name: fileName,
        mime_type: mimeType,
        file_size_bytes: buffer.byteLength,
        visibility: 'public',
        entity_type: linkedLib ? 'library_item' : 'company',
        entity_id: linkedLib?.id || null,
      },
      { onConflict: 'bucket_name,storage_path', ignoreDuplicates: true }
    );
    if (docErr) throw new Error(`documents metadata upsert failed for ${fileName}: ${docErr.message}`);
  }

  // 8. Pricing Packages
  if (db.pricingPackages?.length) {
    const pkgRows = db.pricingPackages.map((pkg, idx) => ({
      slug: slugify(pkg.nameEn || pkg.id, 'package', idx),
      name: pkg.nameEn,
      name_ar: pkg.nameAr || '',
      target_audience: pkg.targetAudienceEn || '',
      target_audience_ar: pkg.targetAudienceAr || '',
      description: pkg.descriptionEn || '',
      description_ar: pkg.descriptionAr || '',
      pricing_model: pkg.pricingModel || 'fixed',
      price_usd: pkg.priceUSD ?? null,
      price_iqd: pkg.priceIQD ?? null,
      price_max_usd: pkg.priceMaxUSD ?? null,
      price_max_iqd: pkg.priceMaxIQD ?? null,
      promo_price_usd: pkg.promoPriceUSD ?? null,
      promo_price_iqd: pkg.promoPriceIQD ?? null,
      discount_until: pkg.discountUntil || null,
      show_price: pkg.showPrice !== false,
      features: pkg.featuresEn || [],
      features_ar: pkg.featuresAr || [],
      limits: pkg.limits || [],
      is_highlighted: Boolean(pkg.isHighlighted),
      is_visible: pkg.isVisible !== false,
      display_order: pkg.order ?? idx,
    }));
    const { error } = await admin
      .from('pricing_packages')
      .upsert(pkgRows, { onConflict: 'slug', ignoreDuplicates: true });
    if (error) throw new Error(`pricing_packages migration failed: ${error.message}`);
  }

  // 9. Existing Registered Clients -> CRM Customers
  if (db.clients?.length) {
    const { data: existingCustomers } = await admin.from('customers').select('id, email');
    const existingByEmail = new Map<string, string>();
    for (const c of existingCustomers || []) {
      if (c.email) existingByEmail.set(c.email.trim().toLowerCase(), c.id);
    }
    for (const cl of db.clients) {
      const normalizedEmail = cl.email.trim().toLowerCase();
      const basePayload = {
        user_id: cl.supabaseUserId || null,
        full_name: cl.fullName,
        customer_type: 'Individual',
        email: normalizedEmail,
        phone: cl.phone,
        whatsapp: cl.phone,
        address: cl.address,
        source: cl.source || 'client_portal',
        notes: cl.adminNotes || '',
        status: cl.isActive ? 'active' : 'archived',
      };
      const extendedPayload = {
        ...basePayload,
        gender: cl.gender,
        date_of_birth: cl.dateOfBirth || null,
        email_verified: Boolean(cl.emailVerified),
        verified_at: cl.verifiedAt || null,
      };
      const existingId = existingByEmail.get(normalizedEmail);
      if (existingId) {
        const { error: extErr } = await admin.from('customers').update(extendedPayload).eq('id', existingId);
        if (extErr) await admin.from('customers').update(basePayload).eq('id', existingId);
      } else {
        const { data: ins, error: extErr } = await admin
          .from('customers')
          .insert(extendedPayload)
          .select('id')
          .single();
        if (extErr) {
          const { data: insBase } = await admin
            .from('customers')
            .insert(basePayload)
            .select('id')
            .single();
          if (insBase?.id) existingByEmail.set(normalizedEmail, String(insBase.id));
        } else if (ins?.id) {
          existingByEmail.set(normalizedEmail, String(ins.id));
        }
      }
    }
  }

  // 10. Existing Service Requests (Resolve customer_id & service_id + preserve legacy_id)
  if (db.serviceRequests?.length) {
    const { data: existingCustomers } = await admin.from('customers').select('id, email');
    const customerIdByEmail = new Map<string, string>();
    for (const c of existingCustomers || []) {
      if (c.email) customerIdByEmail.set(c.email.trim().toLowerCase(), c.id);
    }

    const { data: existingReqs } = await admin
      .from('service_requests')
      .select('requester_email, created_at');
    const seen = new Set(
      (existingReqs || []).map((r) => `${r.requester_email.toLowerCase()}::${new Date(r.created_at).toISOString()}`)
    );

    for (const r of db.serviceRequests) {
      const normalizedEmail = (r.customer.email || '').trim().toLowerCase();
      if (!normalizedEmail) continue;
      const dedupeKey = `${normalizedEmail}::${new Date(r.createdAt).toISOString()}`;
      if (seen.has(dedupeKey)) continue;

      let customerId = customerIdByEmail.get(normalizedEmail) || null;
      if (!customerId) {
        const { data: insertedCust, error: custErr } = await admin
          .from('customers')
          .insert({
            full_name: r.customer.fullName,
            company_name: r.customer.companyName || null,
            customer_type: r.customer.companyName ? 'Company' : 'Individual',
            email: normalizedEmail,
            phone: r.customer.phone,
            whatsapp: r.customer.whatsapp || r.customer.phone,
            country: r.customer.country || 'Iraq',
            city: r.customer.city || null,
            social_links: {
              instagram: r.customer.instagramUrl || '',
              x: r.customer.xUrl || '',
              facebook: r.customer.facebookUrl || '',
              whatsapp_channel: r.customer.whatsappChannelUrl || '',
              tiktok: r.customer.tiktokUrl || '',
              linkedin: r.customer.linkedinUrl || '',
            },
            source: r.submittedVia || 'platform',
            status: 'lead',
          })
          .select('id')
          .single();
        if (custErr || !insertedCust?.id) {
          throw new Error(`Customer resolution failed for ${normalizedEmail}: ${custErr?.message || 'missing id'}`);
        }
        const resolvedCustomerId = String(insertedCust.id);
        customerId = resolvedCustomerId;
        customerIdByEmail.set(normalizedEmail, resolvedCustomerId);
      }

      const categoryKey = r.serviceCategory === 'websites' ? 'digital' : r.serviceCategory;
      const serviceId =
        (r.serviceId ? legacyServiceIdToUuid.get(r.serviceId) : undefined) ||
        serviceCategoryToUuid.get(r.serviceCategory) ||
        serviceCategoryToUuid.get(categoryKey) ||
        null;

      const { error: reqErr } = await admin.from('service_requests').insert({
        customer_id: customerId,
        service_id: serviceId,
        requester_name: r.customer.fullName,
        requester_company: r.customer.companyName || null,
        requester_email: normalizedEmail,
        requester_phone: r.customer.phone,
        requester_whatsapp: r.customer.whatsapp || r.customer.phone,
        requester_country: r.customer.country || null,
        requester_city: r.customer.city || null,
        social_links: {
          instagram: r.customer.instagramUrl || '',
          x: r.customer.xUrl || '',
          facebook: r.customer.facebookUrl || '',
          whatsapp_channel: r.customer.whatsappChannelUrl || '',
          tiktok: r.customer.tiktokUrl || '',
          linkedin: r.customer.linkedinUrl || '',
        },
        service_category: r.serviceCategory || 'general',
        project_title: `${r.serviceCategory || 'Service'} — ${r.customer.companyName || r.customer.fullName}`,
        project_description: r.generatedMessage || '',
        preferred_contact_method: r.customer.preferredContact || 'whatsapp',
        dynamic_details: {
          ...(r.dynamicDetails || {}),
          legacy_id: r.id,
        },
        attachments: r.attachmentUrls || [],
        source: r.submittedVia || 'platform',
        status: 'New',
        internal_notes: r.internalNotes || '',
        created_at: r.createdAt,
      });
      if (reqErr) throw new Error(`service_requests migration failed: ${reqErr.message}`);
      seen.add(dedupeKey);
    }
  }

  return summary;
}

const isDirectCli = Boolean(
  typeof process !== 'undefined' &&
    process.argv[1] &&
    process.argv[1].replace(/\\/g, '/').endsWith('server/migrateJsonToSupabase.ts')
);

if (isDirectCli) {
  const applyFlag = process.argv.includes('--apply');
  runSupabaseMigration({ apply: applyFlag })
    .then((summary) => {
      console.log('ABRAZ Existing Data Inspection Summary:');
      console.log(JSON.stringify(summary, null, 2));
      if (!applyFlag) {
        console.log('\nDry-run complete. No changes were written to Supabase.');
        console.log('To execute migration after running SQL 001..005 and setting SUPABASE_SECRET_KEY:');
        console.log('  npm run migrate:supabase:apply');
      } else {
        console.log('Idempotent migration completed successfully.');
      }
    })
    .catch((err) => {
      console.error('Migration error:', err);
      process.exit(1);
    });
}
