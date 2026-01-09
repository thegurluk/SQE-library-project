# Lambda Functions Deployment Guide

All Lambda functions with CORS headers, DynamoDB operations, and Cognito authentication.

## Lambda Functions Created

### Books API
- `lambda/books/get-books.mjs` - GET /books (public, scan all books)
- `lambda/books/get-book.mjs` - GET /books/{id} (public, get single book)
- `lambda/books/create-book.mjs` - POST /books (auth required, create book)
- `lambda/books/update-book.mjs` - PUT /books/{id} (auth required, update book)
- `lambda/books/delete-book.mjs` - DELETE /books/{id} (auth required, delete book)

### Reading Lists API
- `lambda/reading-lists/get-reading-lists.mjs` - GET /reading-lists (auth required)
- `lambda/reading-lists/create-reading-list.mjs` - POST /reading-lists (auth required)
- `lambda/reading-lists/update-reading-list.mjs` - PUT /reading-lists/{id} (auth required)
- `lambda/reading-lists/delete-reading-list.mjs` - DELETE /reading-lists/{id} (auth required)

### Recommendations API
- `lambda/recommendations/get-recommendations.mjs` - POST /recommendations (auth required, Bedrock)

## Deployment Steps for Each Lambda

### 1. Create Lambda Function (AWS Console)
1. Lambda Console → Create function
2. Function name: `get-books` (match the file purpose)
3. Runtime: **Node.js 20.x**
4. Architecture: x86_64
5. Execution role: Create new with basic Lambda permissions

### 2. Upload Code
1. Copy the `.mjs` file content
2. Lambda Console → Code tab → paste code
3. Click **Deploy**

### 3. Add Environment Variables
For books Lambdas:
- `TABLE_BOOKS` = `Books`

For reading-lists Lambdas:
- `TABLE_READING_LISTS` = `ReadingLists`

### 4. Add IAM Permissions
**For Books & Reading Lists Lambdas**:
Attach inline policy to the Lambda execution role:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem",
        "dynamodb:Query",
        "dynamodb:Scan"
      ],
      "Resource": [
        "arn:aws:dynamodb:us-east-1:*:table/Books",
        "arn:aws:dynamodb:us-east-1:*:table/ReadingLists"
      ]
    }
  ]
}
```

**For Recommendations Lambda**:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "bedrock:InvokeModel",
      "Resource": "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-haiku-20240307-v1:0"
    }
  ]
}
```

### 5. Configure Timeout
- Books: 10 seconds
- Reading Lists: 10 seconds
- Recommendations: **30 seconds** (Bedrock can be slow)

### 6. Connect to API Gateway
1. API Gateway → Resources → Select resource (e.g., `/books`)
2. Create Method (GET/POST/PUT/DELETE)
3. Integration type: **Lambda Function**
4. Select your Lambda function
5. Enable **Lambda Proxy Integration**
6. Save

### 7. Add Cognito Authorizer (for protected routes)
1. API Gateway → Authorizers → Create
2. Type: Cognito
3. Cognito User Pool: Select your pool (`us-east-1_tLX2o5alq`)
4. Token Source: `Authorization`
5. Attach authorizer to methods:
   - All reading-lists methods
   - All recommendations methods
   - Books: POST, PUT, DELETE (keep GET public)

### 8. Enable CORS (Per Method)
1. Select method → Enable CORS
2. Access-Control-Allow-Origin: `http://localhost:5173,http://localhost:5500`
3. Access-Control-Allow-Headers: `Content-Type,Authorization`
4. Deploy API → Select stage → Deploy

## API Gateway URL Structure
```
https://0mjvzq2il7.execute-api.us-east-1.amazonaws.com/{stage}
```

Add stage name (e.g., `/dev` or `/prod`) to `.env`:
```
VITE_API_BASE_URL=https://0mjvzq2il7.execute-api.us-east-1.amazonaws.com/dev
```

## Testing

### Test GET /books (public)
```bash
curl https://0mjvzq2il7.execute-api.us-east-1.amazonaws.com/dev/books
```

### Test with Authentication
1. Login via frontend
2. Copy ID token from Network tab (Authorization header)
3. Test:
```bash
curl -H "Authorization: Bearer YOUR_ID_TOKEN" \
  https://0mjvzq2il7.execute-api.us-east-1.amazonaws.com/dev/reading-lists
```

## Common Issues

### 404 Not Found
- Missing stage in URL
- API not deployed after changes

### 403 Forbidden / CORS
- CORS not enabled on method
- Missing CORS headers in Lambda response
- Wrong origin in CORS settings

### 500 Internal Server Error
- Check CloudWatch Logs (Lambda → Monitor → View logs)
- Missing environment variables
- Insufficient IAM permissions

### 401 Unauthorized
- Cognito authorizer not configured
- Invalid/expired token
- Token source mismatch
