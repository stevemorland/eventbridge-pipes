#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { EventbridgePipesStack } from "../lib/eventbridge-pipes-stack";
import { EventbridgePipesStackModernised } from "../lib/eventbridge-pipes-stack-modernised";
const app = new cdk.App();
new EventbridgePipesStack(app, "EventbridgePipesStack", {
  stackName: "eventbridge-pipes-example",
  env: {
    region: "eu-west-2",
  },
});

new EventbridgePipesStackModernised(app, "EventbridgePipesStackModernised", {
  stackName: "eventbridge-pipes-example-modernise",
  env: {
    region: "eu-west-2",
  },
});
