/**
 * Summary of a college's students who applied to open (off-campus) drives.
 * "active" means the company is still looking at them.
 */
const ACTIVE = ['applied', 'shortlisted', 'interview'];

function summariseOffCampus(applications = []) {
  const summary = { total: applications.length, active: 0, selected: 0, rejected: 0, students: 0, companies: 0 };
  const students = new Set();
  const companies = new Set();
  applications.forEach((a) => {
    if (ACTIVE.includes(a.status)) summary.active += 1;
    else if (a.status === 'selected') summary.selected += 1;
    else if (a.status === 'rejected') summary.rejected += 1;
    const sid = a.student?._id || a.student;
    if (sid) students.add(String(sid));
    const cid = a.drive?.company?._id || a.drive?.company;
    if (cid) companies.add(String(cid));
  });
  summary.students = students.size;
  summary.companies = companies.size;
  return summary;
}

module.exports = { summariseOffCampus };
