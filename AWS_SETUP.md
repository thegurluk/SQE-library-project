# AWS Setup (Console-Only)

Step-by-step guide to move the app off mock data onto AWS (Cognito + API Gateway + Lambda + DynamoDB + Bedrock). Uses AWS Console; no CDK.

## 1) Prerequisites
- AWS account (Free Tier), IAM user/role with access to Cognito, API Gateway, Lambda, DynamoDB, Bedrock.
- Region: pick one (e.g., `us-east-1`) and keep consistent for all resources.
- Node 20+, npm 10+ locally; AWS CLI configured (optional but helpful).
- Install frontend deps: `npm install` (already in project).

## 2) Environment Variables (.env at project root)
```
VITE_API_BASE_URL=https://<api-id>.execute-api.<region>.amazonaws.com/dev
VITE_AWS_REGION=<region>
VITE_COGNITO_USER_POOL_ID=<user-pool-id>
VITE_COGNITO_CLIENT_ID=<app-client-id>
```
- After editing `.env`, restart `npm run dev`.
- `VITE_API_BASE_URL` should point to your API Gateway stage (e.g., `/dev`).

## 3) Data Models (used by frontend and Lambdas)
- Book: `id, title, author, genre, description, coverImage, rating (number), publishedYear (number), isbn`.
- ReadingList: `id, userId, name, description, bookIds[] (string), createdAt, updatedAt`.
- Review (optional, currently mock): `id, bookId, userId, rating, comment, createdAt`.
- Auth user: managed by Cognito; app expects a role string (`user`) but does not enforce RBAC client-side.

## 4) DynamoDB
- Table `Books`
  - Partition key: `id` (String).
  - Billing: On-demand (pay-per-request).
  - Seed: load initial books from `src/services/mockData.ts` into this table (batch write via console or AWS CLI JSON).
- Table `ReadingLists`
  - Partition key: `userId` (String), Sort key: `id` (String).
  - GSI (recommended): `userId-updatedAt` with PK `userId`, SK `updatedAt` for fast queries.
  - Billing: On-demand.

## 5) Cognito (User Pool)
- Create User Pool (e.g., `library-users`).
  - Sign-in: Email.
  - Policies: keep password defaults; MFA optional (off for simplicity).
- App client (e.g., `library-web-client`).
  - No client secret; enable USER_PASSWORD_AUTH.
- Note User Pool ID and App Client ID for `.env`.

## 6) Lambda Functions (one per concern)
Use Node.js 20.x runtime. Add environment variable `TABLE_BOOKS`, `TABLE_READING_LISTS`, and `AWS_REGION`. Return JSON with proper status codes and CORS headers.

- `get-books` (GET /books)
  - Public. Scan `Books` or use index if added.
  - Response: `200` with array of books.
- `get-book` (GET /books/{id})
  - Path param `id`. Fetch item from `Books` by PK.
- `create-book` (POST /books) — optional admin
  - Body: book without `id`; generate `id` (uuid v4).
- `update-book` (PUT /books/{id}) — optional admin
  - Body: partial fields; update item.
- `delete-book` (DELETE /books/{id}) — optional admin
- `get-reading-lists` (GET /reading-lists)
  - Auth required. Use `sub` from Cognito token as `userId`. Query `ReadingLists` by GSI or PK.
- `create-reading-list` (POST /reading-lists)
  - Auth required. Body: `name, description, bookIds[]`. Generate `id`, set `createdAt/updatedAt` ISO.
- `update-reading-list` (PUT /reading-lists/{id})
  - Auth required. Update attributes and `updatedAt`.
- `delete-reading-list` (DELETE /reading-lists/{id})
  - Auth required. Delete item by PK/SK.
- `recommendations` (POST /recommendations)
  - Auth required. Body: `{ "query": string }`.
  - Call Bedrock (Claude 3 Haiku) via Bedrock Runtime; return `{ "recommendations": string }` to match current frontend typing (adjust to array if you later change the client type).

### Lambda CORS helper
Include headers in every response:
```
{ "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type,Authorization" }
```
Adjust Origin to your CloudFront domain when you go to production.

### Lambda IAM permissions
- Books/ReadingLists: `dynamodb:GetItem`, `PutItem`, `UpdateItem`, `DeleteItem`, `Query`, `Scan` on the respective tables/GSIs.
- Recommendations: `bedrock:InvokeModel` (or BedrockFullAccess) in the chosen region.

## 7) Bedrock Setup (for Recommendations)
- In AWS Console, request access to `anthropic.claude-3-haiku-20240307-v1:0` (Model Access).
- In the recommendations Lambda:
  - Use Bedrock Runtime SDK: `@aws-sdk/client-bedrock-runtime`.
  - Prompt the model with the user query and ask for concise recommendations.
  - Parse and return JSON matching the expected shape.

## 8) API Gateway (REST, Regional)
- Create API (e.g., `library-api`). Stage `dev`.
- Resources & Methods:
  - `/books` — GET → `get-books` (public)
  - `/books/{id}` — GET → `get-book` (public)
  - `/books` — POST → `create-book` (protected, optional)
  - `/books/{id}` — PUT/DELETE → `update-book` / `delete-book` (protected, optional)
  - `/reading-lists` — GET/POST → `get-reading-lists` / `create-reading-list` (protected)
  - `/reading-lists/{id}` — PUT/DELETE → `update-reading-list` / `delete-reading-list` (protected)
  - `/recommendations` — POST → `recommendations` (protected)
- Integrations: Lambda proxy.
- CORS: enable for all resources (Origins: `http://localhost:5173`, later your CloudFront domain).

## 9) API Auth (Cognito Authorizer)
- Create Cognito User Pool Authorizer pointing to your pool.
- Attach authorizer to all protected routes (reading-lists, recommendations, and any book mutations). Keep `GET /books` public.

## 10) Frontend Configuration
- Add `.env` values (Section 2).
- Configure Amplify once in `src/main.tsx` (create if absent):
```ts
import { Amplify } from 'aws-amplify';
import awsconfig from './aws-exports'; // or inline config
Amplify.configure({
  Auth: {
    region: import.meta.env.VITE_AWS_REGION,
    userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
    userPoolWebClientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
    authenticationFlowType: 'USER_PASSWORD_AUTH',
  },
});
```
- Ensure `src/services/api.ts` uses `VITE_API_BASE_URL`; remove remaining mock logic (`createBook`, `deleteBook`, reviews) once endpoints exist.
- `AuthContext` and `useAuth` already call Amplify Auth methods; they will work after config.

## 11) Testing
- Create a Cognito test user; confirm email if required.
- Login via frontend; inspect Network tab for ID token in Authorization header.
- Verify:
  - `GET /books` returns DynamoDB items.
  - Reading list create/update/delete works with token.
  - Recommendations returns expected payload via Bedrock Lambda.
- If CORS errors appear, re-check API Gateway CORS and Lambda response headers.

## 12) Deployment Notes
- Frontend: `npm run build`, upload `dist/` to S3 static hosting; put CloudFront in front for CDN.
- Update API Gateway CORS to allow CloudFront domain; keep `.env` values for production.

## 13) Cost/Budget
- Use on-demand DynamoDB; modest Lambda memory/timeouts (e.g., 128–256 MB, 15–30s for Bedrock).
- Set Billing alerts/budgets in AWS Budgets.
