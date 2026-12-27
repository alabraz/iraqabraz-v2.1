import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPROVED_FOUNDER_IDS,
  buildServiceRequestUrl,
  computeJourneyStepProgress,
  createDefaultCorporateExperience,
  normalizeCorporateExperience,
  selectFoundingTeamMembers,
  validateMethodologyTrackSeparation,
} from './corporateExperience.ts';
import type { TeamMember } from '../types/platform.ts';

function makeMember(id: string, nameEn: string, nameAr: string, photoUrl = ''): TeamMember {
  return {
    id,
    slug: id,
    isFounder: id === 'tm-muhamad-alabraz',
    displayOrder: 1,
    status: 'published',
    isFeatured: true,
    nameAr,
    nameEn,
    photoUrl,
    additionalPhotos: [],
    country: 'Iraq',
    city: 'Baghdad',
    preferredLanguage: 'ar',
    professionalBioAr: '',
    professionalBioEn: '',
    shortDescAr: '',
    shortDescEn: '',
    titleAr: '',
    titleEn: '',
    category: '',
    department: '',
    specializationAr: '',
    specializationEn: '',
    secondarySpecializationsAr: [],
    secondarySpecializationsEn: [],
    professionalLevel: '',
    currentPositionAr: '',
    currentPositionEn: '',
    collaborationType: id === 'tm-muhamad-alabraz' ? 'founder' : 'independent_collaborator',
    availability: '',
    workMode: 'hybrid',
    experiences: [],
    education: [],
    certifications: [],
    skills: [],
    showContributionsPublicly: true,
    customAchievementsAr: [],
    customAchievementsEn: [],
    socialLinks: [],
    contact: {
      showContactPublicly: false,
      showEmailPublicly: false,
      showPhonePublicly: false,
    },
    documents: [],
    viewsCount: 0,
  };
}

test('default corporate experience contains exact approved cardinalities', () => {
  const cfg = createDefaultCorporateExperience();
  assert.equal(cfg.services.length, 4);
  assert.equal(cfg.journeyStages.length, 4);
  assert.equal(cfg.methodologyStages.length, 6);
  assert.equal(cfg.foundingTeamOverrides.length, 2);
});

test('selectFoundingTeamMembers strictly returns only Founder and Ahmed Alameen even when 5 members exist', () => {
  const roster = [
    makeMember('tm-muhamad-alabraz', 'Muhamad Omar Al-Abraz', 'محمد عمر الأبرز', '/assets/aistudio/muhamadalabraz_4474b58e.jpg'),
    makeMember('tm-tamara-naseer', 'Tamara Naseer', 'تمارة نصير', '/assets/aistudio/tamaranasser_80c1e377.jpg'),
    makeMember('tm-ahmed-alameen', 'Ahmed Al-Ameen', 'أحمد الأمين', '/assets/aistudio/ahmedalameen_e04e9215.jpg'),
    makeMember('tm-tuqa-hurmuzi', 'Tuqa Hurmuzi', 'تقى هرمزي', '/assets/aistudio/tuqahurmuzi_929bd3d9.jpg'),
    makeMember('tm-mina-tawfiq', 'Mina Tawfiq', 'مينا توفيق', '/assets/aistudio/minatawfiq_46b0e942.jpg'),
  ];

  const selected = selectFoundingTeamMembers(roster);
  assert.equal(selected.length, 2);
  assert.deepEqual(selected.map((m) => m.id), [...APPROVED_FOUNDER_IDS]);
  assert.equal(selected[0].photoUrl, '/assets/aistudio/muhamadalabraz_4474b58e.jpg');
  assert.equal(selected[1].photoUrl, '/assets/aistudio/ahmedalameen_e04e9215.jpg');
});

test('normalizeCorporateExperience strips extra team overrides and clamps unsafe image URLs', () => {
  const normalized = normalizeCorporateExperience({
    foundingTeamOverrides: [
      {
        memberId: 'tm-muhamad-alabraz',
        roleLabelAr: 'المؤسس',
        roleLabelEn: 'Founder',
        bioAr: 'تجربة',
        bioEn: 'Bio',
        focusAreasAr: ['إدارة المشاريع'],
        focusAreasEn: ['Project Management'],
        officialPhotoUrl: 'javascript:alert(1)',
      },
      {
        // @ts-expect-error testing runtime defense against unauthorized 3rd person injection
        memberId: 'tm-unauthorized',
        roleLabelAr: 'عضو',
        roleLabelEn: 'Member',
        bioAr: '',
        bioEn: '',
        focusAreasAr: [],
        focusAreasEn: [],
      },
    ],
  });

  assert.equal(normalized.foundingTeamOverrides.length, 2);
  assert.equal(
    normalized.foundingTeamOverrides[0].officialPhotoUrl,
    '/assets/aistudio/muhamadalabraz_4474b58e.jpg'
  );
});

test('methodology separates Execution, Review, and Improvement into 3 distinct tracks', () => {
  const cfg = createDefaultCorporateExperience();
  assert.equal(validateMethodologyTrackSeparation(cfg.methodologyStages), true);

  const collapsed = cfg.methodologyStages.map((s) =>
    s.key === 'review' ? { ...s, track: 'execute' as const } : s
  );
  assert.equal(validateMethodologyTrackSeparation(collapsed), false);
});

test('computeJourneyStepProgress clamps cleanly across scroll bounds', () => {
  assert.equal(computeJourneyStepProgress(-0.2, 4), 0);
  assert.equal(computeJourneyStepProgress(0.05, 4), 0);
  assert.equal(computeJourneyStepProgress(0.3, 4), 1);
  assert.equal(computeJourneyStepProgress(0.65, 4), 2);
  assert.equal(computeJourneyStepProgress(0.95, 4), 3);
  assert.equal(computeJourneyStepProgress(1.5, 4), 3);
});

test('buildServiceRequestUrl enforces valid intake category fallback', () => {
  assert.equal(
    buildServiceRequestUrl('financial', 'pillar-financial-audit'),
    '/request-service?service=financial&pillar=pillar-financial-audit'
  );
  assert.equal(
    buildServiceRequestUrl('unknown_injection', 'p1'),
    '/request-service?service=consulting&pillar=p1'
  );
});
