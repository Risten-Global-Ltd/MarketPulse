// Per-agent tool permissions. The five named specialists have web research by
// default. Custom agents receive it only when the user enables it — back this
// with your database in production (the customAllowed map stands in for that).

import { DEFAULT_AGENT_RESEARCH_PERMISSIONS, isKnownAgent } from "./agent-web-tools";

export function agentMayResearch(
  agentId: string,
  customAllowed: Record<string, boolean> = {}
): boolean {
  if (isKnownAgent(agentId)) {
    return DEFAULT_AGENT_RESEARCH_PERMISSIONS[agentId];
  }
  // Custom agent: only if explicitly granted (persist this in your DB).
  return customAllowed[agentId] === true;
}
