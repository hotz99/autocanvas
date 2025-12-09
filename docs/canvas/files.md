````markdown
# Files API

An API for managing files and folders. See the [File Upload Documentation](https://developerdocs.instructure.com/services/canvas/guides/file-upload-documentation) for details on the file upload workflow.

## File Object

A **File** object looks like:

```json
{
  "id": 569,
  "folder_id": 4207,
  "display_name": "file.txt",
  "filename": "file.txt",
  "content-type": "text/plain",
  "url": "[http://www.example.com/files/569/download?download_frd=1](http://www.example.com/files/569/download?download_frd=1)",
  "size": 43451, // file size in bytes
  "created_at": "2012-07-06T14:58:50Z",
  "updated_at": "2012-07-06T14:58:50Z",
  "unlock_at": "2012-07-07T14:58:50Z",
  "locked": false,
  "hidden": false,
  "lock_at": "2012-07-20T14:58:50Z",
  "hidden_for_user": false,
  // Changes who can access the file. Valid options are 'inherit' (the default),
  // 'course', 'institution', and 'public'. Only valid in course endpoints.
  "visibility_level": "course",
  "thumbnail_url": null,
  "modified_at": "2012-07-06T14:58:50Z",
  // simplified content-type mapping
  "mime_class": "html",
  // identifier for file in third-party transcoding service
  "media_entry_id": "m-3z31gfpPf129dD3sSDF85SwSDFnwe",
  "locked_for_user": false,
  "lock_info": null,
  "lock_explanation": "This assignment is locked until September 1 at 12:00am",
  // optional: url to the document preview. This url is specific to the user
  // making the api call. Only included in submission endpoints.
  "preview_url": null
}
````

## Folder Object

A **Folder** object looks like:

```json
{
  "context_type": "Course",
  "context_id": 1401,
  "files_count": 0,
  "position": 3,
  "updated_at": "2012-07-06T14:58:50Z",
  "folders_url": "[https://www.example.com/api/v1/folders/2937/folders](https://www.example.com/api/v1/folders/2937/folders)",
  "files_url": "[https://www.example.com/api/v1/folders/2937/files](https://www.example.com/api/v1/folders/2937/files)",
  "full_name": "course files/11folder",
  "lock_at": "2012-07-06T14:58:50Z",
  "id": 2937,
  "folders_count": 0,
  "name": "11folder",
  "parent_folder_id": 2934,
  "created_at": "2012-07-06T14:58:50Z",
  "unlock_at": null,
  "hidden": false,
  "hidden_for_user": false,
  "locked": true,
  "locked_for_user": false,
  // If true, indicates this is a read-only folder containing files submitted to assignments
  "for_submissions": false
}
```

## UsageRights Object

An **UsageRights** object describes the copyright and license information for a File:

```json
{
  // Copyright line for the file
  "legal_copyright": "(C) 2014 Incom Corporation Ltd",
  // Justification for using the file in a Canvas course. Valid values are
  // 'own_copyright', 'public_domain', 'used_by_permission', 'fair_use',
  // 'creative_commons'
  "use_justification": "creative_commons",
  // License identifier for the file.
  "license": "cc_by_sa",
  // Readable license name
  "license_name": "CC Attribution Share-Alike",
  // Explanation of the action performed
  "message": "4 files updated",
  // List of ids of files that were updated
  "file_ids": [1, 2, 3]
}
```

## License Object

A **License** object looks like:

```json
{
  // a short string identifying the license
  "id": "cc_by_sa",
  // the name of the license
  "name": "CC Attribution ShareAlike",
  // a link to the license text
  "url": "[http://creativecommons.org/licenses/by-sa/4.0](http://creativecommons.org/licenses/by-sa/4.0)"
}
```

# File Endpoints

### Get quota information

Returns the total and used storage quota for the context (course, group, or user).

  * **GET** `/api/v1/courses/:course_id/files/quota`
  * **GET** `/api/v1/groups/:group_id/files/quota`
  * **GET** `/api/v1/users/:user_id/files/quota`

### List files

Returns the paginated list of files for the folder or course.

  * **GET** `/api/v1/courses/:course_id/files`
  * **GET** `/api/v1/users/:user_id/files`
  * **GET** `/api/v1/groups/:group_id/files`
  * **GET** `/api/v1/folders/:id/files`

**Request Parameters:** `content_types[]`, `exclude_content_types[]`, `search_term`, `include[]` (`user`, `usage_rights`), `only[]` (`names`), `sort` (`name`, `size`, `created_at`, `updated_at`, `content_type`, `user`), `order` (`asc`, `desc`).

### Get public inline preview url

Determine the URL that should be used for inline preview of the file.

  * **GET** `/api/v1/files/:id/public_url`
    **Request Parameters:** `submission_id`.

### Get file

Returns the standard attachment json object.

  * **GET** `/api/v1/files/:id`
  * **POST** `/api/v1/files/:id`
  * **GET** `/api/v1/courses/:course_id/files/:id`
  * **GET** `/api/v1/groups/:group_id/files/:id`
  * **GET** `/api/v1/users/:user_id/files/:id`

**Request Parameters:** `include[]` (`user`, `usage_rights`), `replacement_chain_context_type` (`course`, `account`), `replacement_chain_context_id`.

### Translate file reference

Get information about a file from a course copy file reference.

  * **GET** `/api/v1/courses/:course_id/files/file_ref/:migration_id`

### Update file

Update some settings on the specified file.

  * **PUT** `/api/v1/files/:id`

**Request Parameters:** `name`, `parent_folder_id`, `on_duplicate` (`overwrite`, `rename`), `lock_at`, `unlock_at`, `locked` (boolean), `hidden` (boolean), `visibility_level`.

### Delete file

Remove the specified file.

  * **DELETE** `/api/v1/files/:id`

**Request Parameters:** `replace` (boolean - if true, file contents are replaced with a "file has been removed" placeholder and previews are destroyed).

### Get icon metadata

Returns the icon maker file attachment metadata.

  * **GET** `/api/v1/files/:id/icon_metadata`

### Reset link verifier

Resets the link verifier.

  * **POST** `/api/v1/files/:id/reset_verifier`

# Folder Endpoints

### List folders

Returns the paginated list of folders in a folder.

  * **GET** `/api/v1/folders/:id/folders`

### List all folders

Returns the paginated flat list of all folders for the given context.

  * **GET** `/api/v1/courses/:course_id/folders`
  * **GET** `/api/v1/users/:user_id/folders`
  * **GET** `/api/v1/groups/:group_id/folders`

### Resolve path

Given the full path to a folder, returns a list of all Folders in the path hierarchy, ending at the requested folder.

  * **GET** `/api/v1/courses/:course_id/folders/by_path/*full_path`
  * **GET** `/api/v1/users/:user_id/folders/by_path/*full_path`
  * **GET** `/api/v1/groups/:group_id/folders/by_path/*full_path`

### Get folder

Returns the details for a folder. `:id` can be replaced with `'root'`.

  * **GET** `/api/v1/courses/:course_id/folders/:id`
  * **GET** `/api/v1/users/:user_id/folders/:id`
  * **GET** `/api/v1/groups/:group_id/folders/:id`
  * **GET** `/api/v1/folders/:id`

### Update folder

Updates a folder.

  * **PUT** `/api/v1/folders/:id`

**Request Parameters:** `name`, `parent_folder_id`, `lock_at`, `unlock_at`, `locked` (boolean), `hidden` (boolean), `position`.

### Create folder

Creates a folder in the specified context.

  * **POST** `/api/v1/courses/:course_id/folders`
  * **POST** `/api/v1/users/:user_id/folders`
  * **POST** `/api/v1/groups/:group_id/folders`
  * **POST** `/api/v1/folders/:folder_id/folders`
  * **POST** `/api/v1/accounts/:account_id/folders`

**Request Parameters:** `name` (required), `parent_folder_id`, `parent_folder_path`, `lock_at`, `unlock_at`, `locked` (boolean), `hidden` (boolean), `position`.

### Delete folder

Remove the specified folder. Only empty folders can be deleted unless the `force` flag is used.

  * **DELETE** `/api/v1/folders/:id`

**Request Parameters:** `force` (boolean).

### Upload a file

This is the first step in the file upload workflow.

  * **POST** `/api/v1/folders/:folder_id/files`

### Copy a file

Copy a file from elsewhere in Canvas into a folder.

  * **POST** `/api/v1/folders/:dest_folder_id/copy_file`

**Request Parameters:** `source_file_id` (required), `on_duplicate` (`overwrite`, `rename`).

### Copy a folder

Copy a folder into another folder.

  * **POST** `/api/v1/folders/:dest_folder_id/copy_folder`

**Request Parameters:** `source_folder_id` (required), `on_duplicate` (`overwrite`, `rename`).

### Get uploaded media folder for user

Returns the folder that will be used for uploaded media.

  * **GET** `/api/v1/users/:user_id/uploaded_media_folder`

### Set usage rights

Set copyright and license information for files and folders.

  * **PUT** `/api/v1/files/:id/usage_rights`
  * **PUT** `/api/v1/folders/:folder_id/usage_rights`

**Request Parameters:** `file_ids[]`, `folder_ids[]`, `legal_copyright` (required), `use_justification` (required, see UsageRights object), `license` (required).

### Remove usage rights

Remove all copyright and license information for files and folders.

  * **DELETE** `/api/v1/files/:id/usage_rights`
  * **DELETE** `/api/v1/folders/:folder_id/usage_rights`

**Request Parameters:** `file_ids[]`, `folder_ids[]`.

### List licenses

Returns the list of licenses that can be set on a file.

  * **GET** `/api/v1/licenses`

<!-- end list -->

```
```
