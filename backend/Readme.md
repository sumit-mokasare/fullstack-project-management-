# Request validation

Request bodies are validated with Zod schemas stored alongside their route files in
`src/routes/*.schemas.js`. Routes pass the matching schema to
`src/middlewares/validator.middleware.js`; successful parsing replaces `req.body`
with the validated (and normalized) data.

Invalid bodies return HTTP 400 with `message: "Request validation failed"` and a
`data` object containing the first message for each invalid field.

## Task comments

- `GET` and `POST /api/v1/comment/:projectId/:taskId`
- `PUT` and `DELETE /api/v1/comment/:projectId/comment/:commentId`

All routes require authentication and project membership. Members may read and
add comments; only the author may edit; the author or a project admin may delete.
Comment content is trimmed and limited to 1-1000 characters. Comments are
returned oldest first and removed when their task is deleted.

## Project activity

`GET /api/v1/activity/:projectId?limit=30&cursor=<cursor>&taskId=<id>` returns
project activity newest first. The response includes `items` and `nextCursor`;
send that cursor to load the next page without skipping entries with matching
timestamps. `taskId` is optional; project membership is required. The legacy
`before` date filter remains supported. Activity write failures are logged and
do not fail the main request.

## Notifications

Authenticated users can read notifications at
`GET /api/v1/notification?limit=20&cursor=<cursor>`, mark one read with
`PUT /api/v1/notification/:id/read`, or mark all read with
`PUT /api/v1/notification/read-all`. The response includes `nextCursor` for
loading older notifications, and the sidebar refreshes its latest page every
60 seconds. Delete one notification with
`DELETE /api/v1/notifications/:id` or clear all notifications for the
authenticated user with `DELETE /api/v1/notifications`. Email preferences are
updated at `PUT /api/v1/notification/preferences`.

Due-date reminders run at 9:00 AM in the server's local timezone. Assignment
and due-date emails use the existing SMTP configuration; existing tasks without
a `dueDate` are not included.

## Project invitations

Project admins can invite an email address with
`POST /api/v1/project/:projectId/invitations` using `{ "email", "role" }`.
Invitation tokens are stored as SHA-256 hashes, expire after seven days, and
can only be accepted by an authenticated account with the invited email via
`POST /api/v1/project/invitations/accept` using `{ "token" }`. Invitation
delivery uses the existing SMTP configuration and `FRONTEND_URL`.

## Personal dashboard

`GET /api/v1/dashboard` returns project membership counts, assigned-task counts
by status, overdue-task count, and up to 10 assigned tasks due within the next
seven UTC calendar days. Task metrics are limited to projects the authenticated
user currently belongs to.

## Task labels

Task create and update endpoints accept up to 10 comma-separated labels (or a
JSON string array on updates). Labels are trimmed, limited to 30 characters,
and deduplicated case-insensitively. Task create/edit requires the same project
permissions as the corresponding task operation.

## Task attachments

Task creation accepts up to three attachments (10 MiB each) with matching
allowed extensions and MIME types: common image formats, PDF, Word, and plain
text. Attachments are optional. Project admins and managers can remove an
attachment with
`DELETE /api/v1/task/:projectId/task/:taskId/attachments/:attachmentId`.

## Task board order

Tasks store a position within each project status column. Project admins and
managers can update a card's status and zero-based position with
`PUT /api/v1/task/:projectId/reorder/:taskId` using `{ "status", "position" }`.
The board submits the target insertion point and displays the updated order
after the API confirms the change.

## Real-time project updates

Authenticated project members can connect to the server-sent event stream at
`GET /api/v1/events/:projectId` with a Bearer access token. Task, comment, and
membership mutations publish project change events; connected clients refresh
their current project/task data. Event delivery is in-process and requires
clients to reconnect after server restarts.

## Global search

`GET /api/v1/search?q=<text>` searches project names and task titles/descriptions
within the authenticated user's current project memberships. Search text must
contain 2-100 characters; each result group is limited to 10 items.

## Task CSV export

Project members can download all tasks in their project with
`GET /api/v1/task/:projectId/export.csv`. CSV fields are quoted and spreadsheet
formula-leading values are prefixed to prevent formula execution.

## Project list pagination

`GET /api/v1/project/getProject?page=1&limit=10&archived=false&q=<text>` and
`GET /api/v1/project/trash?page=1&limit=10&q=<text>` return a `projects` page
with `totalCount`, `page`, `limit`, and `totalPages`. Page size is limited to
50. The Kanban task list remains uncapped.

## Task and project trash

Deleting a task or project moves it to trash rather than removing it immediately.
Project admins and managers can list task trash with
`GET /api/v1/task/:projectId/trash`, restore a task with
`POST /api/v1/task/:projectId/task/:taskId/restore`, or permanently delete it
with `DELETE /api/v1/task/:projectId/trash/:taskId`. Project admins can list
their trashed projects with `GET /api/v1/project/trash`, restore one with
`POST /api/v1/project/:projectId/restore`, or permanently remove it with
`DELETE /api/v1/project/trash/:projectId`.

Trashed tasks and projects are permanently purged after 30 days by the daily
server job. Project purging also removes its tasks, comments, subtasks,
attachments, activity, invitations, members, and notes. Archived projects stay
available but are read-only until an admin restores them from the Archived
projects view.

## API rate limits and deployment

The API applies an in-memory per-IP limit of 300 requests per 15 minutes, with a
shared 10-request-per-15-minute limit across registration, login, verification,
resend-verification, token refresh, and password reset/change endpoints. Limited
requests return HTTP 429 with `Retry-After` and `RateLimit-*` headers. The
in-memory limiter is process-local; multi-instance deployments should use a
shared rate-limit store before scaling out.

When running behind a trusted reverse proxy, set `TRUST_PROXY_HOPS` to the
exact number of trusted proxy hops so Express can identify client IPs. Leave it
unset when the application is directly exposed. Do not trust arbitrary
`X-Forwarded-For` values or set Express proxy trust to `true` unless the proxy
chain is controlled, since that can let clients evade IP-based limits.