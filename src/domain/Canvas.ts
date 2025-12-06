import { Schema } from "effect"


const NullOrString = Schema.NullOr(Schema.String)

// TODO why Schema.Class instead of Schema.Struct ?
export class Term extends Schema.Class<Term>("Term")({
  id: Schema.Number,
  name: Schema.String
}) { }

export class Course extends Schema.Class<Course>("Course")({
  id: Schema.Number,
  name: Schema.String,
  course_code: Schema.optional(Schema.String),
  sis_course_id: Schema.optional(Schema.String),
  term: Schema.optional(Term)
}) { }

export class File extends Schema.Class<File>("File")({
  id: Schema.Number,
  display_name: Schema.String,
  url: Schema.String,
  size: Schema.Number
}) { }

const ModuleWorkflowState = Schema.Literal("active", "deleted")
const ModuleState = Schema.Literal("locked", "unlocked", "started", "completed")
const RequirementType = Schema.Literal("all", "one")
const ModuleItemType = Schema.Literal(
  "File",
  "Page",
  "Discussion",
  "Assignment",
  "Quiz",
  "SubHeader",
  "ExternalUrl",
  "ExternalTool"
)

export class CompletionRequirement extends Schema.Class<CompletionRequirement>("CompletionRequirement")({
  type: Schema.Literal(
    "must_view",
    "must_submit",
    "must_contribute",
    "min_score",
    "min_percentage",
    "must_mark_done"
  ),
  min_score: Schema.optional(Schema.Number),
  min_percentage: Schema.optional(Schema.Number),
  completed: Schema.optional(Schema.Boolean)
}) { }

export class ContentDetails extends Schema.Class<ContentDetails>("ContentDetails")({
  points_possible: Schema.optional(Schema.Number),
  due_at: Schema.optional(NullOrString),
  unlock_at: Schema.optional(NullOrString),
  lock_at: Schema.optional(NullOrString)
}) { }

export class ModuleItem extends Schema.Class<ModuleItem>("ModuleItem")({
  id: Schema.Number,
  module_id: Schema.Number,
  position: Schema.Number,
  title: Schema.String,
  indent: Schema.Number,
  type: ModuleItemType,
  content_id: Schema.optional(Schema.Number),
  html_url: Schema.optional(Schema.String),
  url: Schema.optional(Schema.String),
  page_url: Schema.optional(Schema.String),
  external_url: Schema.optional(Schema.String),
  new_tab: Schema.optional(Schema.Boolean),
  completion_requirement: Schema.optional(CompletionRequirement),
  content_details: Schema.optional(ContentDetails),
  published: Schema.optional(Schema.Boolean)
}) { }

export class Module extends Schema.Class<Module>("Module")({
  id: Schema.Number,
  workflow_state: Schema.optional(ModuleWorkflowState),
  position: Schema.Number,
  name: Schema.String,
  unlock_at: Schema.optional(NullOrString),
  require_sequential_progress: Schema.optional(Schema.Boolean),
  requirement_type: Schema.optional(RequirementType),
  prerequisite_module_ids: Schema.optional(Schema.Array(Schema.Number)),
  items_count: Schema.optional(Schema.Number),
  items_url: Schema.optional(Schema.String),
  items: Schema.optional(Schema.Array(ModuleItem)),
  state: Schema.optional(ModuleState),
  completed_at: Schema.optional(NullOrString),
  publish_final_grade: Schema.optional(Schema.Boolean),
  published: Schema.optional(Schema.Boolean)
}) { }
