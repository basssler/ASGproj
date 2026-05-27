export const voteRecords = [
  record("vote-record-parking-maya", "vote-parking-safety-1", "senator-maya", "Yes", "2026-05-21T18:42:00.000Z"),
  record("vote-record-parking-amara", "vote-parking-safety-1", "senator-amara", "Yes", "2026-05-21T18:42:30.000Z"),
  record("vote-record-parking-luis", "vote-parking-safety-1", "senator-luis", "Yes", "2026-05-21T18:43:00.000Z"),
  record("vote-record-parking-jackson", "vote-parking-safety-1", "senator-jackson", "No", "2026-05-21T18:43:30.000Z"),
];

export function findVoteRecordsBySessionId(voteSessionId) {
  return voteRecords.filter((record) => record.voteSessionId === voteSessionId);
}

export function findCurrentVoteRecord(voteSessionId, senatorProfileId) {
  return (
    voteRecords.find(
      (record) =>
        record.voteSessionId === voteSessionId &&
        record.senatorProfileId === senatorProfileId &&
        record.isCurrent,
    ) || null
  );
}

function record(id, voteSessionId, senatorProfileId, choice, submittedAt) {
  return {
    id,
    voteSessionId,
    senatorProfileId,
    choice,
    isCurrent: true,
    submittedAt,
    updatedAt: submittedAt,
    correctedByUserId: null,
    correctionReason: null,
  };
}
