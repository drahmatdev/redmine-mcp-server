// ============================================================================
// Core Entity Types (returned by tools)
// ============================================================================

export interface CustomFieldValue {
  id: number;
  name: string;
  value: string | string[];
  multiple?: boolean;
}

export interface IdName {
  id: number;
  name: string;
}

export interface JournalDetail {
  property: string; // "attr" | "cf" | "attachment"
  name: string;
  old_value?: string;
  new_value?: string;
}

export interface Journal {
  id: number;
  user: IdName;
  notes: string;
  private_notes: boolean;
  created_on: string;
  details: JournalDetail[];
}

export interface Attachment {
  id: number;
  filename: string;
  filesize: number;
  content_type: string;
  description?: string;
  content_url: string;
  author: IdName;
  created_on: string;
}

export type IssueRelationType =
  | "relates"
  | "duplicates"
  | "duplicated"
  | "blocks"
  | "blocked"
  | "precedes"
  | "follows"
  | "copied_to"
  | "copied_from";

export interface IssueRelation {
  id: number;
  issue_id: number;
  issue_to_id: number;
  relation_type: IssueRelationType;
  delay?: number;
}

export interface Changeset {
  revision: string;
  user?: IdName;
  comments: string;
  committed_on: string;
}

export interface Issue {
  id: number;
  project: IdName;
  tracker: IdName;
  status: IdName;
  priority: IdName;
  author: IdName;
  assigned_to?: IdName;
  subject: string;
  description: string;
  start_date?: string;
  due_date?: string;
  done_ratio: number;
  estimated_hours?: number;
  custom_fields?: CustomFieldValue[];
  created_on: string;
  updated_on: string;
}

export interface IssueExtended extends Issue {
  journals?: Journal[];
  children?: { id: number; subject: string }[];
  attachments?: Attachment[];
  relations?: IssueRelation[];
  changesets?: Changeset[];
  watchers?: IdName[];
}

export interface TimeEntryActivity {
  id: number;
  name: string;
  is_default: boolean;
}

export interface Project {
  id: number;
  name: string;
  identifier: string;
  description: string;
  homepage?: string;
  status: number; // 1=active, 9=archived
  is_public: boolean;
  parent?: IdName;
  created_on: string;
  updated_on: string;
  // Extended (via include=)
  trackers?: IdName[];
  issue_categories?: IdName[];
  enabled_modules?: IdName[];
  time_entry_activities?: TimeEntryActivity[];
}

export interface UserMembership {
  id: number;
  project: IdName;
  roles: IdName[];
}

export interface User {
  id: number;
  login: string;
  firstname: string;
  lastname: string;
  mail: string;
  created_on: string;
  last_login_on?: string;
  api_key?: string;
  status?: number;
  custom_fields?: CustomFieldValue[];
  groups?: IdName[];
  memberships?: UserMembership[];
}

export interface TimeEntry {
  id: number;
  project: IdName;
  issue?: { id: number };
  user: IdName;
  activity: IdName;
  hours: number;
  comments: string;
  spent_on: string;
  created_on: string;
  updated_on: string;
  custom_fields?: CustomFieldValue[];
}

export type VersionStatus = "open" | "locked" | "closed";
export type VersionSharing =
  | "none"
  | "descendants"
  | "hierarchy"
  | "tree"
  | "system";

export interface Version {
  id: number;
  project: IdName;
  name: string;
  description?: string;
  status: VersionStatus;
  due_date?: string;
  sharing: VersionSharing;
  created_on: string;
  updated_on: string;
}

export interface WikiPage {
  title: string;
  version: number;
  author: IdName;
  text?: string; // full content — only on GET single page
  parent?: { title: string };
  created_on: string;
  updated_on: string;
}

export interface WikiPageSummary {
  title: string;
  version: number;
  author: IdName;
  updated_on: string;
}

export interface Membership {
  id: number;
  project: IdName;
  user?: IdName;
  group?: IdName;
  roles: ({ inherited?: boolean } & IdName)[];
}

export interface Group {
  id: number;
  name: string;
  users?: IdName[];
  memberships?: UserMembership[];
}

export type SearchResultType =
  | "issue"
  | "wiki_page"
  | "news"
  | "changeset"
  | "document"
  | "message"
  | "project";

export interface SearchResult {
  type: SearchResultType;
  id: number;
  title: string;
  url: string;
  description: string;
  datetime: string;
}

export interface NewsItem {
  id: number;
  project: IdName;
  author: IdName;
  title: string;
  summary: string;
  description: string;
  created_on: string;
}

export interface IssueCategory {
  id: number;
  project: IdName;
  name: string;
  assigned_to?: IdName;
}

// ============================================================================
// Reference / Lookup Entities
// ============================================================================

export interface IssueStatus {
  id: number;
  name: string;
  is_closed: boolean;
}

export interface Tracker {
  id: number;
  name: string;
  default_status?: IssueStatus;
}

export interface IssuePriority {
  id: number;
  name: string;
  is_default: boolean;
  active: boolean;
}

export interface Role {
  id: number;
  name: string;
  permissions?: string[];
}

export interface CustomField {
  id: number;
  name: string;
  customized_type: string;
  field_format: string;
  possible_values?: { value: string; label: string }[];
  is_required: boolean;
  is_filter: boolean;
  searchable: boolean;
  multiple: boolean;
}

export interface Enumeration {
  id: number;
  name: string;
  is_default: boolean;
  active: boolean;
}

export interface Query {
  id: number;
  name: string;
  is_public: boolean;
  project_id?: number;
}

// ============================================================================
// Input / Pagination Types
// ============================================================================

export interface PaginationInput {
  offset?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total_count: number;
  offset: number;
  limit: number;
}

export interface IssueListInput extends PaginationInput {
  project_id?: number | string;
  status_id?: "open" | "closed" | "*" | number;
  tracker_id?: number;
  assigned_to_id?: number | string;
  priority_id?: number;
  created_on?: string;
  updated_on?: string;
  due_date?: string;
  sort?: string;
  include?: string;
}

export interface IssueCreateInput {
  project_id: number | string;
  subject: string;
  tracker_id?: number;
  status_id?: number;
  priority_id?: number;
  description?: string;
  assigned_to_id?: number;
  category_id?: number;
  fixed_version_id?: number;
  parent_issue_id?: number;
  start_date?: string;
  due_date?: string;
  estimated_hours?: number;
  done_ratio?: number;
  is_private?: boolean;
  watcher_user_ids?: number[];
  custom_fields?: { id: number; value: string | string[] }[];
}

export interface IssueUpdateInput {
  id: number;
  subject?: string;
  tracker_id?: number;
  status_id?: number;
  priority_id?: number;
  description?: string;
  assigned_to_id?: number;
  category_id?: number;
  fixed_version_id?: number;
  parent_issue_id?: number;
  start_date?: string;
  due_date?: string;
  estimated_hours?: number;
  done_ratio?: number;
  is_private?: boolean;
  notes?: string;
  private_notes?: boolean;
  custom_fields?: { id: number; value: string | string[] }[];
}

export interface TimeEntryCreateInput {
  project_id?: number | string;
  issue_id?: number;
  spent_on?: string;
  hours: number;
  activity_id: number;
  comments?: string;
  custom_fields?: { id: number; value: string }[];
}
