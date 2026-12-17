// The question schema and the official CAD blueprint (KB0011498, January 2026) as data.
// See docs/CADPrep-Design.md. Plain data and types only, so scripts/ can import it under Node too.

export interface Ref {
  title: string
  /** https on an allowed ServiceNow host, see ALLOWED_REF_HOSTS */
  url: string
}

export interface Question {
  /** "<objective>-NNN", e.g. "3.2-007". Permanent: progress is keyed by it. */
  id: string
  /** e.g. "3.2"; the domain is derived from it (domainOf) */
  objective: ObjectiveId
  type: 'single' | 'multi'
  /** how many answers to choose: 1 for single, answer.length (2 or more) for multi */
  pick: number
  stem: string
  options: string[]
  /** indices into options */
  answer: number[]
  /** why the right answer is right */
  explanation: string
  /** option index (as a string) -> why that option is wrong; one entry per wrong option */
  whyWrong: Record<string, string>
  refs: Ref[]
}

export const DOMAINS = [
  { id: 1, name: 'Designing and Creating an Application', weight: 20 },
  { id: 2, name: 'Application User Interface', weight: 20 },
  { id: 3, name: 'Security and Restricting Access', weight: 20 },
  { id: 4, name: 'Application Automation', weight: 20 },
  { id: 5, name: 'Working with External Data', weight: 10 },
  { id: 6, name: 'Managing Applications', weight: 10 },
] as const

/** `target` is the planned question count (docs/CADPrep-Plan.md); 300 in all. */
export const OBJECTIVES = [
  { id: '1.1', title: 'Decide if an app is a good fit for ServiceNow', target: 15 },
  { id: '1.2', title: 'Design and implement a data model', target: 15 },
  { id: '1.3', title: 'Create modules', target: 15 },
  { id: '1.4', title: 'Use application scope', target: 15 },
  { id: '2.1', title: 'Create, design and customise forms', target: 12 },
  { id: '2.2', title: 'Add or remove fields on forms and tables', target: 12 },
  { id: '2.3', title: 'Client-side scripts', target: 12 },
  { id: '2.4', title: 'Server-side scripts', target: 12 },
  { id: '2.5', title: "Record Producer as the app's UI", target: 12 },
  { id: '3.1', title: 'Restrict access to applications and modules', target: 15 },
  { id: '3.2', title: 'Create, test and debug Access Controls', target: 15 },
  { id: '3.3', title: 'GlideSystem methods for security', target: 15 },
  { id: '3.4', title: 'Application scope protecting app artifacts', target: 15 },
  { id: '4.1', title: 'Workflow and Flow Designer', target: 15 },
  { id: '4.2', title: 'Application properties', target: 15 },
  { id: '4.3', title: 'Events, scheduled jobs and utility Script Includes', target: 15 },
  { id: '4.4', title: 'Sending and receiving email', target: 15 },
  { id: '5.1', title: 'Import CSV or Excel data', target: 15 },
  { id: '5.2', title: 'REST integration, including testing and debugging', target: 15 },
  { id: '6.1', title: 'Download and install applications', target: 10 },
  { id: '6.2', title: 'Delegated development and code review', target: 10 },
  { id: '6.3', title: 'ServiceNow Git integration', target: 10 },
] as const

export type Domain = (typeof DOMAINS)[number]
export type DomainId = Domain['id']
export type Objective = (typeof OBJECTIVES)[number]
export type ObjectiveId = Objective['id']

export const ALLOWED_REF_HOSTS = [
  'www.servicenow.com',
  'docs.servicenow.com',
  'developer.servicenow.com',
  'learning.servicenow.com',
  'support.servicenow.com',
] as const

/** "3.2" -> 3 */
export function domainOf(objective: ObjectiveId): DomainId {
  return Number(objective.split('.')[0]) as DomainId
}

export function isObjectiveId(s: string): s is ObjectiveId {
  return OBJECTIVES.some((o) => o.id === s)
}
