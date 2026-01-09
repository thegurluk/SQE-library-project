import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand, PutCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_READING_LISTS || "ReadingLists";

export const handler = async (event) => {
    try {
        const userId = event.requestContext?.authorizer?.claims?.sub;
        const listId = event.pathParameters?.id;
        const body = JSON.parse(event.body || "{}");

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

        // Get existing list to verify ownership
        const queryCommand = new QueryCommand({
            TableName: TABLE_NAME,
            KeyConditionExpression: "userId = :userId AND id = :id",
            ExpressionAttributeValues: {
                ":userId": userId,
                ":id": listId,
            },
        });

        const existingList = await docClient.send(queryCommand);

        if (!existingList.Items || existingList.Items.length === 0) {
            return {
                statusCode: 404,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                },
                body: JSON.stringify({ message: "Reading list not found" }),
            };
        }

        // Update the list
        const updatedList = {
            ...existingList.Items[0],
            ...body,
            id: listId,
            userId: userId,
            updatedAt: new Date().toISOString(),
        };

        const putCommand = new PutCommand({
            TableName: TABLE_NAME,
            Item: updatedList,
        });

        await docClient.send(putCommand);

        return {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify(updatedList),
        };
    } catch (error) {
        console.error("Error updating reading list:", error);
        return {
            statusCode: 500,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify({ message: "Failed to update reading list", error: error.message }),
        };
    }
};
