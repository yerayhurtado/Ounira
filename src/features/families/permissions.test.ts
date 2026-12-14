import {
  assignableKinds,
  assignableRoles,
  canDeleteFamily,
  canLeaveFamily,
  canManageInvitations,
  canRemoveMember,
  canRenameFamily,
  canRevokeInvitation,
  confirmsFamilyName,
  invitableRoles,
} from './permissions';
import { familyRoles, type FamilyRole } from './types';

const other = (role: FamilyRole) => ({ role, isSelf: false });

describe('family permissions', () => {
  it('lets only owners and admins rename the family and manage invitations', () => {
    expect(familyRoles.filter(canRenameFamily)).toEqual(['owner', 'admin']);
    expect(familyRoles.filter(canManageInvitations)).toEqual(['owner', 'admin']);
  });

  it('lets the owner invite any role and an admin only members and viewers', () => {
    expect(invitableRoles('owner')).toEqual(['member', 'viewer', 'admin']);
    expect(invitableRoles('admin')).toEqual(['member', 'viewer']);
    expect(invitableRoles('member')).toEqual([]);
    expect(invitableRoles('viewer')).toEqual([]);
  });

  it('lets an admin revoke member and viewer invitations but not admin ones', () => {
    expect(canRevokeInvitation('owner', 'admin')).toBe(true);
    expect(canRevokeInvitation('admin', 'viewer')).toBe(true);
    expect(canRevokeInvitation('admin', 'admin')).toBe(false);
    expect(canRevokeInvitation('member', 'viewer')).toBe(false);
  });

  it('never offers the owner role and never lets anyone change the owner', () => {
    for (const actor of familyRoles) {
      expect(assignableRoles(actor, other('owner'))).toEqual([]);
      for (const target of familyRoles) {
        expect(assignableRoles(actor, other(target))).not.toContain('owner');
      }
    }
  });

  it('never lets anyone change their own role', () => {
    for (const role of familyRoles) {
      expect(assignableRoles(role, { role, isSelf: true })).toEqual([]);
    }
  });

  it('lets the owner assign admin, member or viewer to anyone else', () => {
    expect(assignableRoles('owner', other('viewer'))).toEqual(['admin', 'member', 'viewer']);
    expect(assignableRoles('owner', other('admin'))).toEqual(['admin', 'member', 'viewer']);
  });

  it('limits an admin to moving people between member and viewer', () => {
    expect(assignableRoles('admin', other('member'))).toEqual(['member', 'viewer']);
    expect(assignableRoles('admin', other('viewer'))).toEqual(['member', 'viewer']);
    expect(assignableRoles('admin', other('admin'))).toEqual([]);
  });

  it('gives members and viewers no way to change roles or remove people', () => {
    for (const actor of ['member', 'viewer'] as const) {
      for (const target of familyRoles) {
        expect(assignableRoles(actor, other(target))).toEqual([]);
        expect(canRemoveMember(actor, other(target))).toBe(false);
      }
    }
  });

  it('lets the owner remove anyone else, and an admin only members and viewers', () => {
    expect(familyRoles.filter((role) => canRemoveMember('owner', other(role)))).toEqual([
      'admin',
      'member',
      'viewer',
    ]);
    expect(familyRoles.filter((role) => canRemoveMember('admin', other(role)))).toEqual([
      'member',
      'viewer',
    ]);
    expect(canRemoveMember('owner', { role: 'owner', isSelf: true })).toBe(false);
  });

  it('does not offer admin for someone the family looks after', () => {
    expect(assignableRoles('owner', { ...other('member'), kind: 'child' })).toEqual([
      'member',
      'viewer',
    ]);
    expect(assignableRoles('owner', { ...other('viewer'), kind: 'elder' })).toEqual([
      'member',
      'viewer',
    ]);
  });

  it('lets the owner and admins choose the kind of members and viewers', () => {
    expect(assignableKinds('owner', other('member'))).toEqual(['adult', 'child', 'elder']);
    expect(assignableKinds('admin', other('viewer'))).toEqual(['adult', 'child', 'elder']);
  });

  it('keeps whoever administers the family an adult, and nobody changes their own kind', () => {
    expect(assignableKinds('owner', other('admin'))).toEqual([]);
    expect(assignableKinds('admin', other('owner'))).toEqual([]);
    expect(assignableKinds('owner', { role: 'owner', isSelf: true })).toEqual([]);
    expect(assignableKinds('admin', { role: 'member', isSelf: true })).toEqual([]);
  });

  it('does not let members or viewers choose anyone’s kind', () => {
    expect(assignableKinds('member', other('viewer'))).toEqual([]);
    expect(assignableKinds('viewer', other('member'))).toEqual([]);
  });

  it('lets everyone but the owner leave', () => {
    expect(familyRoles.filter((role) => canLeaveFamily(role))).toEqual([
      'admin',
      'member',
      'viewer',
    ]);
  });

  it('does not let a child leave on their own: an adult takes them out', () => {
    expect(canLeaveFamily('member', 'child')).toBe(false);
    expect(canLeaveFamily('viewer', 'child')).toBe(false);
    expect(canLeaveFamily('member', 'elder')).toBe(true);
  });
});

describe('deleting a family', () => {
  it("is the owner's alone", () => {
    expect(canDeleteFamily('owner')).toBe(true);
    expect(canDeleteFamily('admin')).toBe(false);
    expect(canDeleteFamily('member')).toBe(false);
    expect(canDeleteFamily('viewer')).toBe(false);
  });

  it('asks for the name of the family, whatever the capitals or the spaces around it', () => {
    expect(confirmsFamilyName('  casa vila ', 'Casa Vila')).toBe(true);
    expect(confirmsFamilyName('Casa', 'Casa Vila')).toBe(false);
    expect(confirmsFamilyName('', 'Casa Vila')).toBe(false);
  });
});
