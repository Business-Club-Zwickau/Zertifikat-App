export type Role = 'member' | 'editor' | 'admin'

export const ROLE_LABELS: Record<Role, string> = {
  member: 'Mitglied',
  editor: 'Redaktion',
  admin: 'Admin',
}
