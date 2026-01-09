import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, DeleteCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_READING_LISTS || "ReadingLists";

export const handler = async (event) => {
    try {
        const userId = event.requestContext?.authorizer?.claims?.sub;
        const listId = event.pathParameters?.id;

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

        if (!listId) {
            return {
                statusCode: 400,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                },
                body: JSON.stringify({ message: "List ID is required" }),
            };
        }

        const command = new DeleteCommand({
            TableName: TABLE_NAME,
            Key: {
                userId: userId,
                id: listId,
            },
        });

        await docClient.send(command);

        return {
            statusCode: 204,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: "",
        };
    } catch (error) {
        console.error("Error deleting reading list:", error);
        return {
            statusCode: 500,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify({ message: "Failed to delete reading list", error: error.message }),
        };
    }
};
