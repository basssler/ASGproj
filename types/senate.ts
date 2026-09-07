export type ActiveStatus = "active" | "inactive";
export type CommitteeRole = "member" | "chair";
export type CommitteeConfirmationStatus =
  | "pending_confirmation"
  | "self_confirmed"
  | "admin_verified"
  | "admin_corrected";

export interface SenatorProfile {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  uarkEmail: string;
  constituency: string;
  senateRole: string;
  term: string;
  activeStatus: ActiveStatus;
  votingEligible: boolean;
  profileConfirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Committee {
  id: string;
  name: string;
  description: string;
  chairSenatorProfileId: string | null;
  isActive: boolean;
  meetingTime: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommitteeMembership {
  id: string;
  senatorProfileId: string;
  committeeId: string;
  committeeRole: CommitteeRole;
  confirmationStatus: CommitteeConfirmationStatus;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type BillStatus =
  | "Draft Submitted"
  | "Filed by Pro Tempore"
  | "Under Chair Review"
  | "Rejected for Revision"
  | "Resubmitted"
  | "Accepted for First Reading"
  | "Scheduled for First Reading"
  | "First Reading Completed"
  | "Referred to Committee"
  | "Committee Report Pending"
  | "Committee Report Submitted"
  | "Scheduled for Second Reading / Vote"
  | "Live Vote Open"
  | "Vote Closed"
  | "Passed"
  | "Failed"
  | "Other Final Result"
  | "Public Record Published";

export interface Bill {
  id: string;
  billNumber: string;
  session: string;
  title: string;
  billType: string;
  sponsorSenatorProfileId: string;
  assignedCommitteeId: string;
  status: BillStatus;
  currentRevisionId: string;
  firstReadingMeetingId?: string | null;
  secondReadingMeetingId?: string | null;
  committeeReportId?: string | null;
  finalResult: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BillRevision {
  id: string;
  billId: string;
  revisionNumber: number;
  documentUrl: string;
  plainEnglishSummary: string;
  changeSummary: string;
  notesToReviewers: string;
  createdByUserId: string;
  acceptedForFirstReadingAt: string | null;
  createdAt: string;
}

export interface BillStatusEvent {
  id: string;
  billId: string;
  fromStatus: BillStatus | null;
  toStatus: BillStatus;
  actorUserId: string;
  reason: string;
  notes: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUserId: string;
  actionType: string;
  entityType: string;
  entityId: string;
  oldValue: string | null;
  newValue: string;
  reason: string;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export type CommitteeReportStatus = "draft" | "submitted" | "revised";

export interface CommitteeReport {
  id: string;
  billId: string;
  committeeId: string;
  meetingId: string | null;
  reportTitle: string;
  recommendation: string;
  committeeYesCount: number;
  committeeNoCount: number;
  committeeAbstainCount: number;
  reportText: string;
  amendmentsSummary: string;
  status: CommitteeReportStatus;
  submittedByUserId: string;
  submittedAt: string;
  deliveredBeforeSecondReadingAt: string | null;
  createdAt: string;
  updatedAt: string;
}
