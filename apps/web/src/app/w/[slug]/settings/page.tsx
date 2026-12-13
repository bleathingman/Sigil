import type { Metadata } from 'next';
import { assignableRoles, canManageMemberWithRole, roleHas } from '@sigil/core/authz';
import { listPendingInvitations } from '@sigil/core/invitations';
import { listMembers } from '@sigil/core/members';
import { PageHeader } from '@/components/dashboard/page-header';
import { DeleteWorkspaceButton } from '@/components/settings/delete-workspace';
import { InviteForm } from '@/components/settings/invite-form';
import {
  MemberRoleSelect,
  RemoveMemberButton,
  RevokeInvitationButton,
} from '@/components/settings/member-actions';
import { WorkspaceGeneralForm } from '@/components/settings/workspace-general-form';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { formatDate } from '@/lib/utils';
import { requireWorkspace } from '@/server/session';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireWorkspace(slug);
  const [members, invitations] = await Promise.all([listMembers(ctx), listPendingInvitations(ctx)]);

  const myRole = ctx.membership.role;
  const canManage = roleHas(myRole, 'members.manage') && ctx.workspace.status === 'ACTIVE';
  const roleOptions = assignableRoles(myRole);
  const ownerCount = members.filter((m) => m.role === 'OWNER').length;

  return (
    <>
      <PageHeader title="Settings" description="Workspace details, members and access." />
      <div className="grid gap-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>General</CardTitle>
            </div>
          </CardHeader>
          <WorkspaceGeneralForm
            slug={slug}
            name={ctx.workspace.name}
            canEdit={roleHas(myRole, 'workspace.update')}
          />
        </Card>

        <Card id="members" className="scroll-mt-6">
          <CardHeader>
            <div>
              <CardTitle>Members</CardTitle>
              <CardDescription>
                Owners can do everything. Admins manage members and integrations. Developers build
                and manage keys. Support can reset devices and end sessions. Viewers read only.
              </CardDescription>
            </div>
          </CardHeader>
          {canManage ? (
            <CardContent className="border-b border-border pb-4">
              <InviteForm slug={slug} roles={roleOptions} />
            </CardContent>
          ) : null}
          <Table>
            <THead>
              <TR className="hover:bg-transparent">
                <TH>Member</TH>
                <TH>Role</TH>
                <TH className="hidden sm:table-cell">Joined</TH>
                <TH className="w-px">
                  <span className="sr-only">Actions</span>
                </TH>
              </TR>
            </THead>
            <TBody>
              {members.map((member) => {
                const isSelf = member.user.id === ctx.actor.userId;
                const manageable =
                  canManage && !isSelf && canManageMemberWithRole(myRole, member.role);
                const lastOwner = member.role === 'OWNER' && ownerCount <= 1;
                return (
                  <TR key={member.id}>
                    <TD>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={member.user.name || member.user.email} />
                        <div className="grid min-w-0 leading-tight">
                          <span className="truncate font-medium">
                            {member.user.name || member.user.email}
                            {isSelf ? (
                              <span className="ml-1.5 text-xs font-normal text-fg-subtle">
                                (you)
                              </span>
                            ) : null}
                          </span>
                          <span className="truncate text-xs text-fg-subtle">
                            {member.user.email}
                          </span>
                        </div>
                      </div>
                    </TD>
                    <TD>
                      <MemberRoleSelect
                        slug={slug}
                        membershipId={member.id}
                        role={member.role}
                        options={roleOptions}
                        disabled={!manageable}
                      />
                    </TD>
                    <TD className="hidden text-fg-muted sm:table-cell">
                      {formatDate(member.createdAt)}
                    </TD>
                    <TD className="text-right">
                      {(manageable || isSelf) && !lastOwner ? (
                        <RemoveMemberButton
                          slug={slug}
                          membershipId={member.id}
                          name={member.user.name || member.user.email}
                          isSelf={isSelf}
                        />
                      ) : null}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>

        {invitations.length > 0 ? (
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Pending invitations</CardTitle>
                <CardDescription>Invitations expire after 7 days.</CardDescription>
              </div>
            </CardHeader>
            <Table>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>Email</TH>
                  <TH>Role</TH>
                  <TH className="hidden sm:table-cell">Expires</TH>
                  <TH className="w-px">
                    <span className="sr-only">Actions</span>
                  </TH>
                </TR>
              </THead>
              <TBody>
                {invitations.map((invitation) => (
                  <TR key={invitation.id}>
                    <TD className="font-medium">{invitation.email}</TD>
                    <TD>
                      <Badge>
                        {invitation.role.charAt(0) + invitation.role.slice(1).toLowerCase()}
                      </Badge>
                    </TD>
                    <TD className="hidden text-fg-muted sm:table-cell">
                      {formatDate(invitation.expiresAt)}
                    </TD>
                    <TD className="text-right">
                      {canManage ? (
                        <RevokeInvitationButton slug={slug} invitationId={invitation.id} />
                      ) : null}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        ) : null}

        {roleHas(myRole, 'workspace.delete') ? (
          <Card className="border-danger/40">
            <CardHeader>
              <div>
                <CardTitle>Delete workspace</CardTitle>
                <CardDescription>
                  Permanently delete {ctx.workspace.name} and everything in it. This cannot be
                  undone.
                </CardDescription>
              </div>
              <DeleteWorkspaceButton slug={slug} name={ctx.workspace.name} />
            </CardHeader>
          </Card>
        ) : null}
      </div>
    </>
  );
}
