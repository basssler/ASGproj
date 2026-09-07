import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderCommitteeDirectory } from "../components/committees/committee-directory.js";
import { renderSenatorOnboarding } from "../components/onboarding/senator-onboarding.js";
import { committees } from "../lib/mock/committees.js";
import { committeeMemberships } from "../lib/mock/committee-memberships.js";
import { senators, findSenatorByUserId } from "../lib/mock/senators.js";
import { ROLES, users } from "../lib/mock/users.js";
import {
  canConfirmOwnCommittee,
  canSeeAdminControls,
  canSubmitBillEventually,
  canViewCommitteeDirectory,
  canViewPublicCommitteeDirectory,
  canVoteEventually,
  isAdmin,
  isPublicViewer,
  isReviewer,
  isSenator,
} from "../lib/permissions.js";

const REQUIRED_COPY = [
  "Confirm Assigned Committee",
  "Confirm the committee you have already been assigned to.",
];

const FORBIDDEN_COPY = [
  "Apply for a committee",
  "Choose your committee",
  "Request committee placement",
];

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function getUserByRole(role) {
  return users.find((user) => user.role === role);
}

function getMembershipForSenator(senatorProfile) {
  return (
    committeeMemberships.find(
      (membership) => membership.senatorProfileId === senatorProfile?.id,
    ) || null
  );
}

function readImplementationText() {
  const roots = ["components", "lib", "types", "index.html", "main.js", "styles.css"];
  const files = [];

  for (const root of roots) {
    collectFiles(root, files);
  }

  return files.map((file) => readFileSync(file, "utf8")).join("\n");
}

function collectFiles(path, files) {
  const stats = statSync(path);
  if (stats.isFile()) {
    files.push(path);
    return;
  }

  for (const entry of readdirSync(path)) {
    collectFiles(join(path, entry), files);
  }
}

const senatorUser = getUserByRole("Senator");
const publicUser = getUserByRole("Public Viewer");
const chairUser = getUserByRole("Chair of Senate");
const proTemporeUser = getUserByRole("Pro Tempore");
const adminUser = getUserByRole("Admin");
const inactiveUser = users.find((user) => user.id === "user-inactive-noah");
const senatorProfile = findSenatorByUserId(senatorUser.id);
const senatorMembership = getMembershipForSenator(senatorProfile);
const inactiveProfile = findSenatorByUserId(inactiveUser.id);

const onboardingHtml = renderSenatorOnboarding({
  user: senatorUser,
  senatorProfile,
  membership: senatorMembership,
});
const directoryHtml = renderCommitteeDirectory({ user: senatorUser });
const publicDirectoryHtml = renderCommitteeDirectory({ user: publicUser });
const implementationText = readImplementationText();

for (const copy of REQUIRED_COPY) {
  assert(onboardingHtml.includes(copy), `Missing required onboarding wording: ${copy}`);
}

for (const copy of FORBIDDEN_COPY) {
  assert(
    !implementationText.includes(copy),
    `Forbidden committee application wording appears in implementation: ${copy}`,
  );
}

for (const role of [
  "Senator",
  "Committee Chair",
  "Chair of Senate",
  "Pro Tempore",
  "Admin",
  "Public Viewer",
]) {
  assert(ROLES.includes(role), `Role missing from centralized role list: ${role}`);
  assert(users.some((user) => user.role === role), `No mock user for role: ${role}`);
}

assert(isSenator(senatorUser), "Senator user should satisfy isSenator");
assert(isReviewer(chairUser), "Luis, Chair of Senate should satisfy isReviewer");
assert(isReviewer(proTemporeUser), "Jackson, Pro Tempore should satisfy isReviewer");
assert(isAdmin(adminUser), "Admin user should satisfy isAdmin");
assert(isPublicViewer(publicUser), "Public user should satisfy isPublicViewer");
assert(!canSeeAdminControls(publicUser), "Public Viewer must not see admin controls");
assert(!canSeeAdminControls(senatorUser), "Senator must not see admin controls");
assert(canSeeAdminControls(adminUser), "Admin should see admin controls");
assert(
  canConfirmOwnCommittee(senatorUser, senatorProfile, { ...senatorMembership, confirmationStatus: "pending_confirmation" }),
  "Senator with pending assignment should be able to confirm own committee",
);
assert(!canVoteEventually(inactiveUser, inactiveProfile), "Inactive senator must not be voting eligible");
assert(
  !canSubmitBillEventually(inactiveUser, inactiveProfile),
  "Inactive senator must not be bill-submission eligible",
);
assert(canViewCommitteeDirectory(senatorUser), "Senator should see internal committee directory");
assert(
  canViewPublicCommitteeDirectory(publicUser),
  "Public Viewer should see public-safe committee directory",
);

for (const committee of committees) {
  assert(directoryHtml.includes(committee.name), `Directory missing committee: ${committee.name}`);
}

assert(directoryHtml.includes("Chair"), "Directory should include committee chair field");
assert(directoryHtml.includes("Members"), "Directory should include members section");
assert(directoryHtml.includes("Active legislation"), "Directory missing active legislation placeholder/count");
assert(directoryHtml.includes("Committee reports"), "Directory missing committee reports placeholder/count");
assert(
  directoryHtml.includes("No members are currently listed for this committee."),
  "Directory should include no-members empty state",
);
assert(
  publicDirectoryHtml.includes("Committee Directory"),
  "Public Viewer should receive public-safe committee directory",
);
assert(
  !publicDirectoryHtml.includes("Admin correction placeholder"),
  "Public-safe directory must hide admin correction placeholders",
);
assert(
  senators.some((senator) => senator.activeStatus === "inactive" && !senator.votingEligible),
  "Mock data should include an inactive senator who is not voting eligible",
);

if (failures.length) {
  console.error("Milestone 1 validation failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Milestone 1 validation passed.");
