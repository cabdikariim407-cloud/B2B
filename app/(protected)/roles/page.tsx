'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Shield, Search, Lock, Unlock, ChevronDown, ChevronRight, Check } from 'lucide-react'
import { PageContainer } from '@/components/shared/PageContainer'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { useAuth } from '@/hooks/useAuth'
import { hasPermission } from '@/lib/permissions'
import { fetchRoles, createRole, updateRole, deleteRole, updateRolePermissions, fetchPermissionGroups } from '@/data/api'
import { PERMISSION_GROUPS } from '@/data/mock/roles'
import type { Role, Permission } from '@/types'

export default function RolesPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const [search, setSearch] = useState('')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [permissionsSheetOpen, setPermissionsSheetOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)
  const [formData, setFormData] = useState({ name: '', description: '' })
  const [selectedPermissions, setSelectedPermissions] = useState<Permission[]>([])
  const [expandedGroups, setExpandedGroups] = useState<string[]>([])

  const canCreate = hasPermission(user, 'roles.create')
  const canUpdate = hasPermission(user, 'roles.update')
  const canDelete = hasPermission(user, 'roles.delete')
  const canManagePermissions = hasPermission(user, 'roles.manage_permissions')

  const { data: rolesData, isLoading } = useQuery({
    queryKey: ['roles', user?.businessId],
    queryFn: () => fetchRoles(user?.businessId),
    enabled: !!user,
  })

  const roles = rolesData?.data ?? []

  const filteredRoles = useMemo(() => {
    if (!search) return roles
    const lower = search.toLowerCase()
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(lower) ||
        r.description?.toLowerCase().includes(lower)
    )
  }, [roles, search])

  const createMutation = useMutation({
    mutationFn: createRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      setCreateDialogOpen(false)
      setFormData({ name: '', description: '' })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Role> }) => updateRole(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      setEditDialogOpen(false)
      setSelectedRole(null)
      setFormData({ name: '', description: '' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      setDeleteDialogOpen(false)
      setSelectedRole(null)
    },
  })

  const permissionsMutation = useMutation({
    mutationFn: ({ id, permissions }: { id: string; permissions: Permission[] }) =>
      updateRolePermissions(id, permissions),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      setPermissionsSheetOpen(false)
      setSelectedRole(null)
      setSelectedPermissions([])
    },
  })

  const handleCreate = () => {
    createMutation.mutate({
      businessId: user?.businessId,
      name: formData.name,
      description: formData.description || undefined,
      permissions: [],
    })
  }

  const handleUpdate = () => {
    if (!selectedRole) return
    updateMutation.mutate({
      id: selectedRole.id,
      data: {
        name: formData.name,
        description: formData.description || undefined,
      },
    })
  }

  const handleDelete = () => {
    if (!selectedRole) return
    deleteMutation.mutate(selectedRole.id)
  }

  const handleSavePermissions = () => {
    if (!selectedRole) return
    permissionsMutation.mutate({
      id: selectedRole.id,
      permissions: selectedPermissions,
    })
  }

  const openEditDialog = (role: Role) => {
    setSelectedRole(role)
    setFormData({ name: role.name, description: role.description || '' })
    setEditDialogOpen(true)
  }

  const openPermissionsSheet = (role: Role) => {
    setSelectedRole(role)
    setSelectedPermissions([...role.permissions])
    setExpandedGroups(PERMISSION_GROUPS.map((g) => g.module))
    setPermissionsSheetOpen(true)
  }

  const openDeleteDialog = (role: Role) => {
    setSelectedRole(role)
    setDeleteDialogOpen(true)
  }

  const togglePermission = (permission: Permission) => {
    setSelectedPermissions((prev) =>
      prev.includes(permission)
        ? prev.filter((p) => p !== permission)
        : [...prev, permission]
    )
  }

  const toggleGroup = (module: string) => {
    setExpandedGroups((prev) =>
      prev.includes(module) ? prev.filter((m) => m !== module) : [...prev, module]
    )
  }

  const toggleAllInGroup = (group: typeof PERMISSION_GROUPS[0]) => {
    const groupPermissions = group.permissions.map((p) => p.key)
    const allSelected = groupPermissions.every((p) => selectedPermissions.includes(p))
    
    if (allSelected) {
      setSelectedPermissions((prev) => prev.filter((p) => !groupPermissions.includes(p)))
    } else {
      setSelectedPermissions((prev) => [
        ...prev.filter((p) => !groupPermissions.includes(p)),
        ...groupPermissions,
      ])
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Role Name',
      sortable: true,
      render: (role: Role) => (
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-slate-400" />
          <span className="font-medium text-foreground">{role.name}</span>
          {role.isSystem && (
            <Lock className="w-3.5 h-3.5 text-amber-500" title="System role" />
          )}
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (role: Role) => (
        <span className="text-muted-foreground text-sm">
          {role.description || '-'}
        </span>
      ),
    },
    {
      key: 'permissions',
      header: 'Permissions',
      render: (role: Role) => (
        <span className="text-sm text-muted-foreground">
          {role.isSystem && !role.businessId
            ? 'All permissions'
            : `${role.permissions.length} permissions`}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (role: Role) => (
        <StatusBadge status={role.isSystem ? 'System' : 'Custom'} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (role: Role) => {
        // Super Admin and Platform Support roles cannot be edited
        const isProtectedSystemRole = role.id === 'role-super-admin' || role.id === 'role-platform-support'
        
        return (
          <div className="flex items-center gap-1">
            {canManagePermissions && !isProtectedSystemRole && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openPermissionsSheet(role)}
                title="Manage permissions"
              >
                <Shield className="w-4 h-4" />
              </Button>
            )}
            {canUpdate && !role.isSystem && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openEditDialog(role)}
                title="Edit role"
              >
                <Pencil className="w-4 h-4" />
              </Button>
            )}
            {canDelete && !role.isSystem && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openDeleteDialog(role)}
                title="Delete role"
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  const stats = [
    { label: 'Total Roles', value: roles.length },
    { label: 'System Roles', value: roles.filter((r) => r.isSystem).length },
    { label: 'Custom Roles', value: roles.filter((r) => !r.isSystem).length },
  ]

  return (
    <PageContainer
      title="Roles"
      description="Manage roles and permissions for your business"
      stats={stats}
    >
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search roles..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        {canCreate && (
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Role
          </Button>
        )}
      </div>

      {/* Table */}
      <DataTable
        columns={columns}
        data={filteredRoles}
        isLoading={isLoading}
        emptyMessage="No roles found"
      />

      {/* Create Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Role</DialogTitle>
            <DialogDescription>
              Create a new custom role for your business
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Role Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Sales Manager"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe the role responsibilities..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!formData.name || createMutation.isPending}
            >
              {createMutation.isPending ? 'Creating...' : 'Create Role'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Role</DialogTitle>
            <DialogDescription>
              Update role details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Role Name</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Sales Manager"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe the role responsibilities..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={!formData.name || updateMutation.isPending}
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Permissions Sheet */}
      <Sheet open={permissionsSheetOpen} onOpenChange={setPermissionsSheetOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Manage Permissions
            </SheetTitle>
            <SheetDescription>
              Configure permissions for {selectedRole?.name}
              {selectedRole?.isSystem && (
                <span className="block mt-1 text-amber-600">
                  This is a system role. Changes to permissions will affect all users with this role.
                </span>
              )}
            </SheetDescription>
          </SheetHeader>

          <div className="py-6 space-y-2">
            {PERMISSION_GROUPS.map((group) => {
              const isExpanded = expandedGroups.includes(group.module)
              const groupPermissions = group.permissions.map((p) => p.key)
              const selectedCount = groupPermissions.filter((p) =>
                selectedPermissions.includes(p)
              ).length
              const allSelected = selectedCount === groupPermissions.length

              return (
                <Collapsible
                  key={group.module}
                  open={isExpanded}
                  onOpenChange={() => toggleGroup(group.module)}
                >
                  <div className="border rounded-lg">
                    <CollapsibleTrigger className="flex items-center justify-between w-full p-3 hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-3">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        )}
                        <span className="font-medium">{group.label}</span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {selectedCount}/{groupPermissions.length}
                      </span>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="px-3 pb-3 space-y-2">
                        {/* Select All in Group */}
                        <div
                          className="flex items-center gap-3 p-2 rounded-md bg-muted/30 cursor-pointer hover:bg-muted/50"
                          onClick={() => toggleAllInGroup(group)}
                        >
                          <Checkbox
                            checked={allSelected}
                            onCheckedChange={() => toggleAllInGroup(group)}
                          />
                          <span className="text-sm font-medium">Select All</span>
                        </div>
                        {/* Individual Permissions */}
                        {group.permissions.map((permission) => (
                          <div
                            key={permission.key}
                            className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/30 cursor-pointer"
                            onClick={() => togglePermission(permission.key)}
                          >
                            <Checkbox
                              checked={selectedPermissions.includes(permission.key)}
                              onCheckedChange={() => togglePermission(permission.key)}
                            />
                            <span className="text-sm">{permission.label}</span>
                          </div>
                        ))}
                      </div>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              )
            })}
          </div>

          <div className="flex gap-3 pt-4 border-t">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setPermissionsSheetOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onClick={handleSavePermissions}
              disabled={permissionsMutation.isPending}
            >
              {permissionsMutation.isPending ? 'Saving...' : 'Save Permissions'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete Role"
        description={`Are you sure you want to delete "${selectedRole?.name}"? This action cannot be undone. Users with this role will need to be reassigned.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  )
}
