export const publicBillRecords = [];

export function findPublicBillRecordById(recordId) {
  return publicBillRecords.find((record) => record.id === recordId) || null;
}

export function findPublicBillRecordByBillId(billId) {
  return publicBillRecords.find((record) => record.billId === billId) || null;
}
