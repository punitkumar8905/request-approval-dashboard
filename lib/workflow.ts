export type Role = 'Creator' | 'Reviewer';
export type Status = 'Draft' | 'Submitted' | 'Approved' | 'Rejected' | 'Cancelled';
export type Action = 'submit' | 'approve' | 'reject' | 'cancel';
export type Actor = { id: string; role: Role };
export type ApprovalRequest = {
  id: string;
  title: string;
  description: string;
  status: Status;
  createdBy: string;
};

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const transitions: Record<Action, { role: Role; from: Status[]; to: Status }> = {
  submit: { role: 'Creator', from: ['Draft'], to: 'Submitted' },
  cancel: { role: 'Creator', from: ['Draft', 'Submitted'], to: 'Cancelled' },
  approve: { role: 'Reviewer', from: ['Submitted'], to: 'Approved' },
  reject: { role: 'Reviewer', from: ['Submitted'], to: 'Rejected' },
};

export function nextStatus(actor: Actor, request: ApprovalRequest, action: Action): Status {
  const rule = transitions[action];
  if (actor.role !== rule.role || (actor.role === 'Creator' && request.createdBy !== actor.id)) {
    throw new ApiError(403, 'FORBIDDEN', 'Your account cannot perform this action.');
  }
  if (!rule.from.includes(request.status)) {
    throw new ApiError(409, 'INVALID_TRANSITION', `Cannot ${action} a request with status ${request.status}.`);
  }
  return rule.to;
}
