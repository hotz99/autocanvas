## Modules API Documentation

**Modules** are collections of learning materials useful for organizing courses and optionally providing a linear flow through them. Module items can be accessed linearly or sequentially depending on module configuration. Items can be unlocked by various criteria such as reading a page or achieving a minimum score on a quiz. Modules themselves can be unlocked by the completion of other Modules.

If any active **AssignmentOverrides** exist on a **ContextModule**, then only students who have an applicable override can access the module and are assigned its items. AssignmentOverrides can be created for a (group of) student(s) or a section.

-----

### Object Definitions

#### Module Object

```json
{
  // the unique identifier for the module
  "id": 123,
  // the state of the module: 'active', 'deleted'
  "workflow_state": "active",
  // the position of this module in the course (1-based)
  "position": 2,
  // the name of this module
  "name": "Imaginary Numbers and You",
  // (Optional) the date this module will unlock
  "unlock_at": "2012-12-31T06:00:00-06:00",
  // Whether module items must be unlocked in order
  "require_sequential_progress": true,
  // Whether module requires all required items or one required item to be
  // considered complete (one of 'all' or 'one')
  "requirement_type": "all",
  // IDs of Modules that must be completed before this one is unlocked
  "prerequisite_module_ids": [121, 122],
  // The number of items in the module
  "items_count": 10,
  // The API URL to retrive this module's items
  "items_url": "https://canvas.example.com/api/v1/modules/123/items",
  // The contents of this module, as an array of Module Items. (Present only if
  // requested via include[]=items AND the module is not deemed too large by
  // Canvas.)
  "items": null,
  // The state of this Module for the calling user one of 'locked', 'unlocked',
  // 'started', 'completed' (Optional; present only if the caller is a student or
  // if the optional parameter 'student_id' is included)
  "state": "started",
  // the date the calling user completed the module (Optional; present only if the
  // caller is a student or if the optional parameter 'student_id' is included)
  "completed_at": null,
  // if the student's final grade for the course should be published to the SIS
  // upon completion of this module
  "publish_final_grade": null,
  // (Optional) Whether this module is published. This field is present only if
  // the caller has permission to view unpublished modules.
  "published": true
}
```

#### CompletionRequirement Object

```json
{
  // one of 'must_view', 'must_submit', 'must_contribute', 'min_score',
  // 'min_percentage', 'must_mark_done'
  "type": "min_score",
  // minimum score required to complete (only present when type == 'min_score')
  "min_score": 10,
  // minimum percentage required to complete (only present when type ==
  // 'min_percentage')
  "min_percentage": 70,
  // whether the calling user has met this requirement (Optional; present only if
  // the caller is a student or if the optional parameter 'student_id' is
  // included)
  "completed": true
}
```

#### ModuleItem Object

```json
{
  // the unique identifier for the module item
  "id": 768,
  // the id of the Module this item appears in
  "module_id": 123,
  // the position of this item in the module (1-based)
  "position": 1,
  // the title of this item
  "title": "Square Roots: Irrational numbers or boxy vegetables?",
  // 0-based indent level; module items may be indented to show a hierarchy
  "indent": 0,
  // the type of object referred to one of 'File', 'Page', 'Discussion',
  // 'Assignment', 'Quiz', 'SubHeader', 'ExternalUrl', 'ExternalTool'
  "type": "Assignment",
  // the id of the object referred to applies to 'File', 'Discussion',
  // 'Assignment', 'Quiz', 'ExternalTool' types
  "content_id": 1337,
  // link to the item in Canvas
  "html_url": "https://canvas.example.edu/courses/222/modules/items/768",
  // (Optional) link to the Canvas API object, if applicable
  "url": "https://canvas.example.edu/api/v1/courses/222/assignments/987",
  // (only for 'Page' type) unique locator for the linked wiki page
  "page_url": "my-page-title",
  // (only for 'ExternalUrl' and 'ExternalTool' types) external url that the item
  // points to
  "external_url": "https://www.example.com/externalurl",
  // (only for 'ExternalTool' type) whether the external tool opens in a new tab
  "new_tab": false,
  // Completion requirement for this module item
  "completion_requirement": {"type":"min_score","min_score":10,"completed":true},
  // (Present only if requested through include[]=content_details) If applicable,
  // returns additional details specific to the associated object
  "content_details": {"points_possible":20,"due_at":"2012-12-31T06:00:00-06:00","unlock_at":"2012-12-31T06:00:00-06:00","lock_at":"2012-12-31T06:00:00-06:00"},
  // (Optional) Whether this module item is published. This field is present only
  // if the caller has permission to view unpublished items.
  "published": true
}
```

-----

## Modules API Endpoints

### List modules

`ContextModulesApiController#index`
**GET** `/api/v1/courses/:course_id/modules`

A paginated list of the modules in a course.

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **include[]** | string | **"items"**: Return module items inline if possible. **"content\_details"**: Requires 'items'. Returns additional details specific to their associated content items. Allowed values: `items`, `content_details` |
| **search\_term** | string | The partial name of the modules (and module items) to match and return. |
| **student\_id** | string | Returns module completion information for the student with this id. |

```bash
curl -H 'Authorization: Bearer <token>' \
https://<canvas>/api/v1/courses/222/modules
```

-----

### Show module

`ContextModulesApiController#show`
**GET** `/api/v1/courses/:course_id/modules/:id`

Get information about a single module.

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **include[]** | string | **"items"**: Return module items inline if possible. **"content\_details"**: Requires 'items'. Returns additional details specific to their associated content items. Allowed values: `items`, `content_details` |
| **student\_id** | string | Returns module completion information for the student with this id. |

```bash
curl -H 'Authorization: Bearer <token>' \
https://<canvas>/api/v1/courses/222/modules/123
```

-----

### Create a module

`ContextModulesApiController#create`
**POST** `/api/v1/courses/:course_id/modules`

Create and return a new module.

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **module\[name\]** | Required string | The name of the module |
| **module\[unlock\_at\]** | DateTime | The date the module will unlock |
| **module\[position\]** | integer | The position of this module in the course (1-based) |
| **module\[require\_sequential\_progress\]** | boolean | Whether module items must be unlocked in order |
| **module\[prerequisite\_module\_ids\]\[\]** | string | IDs of Modules that must be completed before this one is unlocked. |
| **module\[publish\_final\_grade\]** | boolean | Whether to publish the student's final grade upon completion of this module. |

```bash
curl https://<canvas>/api/v1/courses/<course_id>/modules \
-X POST \
-H 'Authorization: Bearer <token>' \
-d 'module[name]=module' \
-d 'module[position]=2' \
-d 'module[prerequisite_module_ids][]=121'
```

-----

### Delete module

`ContextModulesApiController#destroy`
**DELETE** `/api/v1/courses/:course_id/modules/:id`

Delete a module.

```bash
curl https://<canvas>/api/v1/courses/<course_id>/modules/<module_id> \
-X Delete \
-H 'Authorization: Bearer <token>'
```

-----

### Re-lock module progressions

`ContextModulesApiController#relock`
**PUT** `/api/v1/courses/:course_id/modules/:id/relock`

Resets module progressions to their default locked state and recalculates them based on the current requirements.

```bash
curl https://<canvas>/api/v1/courses/<course_id>/modules/<module_id>/relock \
-X PUT \
-H 'Authorization: Bearer <token>'
```

-----

### List module items

`ContextModuleItemsApiController#index`
**GET** `/api/v1/courses/:course_id/modules/:module_id/items`

A paginated list of the items in a module.

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **include[]** | string | If included, will return additional details specific to the content associated with each item. Allowed values: `content_details` |
| **search\_term** | string | The partial title of the items to match and return. |
| **student\_id** | string | Returns module completion information for the student with this id. |

```bash
curl -H 'Authorization: Bearer <token>' \
https://<canvas>/api/v1/courses/222/modules/123/items
```

-----

### Create a module item

`ContextModuleItemsApiController#create`
**POST** `/api/v1/courses/:course_id/modules/:module_id/items`

Create and return a new module item.

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **module\_item\[title\]** | string | The name of the module item and associated content |
| **module\_item\[type\]** | Required string | The type of content linked to the item. Allowed values: `File`, `Page`, `Discussion`, `Assignment`, `Quiz`, `SubHeader`, `ExternalUrl`, `ExternalTool` |
| **module\_item\[content\_id\]** | Required string | The id of the content to link. Required, except for 'ExternalUrl', 'Page', and 'SubHeader'. |
| **module\_item\[page\_url\]** | string | Suffix for the linked wiki page. Required for 'Page' type. |
| **module\_item\[external\_url\]** | string | External url that the item points to. Required for 'ExternalUrl' and 'ExternalTool' types. |
| **module\_item\[completion\_requirement\]\[type\]** | string | Completion requirement. Allowed values: `must_view`, `must_contribute`, `must_submit`, `min_score`, `must_mark_done` |
| **module\_item\[completion\_requirement\]\[min\_score\]** | integer | Minimum score required to complete. Required for type 'min\_score'. |

```bash
curl https://<canvas>/api/v1/courses/<course_id>/modules/<module_id>/items \
-X POST \
-H 'Authorization: Bearer <token>' \
-d 'module_item[title]=module item' \
-d 'module_item[type]=ExternalTool' \
-d 'module_item[content_id]=10'
```

-----

### Mark module item read

`ContextModuleItemsApiController#mark_item_read`
**POST** `/api/v1/courses/:course_id/modules/:module_id/items/:id/mark_read`

Fulfills the **“must view”** requirement for a module item.

```bash
curl https://<canvas>/api/v1/courses/<course_id>/modules/<module_id>/items/<item_id>/mark_read \
-X POST \
-H 'Authorization: Bearer <token>'
```

-----

### List a module's overrides

`ModuleAssignmentOverridesController#index`
**GET** `/api/v1/courses/:course_id/modules/:context_module_id/assignment_overrides`

Returns a paginated list of **AssignmentOverrides** that apply to the **ContextModule**.

```bash
curl https://<canvas>/api/v1/courses/:course_id/modules/:context_module_id/assignment_overrides \
-H 'Authorization: Bearer <token>'
```

-----

### Update a module's overrides

`ModuleAssignmentOverridesController#bulk_update`
**PUT** `/api/v1/courses/:course_id/modules/:context_module_id/assignment_overrides`

Accepts a list of overrides and applies them to the **ContextModule**.

| Parameter | Type | Description |
| :--- | :--- | :--- |
| **overrides[]** | Required Array | List of overrides to apply to the module. Overrides not included in the list will be deleted. Keys can include: 'id', 'title', 'student\_ids', 'course\_section\_id', and 'group\_id'. |

```bash
curl https://<canvas>/api/v1/courses/:course_id/modules/:context_module_id/assignment_overrides \
-X PUT \
-H 'Authorization: Bearer <token>' \
-H 'Content-Type: application/json' \
-d '{ "overrides": [ { "id": 212, "course_section_id": 3564 }, { "title": "an assignment override", "student_ids": [1, 2, 3] } ] }'
```
