import type { PreTokenGenerationTriggerHandler } from "aws-lambda";

/**
 * Pre Token Generation Lambda Trigger
 * This function adds custom claims to the JWT token based on user attributes
 * Role hierarchy: Master > Admin > Developer > Editor
 */
export const handler: PreTokenGenerationTriggerHandler = async (event) => {
  console.log("Pre Token Generation Event:", JSON.stringify(event, null, 2));

  const { userAttributes } = event.request;

  // Extract custom attributes
  const companyId = userAttributes["custom:companyId"] || "";
  const role = userAttributes["custom:role"] || "Editor";
  const projects = userAttributes["custom:projects"] || "[]";

  // Map role to scopes (hierarchical)
  const roleScopes: Record<string, string[]> = {
    Editor: ["editor"],
    Developer: ["developer", "editor"],
    Admin: ["admin", "editor"],
    Master: ["master", "admin", "developer", "editor"],
  };

  const scopes = roleScopes[role] || roleScopes.Editor;

  // Add custom claims to the token
  event.response.claimsOverrideDetails = {
    claimsToAddOrOverride: {
      companyId,
      role,
      projects,
      scope: scopes.join(" "),
    },
    claimsToSuppress: [],
    groupOverrideDetails: {
      groupsToOverride: [],
      iamRolesToOverride: [],
    },
  };

  console.log(
    "Added claims:",
    JSON.stringify(event.response.claimsOverrideDetails, null, 2)
  );

  return event;
};
