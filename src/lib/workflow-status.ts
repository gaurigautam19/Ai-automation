export const WORKFLOW_DEPARTMENTS = [
  'Market Radar',
  'Content Engine',
  'Creative Studio',
] as const;

export type WorkflowStatus =
  | 'completed'
  | 'failed'
  | 'not_started';

export function getWorkflowStatus(
  departments: readonly string[],
  results: readonly { department: string }[],
  failedDepartment?: string
): { department: string; status: WorkflowStatus }[] {
  return departments.map((department) => ({
    department,
    status: results.some((result) => result.department === department)
      ? 'completed'
      : department === failedDepartment
        ? 'failed'
        : 'not_started',
  }));
}