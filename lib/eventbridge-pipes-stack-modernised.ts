import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as iam from "aws-cdk-lib/aws-iam";
import * as sqs from "aws-cdk-lib/aws-sqs";

import { CfnPipe } from "aws-cdk-lib/aws-pipes";

export class EventbridgePipesStackModernised extends cdk.Stack {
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

    const customRole = new iam.Role(this, "customRole", {
      roleName: `${props?.stackName}-custom-role`,
      assumedBy: new iam.ServicePrincipal("lambda.amazonaws.com"),
    });

    const destiQueue = new sqs.Queue(this, "destinationQ", {
      queueName: `${props?.stackName}-queue`,
    });

    const pipeFn = new lambda.Function(this, "pipeFunction", {
      functionName: `${props?.stackName}-pipe-fn`,
      runtime: lambda.Runtime.NODEJS_LATEST,
      handler: "index.handler",
      code: lambda.Code.fromAsset("lib/src/enrichment"),
      role: customRole,
    });

    const sourcePolicy = new iam.PolicyDocument({
      statements: [
        new iam.PolicyStatement({
          actions: [
            "dynamodb:DescribeStream",
            "dynamodb:GetRecords",
            "dynamodb:GetShardIterator",
            "dynamodb:ListStreams",
          ],
          resources: ["*"],
          effect: iam.Effect.ALLOW,
        }),
      ],
    });

    const targetPolicy = new iam.PolicyDocument({
      statements: [
        new iam.PolicyStatement({
          actions: ["sqs:SendMessage"],
          resources: [destiQueue.queueArn],
          effect: iam.Effect.ALLOW,
        }),
      ],
    });

    const enrichmentPolicy = new iam.PolicyDocument({
      statements: [
        new iam.PolicyStatement({
          actions: ["lambda:InvokeFunction"],
          resources: [pipeFn.functionArn],
          effect: iam.Effect.ALLOW,
        }),
      ],
    });

    const pipeRole = new iam.Role(this, "pipeRole", {
      assumedBy: new iam.ServicePrincipal("pipes.amazonaws.com"),
      inlinePolicies: {
        sourcePolicy,
        targetPolicy,
        enrichmentPolicy,
      },
    });

    const pipe = new CfnPipe(this, "pipe", {
      roleArn: pipeRole.roleArn,
      source: table.tableStreamArn || "*",
      sourceParameters: {
        dynamoDbStreamParameters: {
          startingPosition: "LATEST",
          batchSize: 1,
        },
        filterCriteria: {
          filters: [
            {
              pattern: '{"eventName" : ["INSERT"] }',
            },
          ],
        },
      },
      enrichment: pipeFn.functionArn,
      target: destiQueue.queueArn,
    });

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
            resources: [pipeFn.logGroup.logGroupArn],
          }),
        ],
      })
    );
  }
}
