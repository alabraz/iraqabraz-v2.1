export type AppRole = 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'TEAM_MEMBER' | 'CLIENT';

export type CustomerType = 'Individual' | 'Company' | 'Organization' | 'Online Store' | 'Other';
export type CustomerStatus = 'active' | 'lead' | 'archived';

export type ServiceRequestStatus =
  | 'New'
  | 'Under Review'
  | 'Contacted'
  | 'Quotation Sent'
  | 'Approved'
  | 'In Progress'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export type RequestPriority = 'low' | 'medium' | 'high' | 'urgent';

export type EmploymentType =
  | 'Full-time'
  | 'Part-time'
  | 'Freelancer'
  | 'Contractor'
  | 'Intern'
  | 'Volunteer';

export type TeamApplicationStatus =
  | 'New'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview'
  | 'Accepted'
  | 'Rejected';

export type TeamMembershipStatus = 'active' | 'suspended' | 'archived';
export type ProjectStatus = 'planning' | 'in_progress' | 'review' | 'completed' | 'on_hold' | 'archived';
export type DocumentVisibility = 'public' | 'team' | 'admin';

export type StorageBucketId =
  | 'team-avatars'
  | 'team-resumes'
  | 'customer-attachments'
  | 'project-assets'
  | 'company-documents';

export interface SupabaseProfileRow {
  id: string;
  email: string;
  full_name: string;
  full_name_ar: string;
  avatar_url: string | null;
  phone: string | null;
  preferred_language: 'ar' | 'en';
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupabaseUserRoleRow {
  id: string;
  user_id: string;
  role: AppRole;
  assigned_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupabaseCustomerRow {
  id: string;
  user_id: string | null;
  full_name: string;
  company_name: string | null;
  customer_type: CustomerType;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  gender?: 'male' | 'female' | null;
  date_of_birth?: string | null;
  email_verified?: boolean;
  verified_at?: string | null;
  country: string | null;
  city: string | null;
  address: string | null;
  website: string | null;
  social_links: Record<string, string>;
  industry: string | null;
  source: string;
  notes: string;
  status: CustomerStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupabaseServiceRow {
  id: string;
  service_name: string;
  service_name_ar: string;
  slug: string;
  category: string;
  short_description: string;
  short_description_ar: string;
  detailed_description: string;
  detailed_description_ar: string;
  image: string | null;
  starting_price: number | null;
  currency: string;
  features: unknown[];
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface SupabaseTeamMemberRow {
  id: string;
  user_id: string | null;
  slug: string;
  full_name: string;
  full_name_ar: string;
  email: string;
  phone: string | null;
  whatsapp: string | null;
  profile_photo: string | null;
  job_title: string;
  job_title_ar: string;
  department: string;
  specialization: string;
  specialization_ar: string;
  biography: string;
  biography_ar: string;
  skills: string[];
  qualifications: string;
  employment_type: EmploymentType;
  social_links: Record<string, string>;
  is_public: boolean;
  membership_status: TeamMembershipStatus;
  display_order: number;
  joined_at: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseServiceRequestRow {
  id: string;
  customer_id: string | null;
  service_id: string | null;
  assigned_to: string | null;
  requester_name: string;
  requester_company: string | null;
  requester_email: string;
  requester_phone: string;
  requester_whatsapp: string | null;
  requester_country: string | null;
  requester_city: string | null;
  social_links: Record<string, string>;
  service_category: string;
  project_title: string;
  project_description: string;
  budget_range: string | null;
  expected_deadline: string | null;
  preferred_contact_method: 'whatsapp' | 'email' | 'phone';
  dynamic_details: Record<string, unknown>;
  attachments: string[];
  source: string;
  priority: RequestPriority;
  status: ServiceRequestStatus;
  internal_notes: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseTeamApplicationRow {
  id: string;
  full_name: string;
  full_name_ar: string;
  email: string;
  phone: string;
  whatsapp: string | null;
  country: string | null;
  city: string | null;
  marital_status: string | null;
  profile_photo: string | null;
  professional_title: string;
  specialization: string;
  experience_years: number;
  employment_type: EmploymentType;
  education: string;
  qualifications: string;
  previous_work_summary: string;
  skills: string[];
  languages: string[];
  linkedin_url: string | null;
  github_url: string | null;
  instagram_url: string | null;
  portfolio_url: string | null;
  social_links: Record<string, string>;
  resume_file: string | null;
  cover_letter: string;
  expected_salary: string | null;
  availability: string | null;
  application_status: TeamApplicationStatus;
  admin_notes: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  converted_team_member_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupabaseProjectRow {
  id: string;
  client_id: string | null;
  project_name: string;
  project_name_ar: string;
  slug: string;
  category: string;
  description: string;
  description_ar: string;
  objectives: string;
  objectives_ar: string;
  project_status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  budget: number | null;
  currency: string;
  project_image: string | null;
  gallery: string[];
  tags: string[];
  is_published: boolean;
  display_order: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}
