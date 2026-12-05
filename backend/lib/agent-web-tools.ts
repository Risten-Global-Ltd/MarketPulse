// Registers web research as an authorised, server-side tool for the MarketPulse agents.
// Call agentWebResearch ONLY from trusted server-side orchestration after verifying
// the user session and the agent's tool permission.

import { marketPulseSearch } from "./marketpulse-search";

export const MARKETPULSE_AGENTS = {
  sophia: { name: "Sophia Chen", role: "Digital Asset Research Analyst" },
  marcus: { name: "Marcus Reed", role: "Quantitative Trading Strategist" },
  daniel: { name: "Daniel Brooks", role: "Portfolio Intelligence Manager" },
  victoria: { name: "Victoria Hayes", role: "Chief Risk Analyst" },
  alexander: { name: "Alexander Grant", role: "Chief Intelligence Coordinator" },
} as const;

export type AgentId = keyof typeof MARKETPULSE_AGENTS;

// Default permissions for the five named specialists. Custom agents are granted
// the tool through database-backed permissions (see permissions.ts).
export const DEFAULT_AGENT_RESEARCH_PERMISSIONS: Record<AgentId, boolean> = {
  sophia: true,
  marcus: true,
  daniel: true,
  victoria: true,
  alexander: true,
};

export function isKnownAgent(agentId: string): agentId is AgentId {
  return agentId in MARKETPULSE_AGENTS;
}

export async function agentWebResearch(agentId: AgentId, query: string, maxResults = 10) {
  const agent = MARKETPULSE_AGENTS[agentId];
  if (!agent) throw new Error("Unknown agent");

  const research = await marketPulseSearch(query, maxResults);

  // Research integrity: results are DISCOVERY MATERIAL, not verified facts.
  // The orchestrator must not substitute snippets for live prices, funding rates,
  // liquidation calculations or validated simulation data.
  return {
    agentId,
    agentName: agent.name,
    role: agent.role,
    integrity: "Discovery material — verify consequential claims against primary sources.",
    ...research,
  };
}
