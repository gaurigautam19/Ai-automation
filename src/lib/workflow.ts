/** Read-only planning: this file has no database calls or external side effects. */
export const DEPARTMENTS = [
  'Search Visibility', 'Market Radar', 'Content Engine', 'Creative Studio',
  'Publishing & Social', 'Reviews & Reputation', 'Leads & Conversations', 'Results & ROI',
] as const;
export type Department = typeof DEPARTMENTS[number];
const EVENT_ROUTES: Record<string,Department> = {
  'search demand spikes':'Search Visibility',
  'competitor drops a promo':'Market Radar',
  'one-star review lands':'Reviews & Reputation',
  'content calendar looks thin':'Content Engine',
  'a post goes viral':'Content Engine',
  'ranking drops a page':'Search Visibility',
  'ad creative fatigues':'Creative Studio',
  'dm / lead at 11pm':'Leads & Conversations',
};
export function workflowPlan(event:string, requestedDepartment?:string) {
  const routed=EVENT_ROUTES[event.trim().toLowerCase()];
  const department=(requestedDepartment && DEPARTMENTS.includes(requestedDepartment as Department)
    ? requestedDepartment as Department : routed || 'Content Engine');
  return {
    department,
    source:'Owner-supplied event; no external source verification claimed',
    stages:[
      {name:'Collect', action:'Read owner-supplied information; record provenance and uncertainty'},
      {name:'Score', action:'Prioritize as a proposal, not a verified performance metric'},
      {name:'Brief', action:`Delegate text drafting to ${department}`},
      {name:'Draft', action:'Use the existing OpenAI role instructions to generate reviewable text'},
      {name:'Check', action:'Require factual, brand-voice and budget checks by the owner'},
      {name:'Owner review', action:'Save Pending; only explicit owner decision can approve'},
      {name:'Publish', action:'Never send automatically; separate PUBLISH command and enabled integration required'},
    ],
    automaticPublishing:false,
  };
}
