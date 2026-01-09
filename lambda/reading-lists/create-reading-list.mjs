import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_READING_LISTS || "ReadingLists";

export const handler = async (event) => {
    try {
        // Extract userId from Cognito authorizer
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

        if (!body.name) {
            return {
                statusCode: 400,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                },
                body: JSON.stringify({ message: "List name is required" }),
            };
        }

        const now = new Date().toISOString();
        const newList = {
            id: randomUUID(),
            userId: userId,
            name: body.name,
            description: body.description || "",
            bookIds: body.bookIds || [],
            createdAt: now,
            updatedAt: now,
        };

        const command = new PutCommand({
            TableName: TABLE_NAME,
            Item: newList,
        });

        await docClient.send(command);

        return {
            statusCode: 201,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify(newList),
        };
    } catch (error) {
        console.error("Error creating reading list:", error);
        return {
            statusCode: 500,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify({ message: "Failed to create reading list", error: error.message }),
        };
    }
};
