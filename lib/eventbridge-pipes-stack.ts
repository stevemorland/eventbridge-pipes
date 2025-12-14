import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as eventSource from "aws-cdk-lib/aws-lambda-event-sources";
import * as iam from "aws-cdk-lib/aws-iam";
import * as sqs from "aws-cdk-lib/aws-sqs";

export class EventbridgePipesStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const table = new dynamodb.TableV2(this, "dynamoTable", {
      tableName: `${props?.stackName}-table`,
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      dynamoStream: dynamodb.StreamViewType.NEW_IMAGE,
      tableClass: dynamodb.TableClass.STANDARD,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      billing: dynamodb.Billing.onDemand(),
    });

    const customRole = new iam.Role(this, "CustomRole", {
      roleName: `${props?.stackName}-role`,
      assumedBy: new iam.ServicePrincipal("lambda.amazonaws.com"),
    });

    const destiQueue = new sqs.Queue(this, "DestinationQ", {
      queueName: `${props?.stackName}-queue`,
    });

    const eventFn = new lambda.Function(this, "streamFunction", {
      functionName: `${props?.stackName}-fn`,
      runtime: lambda.Runtime.NODEJS_LATEST,
      handler: "index.handler",
      code: lambda.Code.fromAsset("lib/src/business-logic"),
      role: customRole,
      environment: {
        TABLE_NAME: table.tableName,
        Q_URL: destiQueue.queueUrl,
      },
    });

    eventFn.addEventSource(
      new eventSource.DynamoEventSource(table, {
        startingPosition: lambda.StartingPosition.LATEST,
        batchSize: 5,
        bisectBatchOnError: true,
        enabled: true,
        retryAttempts: 3,
        // filters: [
        //   {
        //     awsRegion: ["eu-west-2"],
        //     dynamodb: {
        //       NewImage: { some_attribute: { BOOL: [true] } },
        //       StreamViewType: ["NEW_IMAGE"],
        //     },
        //     eventName: ["INSERT"],
        //     eventSource: ["aws:dynamodb"],
        //   },
        // ],
      })
    );

    customRole.attachInlinePolicy(
      new iam.Policy(this, `fn-policy`, {
        statements: [
          new iam.PolicyStatement({
            effect: iam.Effect.ALLOW,
            actions: ["logs:CreateLogGroup"],
            resources: ["*"],
          }),
          new iam.PolicyStatement({
            effect: iam.Effect.ALLOW,
            actions: ["logs:CreateLogStream", "logs:PutLogEvents"],
            resources: [eventFn.logGroup.logGroupArn],
          }),
          new iam.PolicyStatement({
            effect: iam.Effect.ALLOW,
            actions: [
              "dynamodb:DescribeStream",
              "dynamodb:GetRecords",
              "dynamodb:GetShardIterator",
              "dynamodb:ListStreams",
            ],
            resources: ["*"],
          }),
          new iam.PolicyStatement({
            effect: iam.Effect.ALLOW,
            actions: ["sqs:SendMessage"],
            resources: [destiQueue.queueArn],
          }),
        ],
      })
    );
  }
}
