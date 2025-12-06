## Courses API Documentation

API for accessing course information.

-----

### Object Definitions

#### Term Object

```json
{
 "id": 1,
 "name": "Default Term",
 "start_at": "2012-06-01T00:00:00-06:00",
 "end_at": null
}
```

#### CourseProgress Object

```json
{
  // total number of requirements from all modules
  "requirement_count": 10,
  // total number of requirements the user has completed from all modules
  "requirement_completed_count": 1,
  // url to next module item that has an unmet requirement. null if the user has
  // completed the course or the current module does not require sequential
  // progress
  "next_requirement_url": "http://localhost/courses/1/modules/items/2",
  // date the course was completed. null if the course has not been completed by
  // this user
  "completed_at": "2013-06-01T00:00:00-06:00"
}
```

#### Course Object (Snippet)

```json
{
  // the unique identifier for the course
  "id": 370663,
  // the SIS identifier for the course, if defined. This field is only included if
  // the user has permission to view SIS information.
  "sis_course_id": null,
  // the UUID of the course
  "uuid": "WvAHhY5FINzq5IyRIJybGeiXyFkG3SqHUPb7jZY5",
  // the integration identifier for the course, if defined. This field is only
  // included if the user has permission to view SIS information.
  "integration_id": null,
  // the unique identifier for the SIS import. This field is only included if the...
}
```

*(The full Course object definition is truncated in the source snippet.)*

-----

## Courses API Endpoints

### List your courses

`CoursesController#index`
**GET** `/api/v1/courses`

Lists all courses you are enrolled in. (Full documentation not provided in the snippet.)

-----

### List courses for a user

`CoursesController#user_index`
**GET** `/api/v1/users/:user_id/courses`

Lists all courses for a specific user. (Full documentation not provided in the snippet.)

-----

### Get user progress

`CoursesController#user_progress`
**GET** `/api/v1/courses/:course_id/users/:user_id/progress`

Get course progress for a student. (Full documentation not provided in the snippet.)

-----

### Create a new course

`CoursesController#create`
**POST** `/api/v1/accounts/:account_id/courses`

Create a new course. (Full documentation not provided in the snippet.)

-----

### Upload a file

`CoursesController#create_file`
**POST** `/api/v1/courses/:course_id/files`

Upload a file to a course. (Full documentation not provided in the snippet.)

-----

### List students

`CoursesController#students`
**GET** `/api/v1/courses/:course_id/students`

A paginated list of students in a course. (Full documentation not provided in the snippet.)

-----

### List users in course

`CoursesController#users`
**GET** `/api/v1/courses/:course_id/users`

A paginated list of users in a course. (Full documentation not provided in the snippet.)

-----

### Delete/Conclude a course

`CoursesController#destroy`
**DELETE** `/api/v1/courses/:id`
**Scope:** `url:DELETE|/api/v1/courses/:id`

Delete or conclude an existing course.

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **event** | Required string | The action to take on the course. Allowed values: `delete`, `conclude` |

**Example Response:**

```json
{ "delete": "true" }
```

-----

### Get course settings

`CoursesController#api_settings`
**GET** `/api/v1/courses/:course_id/settings`
**Scope:** `url:GET|/api/v1/courses/:course_id/settings`

Returns some of a course’s settings.

**Example Response:**

```json
{
  "allow_student_discussion_topics": true,
  "allow_student_forum_attachments": false,
  "allow_student_discussion_editing": true,
  "grading_standard_enabled": true,
  "grading_standard_id": 137,
  "allow_student_organized_groups": true,
  "hide_final_grades": false,
  "hide_distribution_graphs": false,
  "hide_sections_on_course_users_page": false,
  "lock_all_announcements": true,
  "usage_rights_required": false,
  "homeroom_course": false,
  "default_due_time": "23:59:59",
  "conditional_release": false
}
```

-----

### Update course settings

`CoursesController#update_settings`
**PUT** `/api/v1/courses/:course_id/settings`
**Scope:** `url:PUT|/api/v1/courses/:course_id/settings`

Can update the following course settings:

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **allow\_final\_grade\_override** | `boolean` | Let student final grades be overridden. |
| **allow\_student\_discussion\_topics** | `boolean` | Let students create discussion topics. |
| **allow\_student\_forum\_attachments** | `boolean` | Let students attach files to discussions. |
| **allow\_student\_discussion\_editing** | `boolean` | Let students edit or delete their own discussion replies. |
| **allow\_student\_organized\_groups** | `boolean` | Let students organize their own groups. |
| **hide\_final\_grades** | `boolean` | Hide totals in student grades summary. |
| **hide\_distribution\_graphs** | `boolean` | Hide grade distribution graphs from students. |
| **lock\_all\_announcements** | `boolean` | Disable comments on announcements. |
| **default\_due\_time** | `string` | Set the default due time for assignments (HH:MM:SS format or "inherit"). |
| **conditional\_release** | `boolean` | Enable or disable individual learning paths for students based on assessment. |
| **restrict\_student\_past\_view** | `boolean` | Restrict students from viewing courses after end date. |
| **restrict\_student\_future\_view** | `boolean` | Restrict students from viewing courses before start date. |
| **show\_announcements\_on\_home\_page** | `boolean` | Show the most recent announcements on the Course home page. |
| **home\_page\_announcement\_limit** | `integer` | Limit the number of announcements on the home page if enabled. |

**Example Request:**

```bash
curl https://<canvas>/api/v1/courses/<course_id>/settings \
 -X PUT \
 -H 'Authorization: Bearer <token>' \
 -d 'allow_student_discussion_topics=false'
```

-----

### Get course copy status

**DEPRECATED:** Please use the [Content Migrations API](https://www.google.com/search?q=/services/canvas/resources/content_migrations%23method.content_migrations.create)

`ContentImportsController#copy_course_status`
**GET** `/api/v1/courses/:course_id/course_copy/:id`
**Scope:** `url:GET|/api/v1/courses/:course_id/course_copy/:id`

Retrieve the status of a course copy.

**API response fields include:** `id`, `created_at`, `progress`, `workflow_state` (Possible values: "created", "started", "completed", "failed"), `status_url`.

**Example Response:**

```json
{
  "progress": 100,
  "workflow_state": "completed",
  "id": 257,
  "created_at": "2011-11-17T16:50:06Z",
  "status_url": "/api/v1/courses/9457/course_copy/257"
}
```

-----

### Copy course content

**DEPRECATED:** Please use the [Content Migrations API](https://www.google.com/search?q=/services/canvas/resources/content_migrations%23method.content_migrations.create)

`ContentImportsController#copy_course_content`
**POST** `/api/v1/courses/:course_id/course_copy`
**Scope:** `url:POST|/api/v1/courses/:course_id/course_copy`

Copies content from one course into another.

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **source\_course** | `string` | ID or SIS-ID of the course to copy the content from. |
| **except\[\]** | `string` | A list of content types to exclude. Allowed values: `course_settings`, `assignments`, `external_tools`, `files`, `topics`, `calendar_events`, `quizzes`, `wiki_pages`, `modules`, `outcomes` |
| **only\[\]** | `string` | A list of the course content types to copy. Allowed values: `course_settings`, `assignments`, `external_tools`, `files`, `topics`, `calendar_events`, `quizzes`, `wiki_pages`, `modules`, `outcomes` |
