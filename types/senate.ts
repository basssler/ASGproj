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
