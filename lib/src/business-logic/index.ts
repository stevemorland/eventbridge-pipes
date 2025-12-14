import type {
  DynamoDBStreamHandler,
  DynamoDBStreamEvent,
  DynamoDBRecord,
} from "aws-lambda";

import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";

const client = new SQSClient({});
const SQS_QUEUE_URL = process.env.Q_URL || "url";

const { unmarshall } = require("@aws-sdk/util-dynamodb");

export const handler: DynamoDBStreamHandler = async (
  event: DynamoDBStreamEvent
) => {
  console.log(`Received ${event.Records.length} messages`);
  // Iterate using for...in (looping through indices)
  for (const index in event.Records) {
    const record: DynamoDBRecord = event.Records[index];

    try {
      console.log(`Processing record index ${record.dynamodb?.Keys}`);
      const body = unmarshall(record.dynamodb?.NewImage);
      console.log("Message body:", body);
      await handleMessage(body);
    } catch (error) {
      console.error(`Error processing message at index ${index}`, {
        messageId: record.dynamodb?.Keys,
        error,
      });

      throw error;
    }
  }

  console.log("All messages processed successfully");
};

export const sendMsg = async (sqsQueueUrl: string, msg: any) => {
  const command = new SendMessageCommand({
    QueueUrl: sqsQueueUrl,
    DelaySeconds: 10,
    MessageBody: JSON.stringify(msg),
  });

  const response = await client.send(command);
  return response;
};

async function handleMessage(item: any) {
  if (item.type === "FRUIT") {
    console.log("this is a FRUIT");
    console.log(item);
    item.threePl = "Brian's Haulage";
    const send = await sendMsg(SQS_QUEUE_URL, item);
    console.log(send);
    return;
  }
  if (item.type === "VEG") {
    console.log("this is a VEG");
    console.log(item);
    item.threePl = "Gary's Haulage";
    const send = await sendMsg(SQS_QUEUE_URL, item);
    console.log(send);
    return;
  }

  console.log("Unhandled message type:", item.type);
}
