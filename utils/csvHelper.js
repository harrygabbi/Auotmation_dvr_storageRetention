const fs = require('fs');
const path = require('path');

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function fileExists(filePath) {
  return fs.existsSync(filePath);
}

function escapeCsv(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function appendDeviceRow(filePath, row) {
  ensureDir(filePath);

  const headers = ['timestamp', 'used_gb', 'total_gb', 'status', 'raw_capacity'];

  if (!fileExists(filePath)) {
    fs.writeFileSync(filePath, headers.join(',') + '\n');
  }

  const line = [
    escapeCsv(row.timestamp),
    escapeCsv(row.usedGb),
    escapeCsv(row.totalGb),
    escapeCsv(row.status),
    escapeCsv(row.rawCapacity)
  ].join(',') + '\n';

  fs.appendFileSync(filePath, line);
}

function getHourStamp() {
  const now = new Date();

  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');

  return `${yyyy}-${mm}-${dd}_${hh}-00`;
}

module.exports = { appendDeviceRow, getHourStamp };