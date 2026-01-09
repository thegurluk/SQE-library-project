import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";

const client = new BedrockRuntimeClient({ region: process.env.AWS_REGION || "us-east-1" });

const MODEL_ID = "anthropic.claude-3-haiku-20240307-v1:0";

export const handler = async (event) => {
    try {
        const userId = event.requestContext?.authorizer?.claims?.sub;

        if (!userId) {
            return {
                statusCode: 401,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                },
                body: JSON.stringify({ message: "Unauthorized" }),
            };
        }

        const body = JSON.parse(event.body || "{}");
        const query = body.query;

        if (!query) {
            return {
                statusCode: 400,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                },
                body: JSON.stringify({ message: "Query is required" }),
            };
        }

        // Prepare the prompt for Claude
        const prompt = `You are a knowledgeable librarian helping users discover books. Based on the following user query, provide book recommendations with brief explanations.

User Query: ${query}

Please provide 3-5 book recommendations in a conversational format. For each recommendation, mention the title, author, and why you think it matches the user's interests.`;

        // Invoke Bedrock model
        const command = new InvokeModelCommand({
            modelId: MODEL_ID,
            contentType: "application/json",
            accept: "application/json",
            body: JSON.stringify({
                anthropic_version: "bedrock-2023-05-31",
                max_tokens: 1024,
                messages: [
                    {
                        role: "user",
                        content: prompt,
                    },
                ],
            }),
        });

        const response = await client.send(command);
        const responseBody = JSON.parse(new TextDecoder().decode(response.body));

        // Extract recommendations text from Claude's response
        const recommendationsText = responseBody.content?.[0]?.text || "No recommendations available.";

        return {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify({
                recommendations: recommendationsText,
            }),
        };
    } catch (error) {
        console.error("Error getting recommendations:", error);
        return {
            statusCode: 500,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify({
                message: "Failed to get recommendations",
                error: error.message,
            }),
        };
    }
};
