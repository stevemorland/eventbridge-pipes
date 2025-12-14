const { unmarshall } = require("@aws-sdk/util-dynamodb");
const eventArray: any = [];
exports.handler = async function (records: any) {
  console.log(records);

  for (const index in records) {
    const record = records[index];

    try {
      console.log(`Processing record index ${record.dynamodb?.Keys}`);
      const body = unmarshall(record.dynamodb?.NewImage);

      if (body.type === "FRUIT") {
        body.threePl = "Brian's Haulage";
      }
      if (body.type === "VEG") {
        body.threePl = "Gary's Haulage";
      }

      console.log("updated", { body });

      eventArray.push(record);
    } catch (error) {
      console.error(`Error processing message at index ${index}`, {
        messageId: record.dynamodb?.Keys,
        error,
      });

      throw error;
    }
  }

  console.log("All messages processed successfully");
  return eventArray;
};
