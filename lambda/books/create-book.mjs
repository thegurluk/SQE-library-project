import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_BOOKS || "Books";

export const handler = async (event) => {
    try {
        // Parse request body
        const body = JSON.parse(event.body || "{}");

        // Validate required fields
        if (!body.title || !body.author) {
            return {
                statusCode: 400,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                },
                body: JSON.stringify({ message: "Title and author are required" }),
            };
        }

        // Create new book with generated ID
        const newBook = {
            id: randomUUID(),
            title: body.title,
            author: body.author,
            genre: body.genre || "",
            description: body.description || "",
            coverImage: body.coverImage || "",
            rating: body.rating || 0,
            publishedYear: body.publishedYear || new Date().getFullYear(),
            isbn: body.isbn || "",
        };

        const command = new PutCommand({
            TableName: TABLE_NAME,
            Item: newBook,
        });

        await docClient.send(command);

        return {
            statusCode: 201,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify(newBook),
        };
    } catch (error) {
        console.error("Error creating book:", error);
        return {
            statusCode: 500,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type,Authorization",
            },
            body: JSON.stringify({ message: "Failed to create book", error: error.message }),
        };
    }
};
