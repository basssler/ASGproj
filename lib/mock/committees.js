export const committees = [
  {
    id: "committee-academic-affairs",
    name: "Academic Affairs Committee",
    description:
      "Reviews academic policy, classroom concerns, and student success legislation.",
    chairSenatorProfileId: "senator-amara",
    isActive: true,
    meetingTime: "Mondays at 4:00 PM",
    activeLegislationCount: 0,
    committeeReportsCount: 0,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "committee-student-affairs",
    name: "Student Affairs Committee",
    description:
      "Considers campus life, student services, and engagement-related proposals.",
    chairSenatorProfileId: "senator-maya",
    isActive: true,
    meetingTime: "Tuesdays at 3:30 PM",
    activeLegislationCount: 0,
    committeeReportsCount: 0,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "committee-finance",
    name: "Finance Committee",
    description:
      "Reviews fiscal matters and funding-related legislative recommendations.",
    chairSenatorProfileId: "senator-luis",
    isActive: true,
    meetingTime: "Wednesdays at 5:00 PM",
    activeLegislationCount: 0,
    committeeReportsCount: 0,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "committee-rules",
    name: "Rules and Procedures Committee",
    description:
      "Maintains procedural recommendations and Senate operating guidance.",
    chairSenatorProfileId: "senator-jackson",
    isActive: true,
    meetingTime: "As scheduled",
    activeLegislationCount: 0,
    committeeReportsCount: 0,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "committee-outreach",
    name: "Outreach Committee",
    description:
      "Coordinates public-facing Senate visibility and constituent communication.",
    chairSenatorProfileId: null,
    isActive: true,
    meetingTime: "To be posted",
    activeLegislationCount: 0,
    committeeReportsCount: 0,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
];

export function findCommitteeById(committeeId) {
  return committees.find((committee) => committee.id === committeeId) || null;
}

export function getActiveCommittees() {
  return committees.filter((committee) => committee.isActive);
}
