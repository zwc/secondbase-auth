import { test, expect, describe, beforeEach } from "bun:test";
import { handler } from "./index";
import type {
  PreTokenGenerationTriggerEvent,
  PreTokenGenerationTriggerHandler,
} from "aws-lambda";

describe("Pre Token Generation Lambda", () => {
  test("adds custom claims for Editor role", async () => {
    const event: PreTokenGenerationTriggerEvent = {
      version: "1",
      region: "eu-north-1",
      userPoolId: "eu-north-1_test",
      userName: "testuser",
      callerContext: {
        awsSdkVersion: "1",
        clientId: "test-client-id",
      },
      triggerSource: "TokenGeneration_Authentication",
      request: {
        userAttributes: {
          sub: "test-sub-123",
          email: "test@example.com",
          "custom:companyId": "company-123",
          "custom:role": "Editor",
          "custom:projects": '["project-1","project-2"]',
        },
        groupConfiguration: {
          groupsToOverride: [],
          iamRolesToOverride: [],
          preferredRole: "",
        },
      },
      response: {
        claimsOverrideDetails: {
          claimsToAddOrOverride: {},
          claimsToSuppress: [],
          groupOverrideDetails: {
            groupsToOverride: [],
            iamRolesToOverride: [],
            preferredRole: "",
          },
        },
      },
    };

    const result = await handler(event);

    expect(result.response.claimsOverrideDetails.claimsToAddOrOverride).toEqual(
      {
        companyId: "company-123",
        role: "Editor",
        projects: '["project-1","project-2"]',
        scope: "editor",
      }
    );
  });

  test("adds custom claims for Admin role", async () => {
    const event: PreTokenGenerationTriggerEvent = {
      version: "1",
      region: "eu-north-1",
      userPoolId: "eu-north-1_test",
      userName: "adminuser",
      callerContext: {
        awsSdkVersion: "1",
        clientId: "test-client-id",
      },
      triggerSource: "TokenGeneration_Authentication",
      request: {
        userAttributes: {
          sub: "admin-sub-456",
          email: "admin@example.com",
          "custom:companyId": "company-456",
          "custom:role": "Admin",
          "custom:projects": '["project-3"]',
        },
        groupConfiguration: {
          groupsToOverride: [],
          iamRolesToOverride: [],
          preferredRole: "",
        },
      },
      response: {
        claimsOverrideDetails: {
          claimsToAddOrOverride: {},
          claimsToSuppress: [],
          groupOverrideDetails: {
            groupsToOverride: [],
            iamRolesToOverride: [],
            preferredRole: "",
          },
        },
      },
    };

    const result = await handler(event);

    expect(result.response.claimsOverrideDetails.claimsToAddOrOverride).toEqual(
      {
        companyId: "company-456",
        role: "Admin",
        projects: '["project-3"]',
        scope: "admin editor",
      }
    );
  });

  test("adds custom claims for Developer role", async () => {
    const event: PreTokenGenerationTriggerEvent = {
      version: "1",
      region: "eu-north-1",
      userPoolId: "eu-north-1_test",
      userName: "devuser",
      callerContext: {
        awsSdkVersion: "1",
        clientId: "test-client-id",
      },
      triggerSource: "TokenGeneration_Authentication",
      request: {
        userAttributes: {
          sub: "dev-sub-789",
          email: "dev@example.com",
          "custom:companyId": "company-789",
          "custom:role": "Developer",
          "custom:projects": "[]",
        },
        groupConfiguration: {
          groupsToOverride: [],
          iamRolesToOverride: [],
          preferredRole: "",
        },
      },
      response: {
        claimsOverrideDetails: {
          claimsToAddOrOverride: {},
          claimsToSuppress: [],
          groupOverrideDetails: {
            groupsToOverride: [],
            iamRolesToOverride: [],
            preferredRole: "",
          },
        },
      },
    };

    const result = await handler(event);

    expect(result.response.claimsOverrideDetails.claimsToAddOrOverride).toEqual(
      {
        companyId: "company-789",
        role: "Developer",
        projects: "[]",
        scope: "developer editor",
      }
    );
  });

  test("adds custom claims for Master role", async () => {
    const event: PreTokenGenerationTriggerEvent = {
      version: "1",
      region: "eu-north-1",
      userPoolId: "eu-north-1_test",
      userName: "masteruser",
      callerContext: {
        awsSdkVersion: "1",
        clientId: "test-client-id",
      },
      triggerSource: "TokenGeneration_Authentication",
      request: {
        userAttributes: {
          sub: "master-sub-000",
          email: "master@example.com",
          "custom:companyId": "internal",
          "custom:role": "Master",
          "custom:projects": "[]",
        },
        groupConfiguration: {
          groupsToOverride: [],
          iamRolesToOverride: [],
          preferredRole: "",
        },
      },
      response: {
        claimsOverrideDetails: {
          claimsToAddOrOverride: {},
          claimsToSuppress: [],
          groupOverrideDetails: {
            groupsToOverride: [],
            iamRolesToOverride: [],
            preferredRole: "",
          },
        },
      },
    };

    const result = await handler(event);

    expect(result.response.claimsOverrideDetails.claimsToAddOrOverride).toEqual(
      {
        companyId: "internal",
        role: "Master",
        projects: "[]",
        scope: "master admin developer editor",
      }
    );
  });

  test("handles missing custom attributes gracefully", async () => {
    const event: PreTokenGenerationTriggerEvent = {
      version: "1",
      region: "eu-north-1",
      userPoolId: "eu-north-1_test",
      userName: "newuser",
      callerContext: {
        awsSdkVersion: "1",
        clientId: "test-client-id",
      },
      triggerSource: "TokenGeneration_Authentication",
      request: {
        userAttributes: {
          sub: "new-sub-999",
          email: "new@example.com",
        },
        groupConfiguration: {
          groupsToOverride: [],
          iamRolesToOverride: [],
          preferredRole: "",
        },
      },
      response: {
        claimsOverrideDetails: {
          claimsToAddOrOverride: {},
          claimsToSuppress: [],
          groupOverrideDetails: {
            groupsToOverride: [],
            iamRolesToOverride: [],
            preferredRole: "",
          },
        },
      },
    };

    const result = await handler(event);

    expect(result.response.claimsOverrideDetails.claimsToAddOrOverride).toEqual(
      {
        companyId: "",
        role: "Editor",
        projects: "[]",
        scope: "editor",
      }
    );
  });
});
