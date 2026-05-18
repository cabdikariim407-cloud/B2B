import type { Role, Permission } from '@/types'
import { MOCK_ROLES, PERMISSION_GROUPS } from '@/data/mock/roles'
import { delay, successResponse, generateId } from '@/data/helpers'

let roleStore = [...MOCK_ROLES]

export const fetchRoles = async (businessId?: string) => {
  await delay()
  let roles = [...roleStore]
  
  // Filter by business (include system roles without businessId and business-specific roles)
  if (businessId) {
    roles = roles.filter((r) => !r.businessId || r.businessId === businessId)
  }
  
  return successResponse(roles)
}

export const fetchRole = async (id: string) => {
  await delay()
  const role = roleStore.find((r) => r.id === id)
  if (!role) throw new Error(`Role ${id} not found`)
  return successResponse(role)
}

export const createRole = async (data: Omit<Role, 'id' | 'createdAt' | 'updatedAt' | 'isSystem'>) => {
  await delay()
  const now = new Date().toISOString()
  const newRole: Role = {
    ...data,
    id: generateId('role'),
    isSystem: false,
    createdAt: now,
    updatedAt: now,
  }
  roleStore = [newRole, ...roleStore]
  return successResponse(newRole, 'Role created successfully')
}

export const updateRole = async (id: string, data: Partial<Omit<Role, 'id' | 'createdAt' | 'isSystem'>>) => {
  await delay()
  const idx = roleStore.findIndex((r) => r.id === id)
  if (idx === -1) throw new Error(`Role ${id} not found`)
  
  const role = roleStore[idx]
  
  // System roles cannot have their name changed but can have permissions updated
  if (role.isSystem && data.name && data.name !== role.name) {
    throw new Error('Cannot rename system roles')
  }
  
  roleStore[idx] = {
    ...role,
    ...data,
    updatedAt: new Date().toISOString(),
  }
  return successResponse(roleStore[idx], 'Role updated successfully')
}

export const deleteRole = async (id: string) => {
  await delay()
  const role = roleStore.find((r) => r.id === id)
  if (!role) throw new Error(`Role ${id} not found`)
  if (role.isSystem) throw new Error('Cannot delete system roles')
  
  roleStore = roleStore.filter((r) => r.id !== id)
  return successResponse(null, 'Role deleted successfully')
}

export const updateRolePermissions = async (id: string, permissions: Permission[]) => {
  await delay()
  const idx = roleStore.findIndex((r) => r.id === id)
  if (idx === -1) throw new Error(`Role ${id} not found`)
  
  roleStore[idx] = {
    ...roleStore[idx],
    permissions,
    updatedAt: new Date().toISOString(),
  }
  return successResponse(roleStore[idx], 'Permissions updated successfully')
}

export const fetchPermissionGroups = async () => {
  await delay(100)
  return successResponse(PERMISSION_GROUPS)
}
