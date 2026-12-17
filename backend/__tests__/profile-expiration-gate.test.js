// Ticket 13763122749: PAC staff profile pages answered 404 on all four sites. PAC lists staff with a
// rolling expiration (today's date) but sends them as action "none" unless their record changed, so
// the date the daily sync stored goes stale. The profile gate must not apply to staff, as the login
// gate already does not.
jest.mock('../members-data-methods', () => ({ getMemberBySlug: jest.fn() }));

const { isProfileAllowedByExpiration } = require('../association-expiry');
const { getMemberBySlug } = require('../members-data-methods');
const { getMemberProfileData } = require('../routers/utils');

const NOW = new Date('2026-12-17T15:00:00Z');
const member = (expiration, membertype) => ({
  _id: 'id-1',
  memberId: 1024594,
  url: 'wheatridgewellnessmassage',
  firstName: 'Lara',
  lastName: 'Bracciante',
  associationExpiration: expiration,
  memberships: [
    { association: 'ABMP', membertype, expiration },
    { association: 'ASCP', membertype, expiration },
  ],
  addresses: [],
});

describe('isProfileAllowedByExpiration', () => {
  test('a regular member with a lapsed expiration has no public profile, as before', () => {
    expect(
      isProfileAllowedByExpiration(member(new Date('2026-06-02T00:00:00Z'), 'Professional'), NOW)
    ).toBe(false);
  });

  test('a regular member with a current expiration keeps the profile', () => {
    expect(
      isProfileAllowedByExpiration(member(new Date('2027-03-21T00:00:00Z'), 'Professional'), NOW)
    ).toBe(true);
  });

  test("PAC staff keep the profile with a stale rolling expiration (Lara's 2026-06-02, Amy's 2025-11-18)", () => {
    expect(
      isProfileAllowedByExpiration(member(new Date('2026-06-02T00:00:00Z'), 'PAC STAFF'), NOW)
    ).toBe(true);
    expect(
      isProfileAllowedByExpiration(member(new Date('2025-11-18T00:00:00Z'), 'PAC STAFF'), NOW)
    ).toBe(true);
  });

  test('PAC staff with no stored expiration at all keep the profile', () => {
    expect(isProfileAllowedByExpiration(member(null, 'PAC STAFF'), NOW)).toBe(true);
  });
});

describe('getMemberProfileData', () => {
  beforeEach(() => getMemberBySlug.mockReset());

  test('returns the profile of a PAC staff member whose stored expiration is in the past', async () => {
    getMemberBySlug.mockResolvedValue(member(new Date('2026-06-02T00:00:00Z'), 'PAC STAFF'));
    const profile = await getMemberProfileData('wheatridgewellnessmassage', 'ABMP');
    expect(profile).not.toBeNull();
    expect(profile.url).toBe('wheatridgewellnessmassage');
    expect(profile.isPrivateMember).toBe(true);
  });

  test('still returns null (404) for a regular member whose expiration lapsed', async () => {
    getMemberBySlug.mockResolvedValue(member(new Date('2026-06-02T00:00:00Z'), 'Professional'));
    expect(await getMemberProfileData('someone', 'ABMP')).toBeNull();
  });

  test('dropped members stay out: the slug lookup excludes them before the date check', async () => {
    getMemberBySlug.mockResolvedValue(null);
    expect(await getMemberProfileData('dropped-staff', 'ABMP')).toBeNull();
    expect(getMemberBySlug).toHaveBeenCalledWith(expect.objectContaining({ excludeDropped: true }));
  });
});
