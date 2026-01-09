import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_BOOKS || "Books";

export const handler = async (event) => {
    try {
        const bookId = event.pathParameters?.id;
        const body = JSON.parse(event.body || "{}");

        if (!bookId) {
            return {
                statusCode: 400,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                },
                body: JSON.stringify({ message: "Book ID is required" }),
            };
        }

        // Get existing book
        const getCommand = new GetCommand({
            TableName: TABLE_NAME,
            Key: { id: bookId },
        });

        const existingBook = await docClient.send(getCommand);

        if (!existingBook.Item) {
            return {
                statusCode: 404,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                },
                body: JSON.stringify({ message: "Book not found" }),
            };
        }

        // Merge updates with existing book
        const updatedBook = {
            ...existingBook.Item,
            ...body,
            id: bookId, // Ensure ID cannot be changed
        };

        const putCommand = new PutCommand({
            TableName: TABLE_NAME,
            Item: updatedBook,
        });

        await docClient.send(putCommand);

        return {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify(updatedBook),
        };
    } catch (error) {
        console.error("Error updating book:", error);
        return {
            statusCode: 500,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify({ message: "Failed to update book", error: error.message }),
        };
    }
};
