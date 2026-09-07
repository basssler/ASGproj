export const committees = [
  committee(
    "committee-academics",
    "Academics Committee",
    "Addresses academic concerns and reviews legislation concerning academic policy and student success.",
    "senator-amara",
    "Mondays at 4:00 PM",
  ),
  committee(
    "committee-appropriations",
    "Appropriations Committee",
    "Deliberates on financial matters within the Senate's authority and reports recommendations to the Senate.",
    null,
    "As scheduled",
  ),
  committee(
    "committee-campus-life",
    "Campus Life Committee",
    "Addresses student life, belonging, safety, and the general well-being of University of Arkansas students.",
    "senator-maya",
    "Mondays at 5:00 PM",
  ),
  committee(
    "committee-ethics",
    "Ethics Committee",
    "Handles internal Senate elections, ethics complaints, and other matters within its governing authority.",
    null,
    "As called",
  ),
  committee(
    "committee-infrastructure",
    "Infrastructure Committee",
    "Addresses campus facilities, parking and transit, accessibility, sustainability, and related concerns.",
    null,
    "Wednesdays at 5:00 PM",
  ),
  committee(
    "committee-internal-affairs",
    "Internal Affairs Committee",
    "Reviews proposed governing-document changes and identifies conflicts with controlling ASG authority.",
    null,
    "Thursdays at 4:00 PM",
  ),
  committee(
    "committee-programming",
    "Programming Committee",
    "Plans Senate presentations, outreach, service, collaboration, and participation opportunities.",
    null,
    "First Thursday of each month",
  ),
  committee(
    "committee-research",
    "Research Committee",
    "Investigates issues affecting undergraduate students and reports its findings to the Senate.",
    "senator-jackson",
    "Fridays at 3:00 PM",
  ),
];

export function findCommitteeById(committeeId) {
  return committees.find((committeeItem) => committeeItem.id === committeeId) || null;
}

export function getActiveCommittees() {
  return committees.filter((committeeItem) => committeeItem.isActive);
}

function committee(id, name, description, chairSenatorProfileId, meetingTime) {
  return {
    id,
    name,
    description,
    chairSenatorProfileId,
    isActive: true,
    meetingTime,
    activeLegislationCount: 0,
    committeeReportsCount: 0,
    createdAt: "2026-08-15T14:00:00.000Z",
    updatedAt: "2026-08-15T14:00:00.000Z",
  };
}
