import { describe, it, expect } from 'vitest';
import { filterOffCampus } from './offCampusActivity';

const apps = [
  { _id: '1', status: 'applied', student: { enrollmentNo: 'EN1', user: { name: 'Asha Rao' } }, drive: { role: 'Backend developer', company: { name: 'DasInfomedia' } } },
  { _id: '2', status: 'selected', student: { enrollmentNo: 'EN2', user: { name: 'Ravi Shah' } }, drive: { role: 'QA', company: { name: 'Nexa' } } },
  { _id: '3', status: 'rejected', student: { enrollmentNo: 'EN3', user: { name: 'Mira Das' } }, drive: { role: 'QA', company: { name: 'Nexa' } } },
];

describe('filterOffCampus', () => {
  it('returns everything by default', () => {
    expect(filterOffCampus(apps)).toHaveLength(3);
  });
  it('filters by status group', () => {
    expect(filterOffCampus(apps, { status: 'active' }).map((a) => a._id)).toEqual(['1']);
    expect(filterOffCampus(apps, { status: 'selected' }).map((a) => a._id)).toEqual(['2']);
    expect(filterOffCampus(apps, { status: 'rejected' }).map((a) => a._id)).toEqual(['3']);
  });
  it('searches name, roll number, company and role', () => {
    expect(filterOffCampus(apps, { search: 'ravi' })).toHaveLength(1);
    expect(filterOffCampus(apps, { search: 'en3' })).toHaveLength(1);
    expect(filterOffCampus(apps, { search: 'nexa' })).toHaveLength(2);
    expect(filterOffCampus(apps, { search: 'backend' })).toHaveLength(1);
    expect(filterOffCampus(apps, { search: 'zzz' })).toHaveLength(0);
  });
});
