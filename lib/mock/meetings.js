export const meetings = [
  {
    id: "meeting-2026-05-21",
    title: "ASG Senate Regular Meeting",
    meetingDate: "2026-05-21",
    startTime: "18:00",
    location: "Arkansas Union Senate Chamber",
    status: "Completed",
    agendaPublishedAt: "2026-05-20T18:00:00.000Z",
    quorumRequired: 2,
    senatorsPresentCount: 21,
    createdAt: "2026-05-18T09:00:00.000Z",
    updatedAt: "2026-05-21T19:30:00.000Z",
  },
  {
    id: "meeting-2026-05-28",
    title: "ASG Senate Regular Meeting",
    meetingDate: "2026-05-28",
    startTime: "18:00",
    location: "Arkansas Union Senate Chamber",
    status: "Scheduled",
    agendaPublishedAt: "2026-05-27T18:00:00.000Z",
    quorumRequired: 2,
    senatorsPresentCount: 0,
    createdAt: "2026-05-22T09:00:00.000Z",
    updatedAt: "2026-05-25T14:00:00.000Z",
  },
];

export function findMeetingById(meetingId) {
  return meetings.find((meeting) => meeting.id === meetingId) || null;
}
