import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as eventSource from 'aws-cdk-lib/aws-lambda-event-sources';
import * as eventDesitination from 'aws-cdk-lib/aws-lambda-destinations';


export class EventbridgePipesStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const table = new dynamodb.TableV2(this, 'dynamoTable', {
      tableName: 'pipes-example-table',
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      dynamoStream: dynamodb.StreamViewType.NEW_IMAGE,
    });

    const eventFn = new lambda.Function(this, 'streamFunction', {
      functionName: 'pipes-example-function',
      runtime: lambda.Runtime.NODEJS_LATEST,
      handler: 'index.handler',
      code: lambda.Code.fromInline('// your code'),
     
      // sqs queue for unsuccessful invocations
      //onFailure: new eventDesitination.SqsDestination(deadLetterQueue),
    });

    eventFn.addEventSource(new eventSource.DynamoEventSource( table, {
        startingPosition: lambda.StartingPosition.LATEST,
    }));
  }
}
