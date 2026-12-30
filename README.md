# Turnkey Tracker Vue client

Vue 3 + PrimeVue client for the tkt-core Micronaut API (`../tkt-core`).

## Development

Start PostgreSQL and the API from the tkt-core repository:

```bash
cd ../tkt-core
docker compose up -d postgres
./gradlew run          # API listens on http://localhost:2112
```

In another terminal, from this repository:

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # unit and component tests (Vitest)
```

### Configuration

`.env.development` sets:

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Base URL of the API, e.g. `http://localhost:2112`. Leave empty to call the API on the same origin. |

The client calls the API cross-origin; tkt-core's CORS config allows `http://localhost:5173` and `http://127.0.0.1:5173` with credentials. There is no Vite proxy.

## Sign-in

Open `http://localhost:5173/login`. The user never types a tenant: after the PIN is verified, a user with one workspace is signed in to it and a user with several picks one. A user with none can’t sign in. A `tenantId` hint (from the query parameter, the redirect target, or the tenant this browser last signed in to) shows that workspace’s logo and preselects it.

The login flow posts the email to `/login/pin`, posts the email and PIN to `/login/tenants` to list the user’s workspaces, then posts the email, PIN and chosen tenant ID to `/login`.

The access token exists only in JavaScript memory. The refresh token is held in an HttpOnly cookie and is sent automatically to `/auth/refresh`. A protected API response with status 401 triggers one refresh attempt and one retry; if the refresh fails, the router sends the user to the login route, keeping the page they were on as the redirect.

A user with more than one workspace gets a switcher in the header. It calls `/auth/switch`, which replaces the refresh cookie without a new PIN, then reloads the app on the home page. Other open tabs reload too.

## Job statuses

`src/constants/jobStatus.ts` mirrors tkt-core's job statuses. **Archived** is set by tkt-core's nightly job on jobs untouched for 90 days, except work not yet invoiced (see "Archiving untouched jobs" in its README), and can be chosen by hand like any other status. A status history entry with no user is shown as **System**.

## Photos

Job photos are uploaded as files (`multipart/form-data`) and kept in storage; the API answers with their links. A photo over 7 MB is first shrunk in the browser (`src/utils/fitPhoto.ts`), as are message photos. Each job photo can have a caption, typed under it on the work order, with a second box for the Spanish when the workspace has Spanish on.

A property has one image (on its Property info tab, shown in the property list) and any number of named resources, such as paint colors (on its Resources tab). Both are uploaded the same way.

Messages in the inbox show **Read** once the recipient has opened them, and translated messages show English first with the Spanish underneath.

## Help pages

The guides are in `src/components/help/` and `src/views/HelpView.vue`. Their pictures are WebP files in `src/assets/help/` showing made-up sample data; the phone ones are 540 × 1165 Android screenshots.

## Recurring visits

Admins and Dispatchers set up repeating work under **Jobs → Recurring visits** (`/recurring`, `src/views/RecurringView.vue`). tkt-core turns each date into a work order ahead of time; see "Recurring visits" in its README.

## Scheduler

Cards in a day are ordered by scheduled time (`priority` only breaks ties), and hovering shows the time. A drop keeps the job's time of day if it fits between its new neighbors, and otherwise takes one from them (`src/utils/dropTime.ts`); the message that follows has a **Change** button. A new time is a move to the API, which sets an open job back to Assigned and clears dispatched.

## QuickBooks Online

Admins set it up under **Settings → QuickBooks** (`/settings/quickbooks`, `src/views/QuickBooksView.vue`): app keys (client ID, client secret, environment), the connection, the product or service invoice lines are booked to, and the sent invoices. Intuit returns to this same page, so the Intuit app must list its address as a redirect URI (`http://localhost:5173/settings/quickbooks` in local sandbox development, which is the API's default).

The office sends jobs with **Send to QuickBooks** on the Ready to Bill report (up to 200 at a time). The API must have `QUICKBOOKS_TOKEN_KEY` set; see "QuickBooks Online" in tkt-core's README.

## Project layout

- `src/services/` — `BaseApiService` (fetch, auth, refresh) and one service per API area (`DashboardService`, `ActivityService`, `PropertyService`, …).
- `src/components/AppHeader.vue` — shared top navigation and sign-out.
- `src/components/RecentActivity.vue` — the home page’s latest work (`GET /activity`); an entry opens its work order (`/work-orders?order=ID`).
- `src/components/UserDetail.vue` — a user’s profile, roles, user types and properties; the user page and the scheduler’s team member panel (Admins) both show it.
- `src/views/` — one file per route.
