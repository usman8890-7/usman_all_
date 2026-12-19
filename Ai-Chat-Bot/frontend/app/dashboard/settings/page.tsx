'use client';

import * as React from 'react';
import { useStore } from '../../../store/useStore';
import { Card, Button, Badge, Input, Modal } from '../../../components/ui/core';
import { 
  Key, 
  Palette, 
  Code, 
  Plus, 
  Eye, 
  EyeOff, 
  Trash2, 
  Copy, 
  Check, 
  Smartphone,
  Globe,
  User as UserIcon,
  Shield,
  CreditCard,
  Bell,
  Loader2,
  Edit3,
  Search,
  Download
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../../../lib/utils';
import { useAuth } from '../../../providers/AuthProvider';
import { UserService } from '../../../services/user.service';
import { BillingService } from '../../../services/billing.service';
import { UserRole, UserStatus } from '../../../types';

export default function SettingsPage() {
  const { settings, updateSettings, generateApiKey, revokeApiKey } = useStore();
  const { user, refreshUser } = useAuth();

  const [activeTab, setActiveTab] = React.useState<'profile' | 'users' | 'billing' | 'branding' | 'api' | 'embed'>('profile');

  // Sync tab with URL search query parameter on load
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab && ['profile', 'users', 'billing', 'branding', 'api', 'embed'].includes(tab)) {
        setActiveTab(tab as any);
      }
    }
  }, []);

  // Profile states
  const [profileName, setProfileName] = React.useState(user?.name || '');
  const [profileEmail, setProfileEmail] = React.useState(user?.email || '');
  const [avatarPreview, setAvatarPreview] = React.useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [isChangingPassword, setIsChangingPassword] = React.useState(false);
  const [notifyCrawl, setNotifyCrawl] = React.useState(true);
  const [notifyTraining, setNotifyTraining] = React.useState(true);
  const [notifyAnalytics, setNotifyAnalytics] = React.useState(false);

  // Branding states
  const [agentNameInput, setAgentNameInput] = React.useState(settings.chatWidgetHeader || '');
  const [welcomeTextInput, setWelcomeTextInput] = React.useState(settings.chatWelcomeMessage || '');
  const [brandColorInput, setBrandColorInput] = React.useState(settings.primaryColor || '');

  // Embed script configurations
  const [widgetPosition, setWidgetPosition] = React.useState<'right' | 'left'>('right');
  const [showIndicator, setShowIndicator] = React.useState(true);
  const [copiedEmbed, setCopiedEmbed] = React.useState(false);

  // API Key states
  const [newKeyName, setNewKeyName] = React.useState('');
  const [revealedKeys, setRevealedKeys] = React.useState<string[]>([]);

  // User management states
  const [usersList, setUsersList] = React.useState<any[]>([]);
  const [userSearch, setUserSearch] = React.useState('');
  const [userRoleFilter, setUserRoleFilter] = React.useState<string>('All');
  const [userStatusFilter, setUserStatusFilter] = React.useState<string>('All');
  const [selectedUserForEdit, setSelectedUserForEdit] = React.useState<any | null>(null);
  const [isEditUserOpen, setIsEditUserOpen] = React.useState(false);
  const [editUserRole, setEditUserRole] = React.useState<UserRole>('agent');
  const [editUserStatus, setEditUserStatus] = React.useState<UserStatus>('active');
  const [isLoadingUsers, setIsLoadingUsers] = React.useState(false);

  // Billing states
  const [billingDetails, setBillingDetails] = React.useState<any | null>(null);
  const [isLoadingBilling, setIsLoadingBilling] = React.useState(false);

  // Fetch users callbacks
  const fetchUsersList = React.useCallback(async () => {
    setIsLoadingUsers(true);
    try {
      const data = await UserService.getUsers(userSearch, userRoleFilter, userStatusFilter);
      setUsersList(data);
    } catch (err) {
      toast.error('Failed to load team users.');
    } finally {
      setIsLoadingUsers(false);
    }
  }, [userSearch, userRoleFilter, userStatusFilter]);

  // Fetch billing callbacks
  const fetchBilling = React.useCallback(async () => {
    setIsLoadingBilling(true);
    try {
      const data = await BillingService.getBillingDetails();
      setBillingDetails(data);
    } catch (err) {
      toast.error('Failed to retrieve billing info.');
    } finally {
      setIsLoadingBilling(false);
    }
  }, []);

  React.useEffect(() => {
    if (activeTab === 'users') {
      fetchUsersList();
    } else if (activeTab === 'billing') {
      fetchBilling();
    }
  }, [activeTab, fetchUsersList, fetchBilling]);

  // Handlers
  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings('chatWidgetHeader', agentNameInput);
    updateSettings('chatWelcomeMessage', welcomeTextInput);
    updateSettings('primaryColor', brandColorInput);
    toast.success('Agent branding parameters updated! Changes will sync in your widget preview.');
  };

  const handleGenerateKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) {
      toast.error('Please enter a descriptive label for this key!');
      return;
    }
    generateApiKey(newKeyName);
    setNewKeyName('');
    toast.success('API credential successfully generated.');
  };

  const handleRevokeKey = (id: string) => {
    if (confirm('Are you sure you want to revoke this API credential? Submitting will immediately drop active widget endpoints.')) {
      revokeApiKey(id);
      toast.success('API Key revoked.');
    }
  };

  const handleToggleReveal = (id: string) => {
    setRevealedKeys((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyKey = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('API credential token copied to clipboard!');
  };

  const apiKeys = settings.apiKeyList || [];

  const embedScript = `<script 
  src="https://cdn.enterprise-ai.com/widget.v1.js" 
  data-id="${apiKeys[0]?.key || 'ea_live_YOUR_KEY'}" 
  data-position="${widgetPosition}"
  data-indicator="${showIndicator}"
  data-color="${brandColorInput}">
</script>`;

  const handleCopyEmbed = () => {
    navigator.clipboard.writeText(embedScript);
    setCopiedEmbed(true);
    toast.success('Script tag copied successfully!');
    setTimeout(() => setCopiedEmbed(false), 2000);
  };

  return (
    <div className="space-y-6 md:space-y-8 animate-fade-in">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-main">System Settings</h1>
        <p className="text-xs text-text-muted mt-1">Configure branding overrides, update access credentials, and generate JS embed tags.</p>
      </div>

      {/* Tabs list */}
      <div className="flex border-b border-border-light space-x-6 text-xs font-semibold text-text-muted shrink-0 overflow-x-auto pb-0.5">
        <button
          onClick={() => setActiveTab('profile')}
          className={cn(
            "pb-3.5 border-b-2 transition-all cursor-pointer whitespace-nowrap",
            activeTab === 'profile' ? "border-primary text-primary" : "border-transparent hover:text-text-main"
          )}
        >
          <span className="flex items-center space-x-2">
            <UserIcon className="w-4 h-4" />
            <span>My Profile</span>
          </span>
        </button>

        {user?.role === 'admin' && (
          <button
            onClick={() => setActiveTab('users')}
            className={cn(
              "pb-3.5 border-b-2 transition-all cursor-pointer whitespace-nowrap",
              activeTab === 'users' ? "border-primary text-primary" : "border-transparent hover:text-text-main"
            )}
          >
            <span className="flex items-center space-x-2">
              <Shield className="w-4 h-4" />
              <span>User Management</span>
            </span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('billing')}
          className={cn(
            "pb-3.5 border-b-2 transition-all cursor-pointer whitespace-nowrap",
            activeTab === 'billing' ? "border-primary text-primary" : "border-transparent hover:text-text-main"
          )}
        >
          <span className="flex items-center space-x-2">
            <CreditCard className="w-4 h-4" />
            <span>Billing & Usage</span>
          </span>
        </button>

        <button
          onClick={() => setActiveTab('branding')}
          className={cn(
            "pb-3.5 border-b-2 transition-all cursor-pointer whitespace-nowrap",
            activeTab === 'branding' ? "border-primary text-primary" : "border-transparent hover:text-text-main"
          )}
        >
          <span className="flex items-center space-x-2">
            <Palette className="w-4 h-4" />
            <span>Branding & Layout</span>
          </span>
        </button>

        <button
          onClick={() => setActiveTab('api')}
          className={cn(
            "pb-3.5 border-b-2 transition-all cursor-pointer whitespace-nowrap",
            activeTab === 'api' ? "border-primary text-primary" : "border-transparent hover:text-text-main"
          )}
        >
          <span className="flex items-center space-x-2">
            <Key className="w-4 h-4" />
            <span>API Credentials</span>
          </span>
        </button>

        <button
          onClick={() => setActiveTab('embed')}
          className={cn(
            "pb-3.5 border-b-2 transition-all cursor-pointer whitespace-nowrap",
            activeTab === 'embed' ? "border-primary text-primary" : "border-transparent hover:text-text-main"
          )}
        >
          <span className="flex items-center space-x-2">
            <Code className="w-4 h-4" />
            <span>Widget Embed Tag</span>
          </span>
        </button>
      </div>

      {/* Active Tab Panels */}
      <div>
        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card className="space-y-4">
                <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light">Account Profile Details</h4>
                <div className="flex items-center space-x-4 pb-2">
                  <div className="relative group cursor-pointer">
                    <div className="w-16 h-16 rounded-full bg-linear-to-br from-blue-500 to-purple-600 text-white flex items-center justify-center font-bold text-lg border border-border-light shadow-md overflow-hidden">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        user?.name ? user.name.split(' ').map(n => n[0]).join('').toUpperCase() : 'AI'
                      )}
                    </div>
                    <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="text-[10px] text-white font-semibold">Change</span>
                    </div>
                    <input 
                      type="file" 
                      accept="image/*"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          const reader = new FileReader();
                          reader.onload = (val) => {
                            setAvatarPreview(val.target?.result as string);
                            toast.success('Profile avatar updated (mock).');
                          };
                          reader.readAsDataURL(e.target.files[0]);
                        }
                      }}
                    />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-text-main">{user?.name || 'Guest User'}</h5>
                    <p className="text-xs text-text-muted mt-0.5">{user?.role ? user.role.toUpperCase() : 'AGENT'}</p>
                  </div>
                </div>

                <form onSubmit={async (e) => {
                  e.preventDefault();
                  if (!profileName.trim() || !profileEmail.trim()) {
                    toast.error('Name and Email cannot be empty.');
                    return;
                  }
                  if (user) {
                    try {
                      await UserService.updateUser(user.id, { name: profileName, email: profileEmail });
                      await refreshUser();
                      toast.success('Profile configurations synchronized successfully.');
                    } catch (err) {
                      toast.error('Failed to update profile.');
                    }
                  }
                }} className="space-y-4 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-text-muted uppercase">Full Name</label>
                      <Input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-text-muted uppercase">Email Address</label>
                      <Input
                        type="email"
                        value={profileEmail}
                        onChange={(e) => setProfileEmail(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" size="sm">Save Profile Changes</Button>
                  </div>
                </form>
              </Card>

              {/* Password card */}
              <Card className="space-y-4">
                <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light">Security Settings</h4>
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  if (!currentPassword || !newPassword || !confirmPassword) {
                    toast.error('Please fill in all password fields.');
                    return;
                  }
                  if (newPassword !== confirmPassword) {
                    toast.error('New passwords do not match.');
                    return;
                  }
                  setIsChangingPassword(true);
                  try {
                    await UserService.changePassword(currentPassword, newPassword);
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmPassword('');
                    toast.success('Your account password was updated successfully.');
                  } catch (err: any) {
                    toast.error(err?.message || 'Password update failed.');
                  } finally {
                    setIsChangingPassword(false);
                  }
                }} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Current Password</label>
                    <Input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-text-muted uppercase">New Password</label>
                      <Input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-text-muted uppercase">Confirm New Password</label>
                      <Input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={isChangingPassword}>
                      {isChangingPassword ? 'Updating...' : 'Change Password'}
                    </Button>
                  </div>
                </form>
              </Card>
            </div>

            {/* Notification checkboxes */}
            <Card className="space-y-4 h-fit">
              <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light flex items-center space-x-2">
                <Bell className="w-4 h-4 text-primary" />
                <span>Notification Settings</span>
              </h4>
              <div className="space-y-3.5 text-xs">
                <label className="flex items-start space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyCrawl}
                    onChange={(e) => setNotifyCrawl(e.target.checked)}
                    className="mt-0.5"
                  />
                  <div>
                    <p className="font-semibold text-text-main">Crawl alerts</p>
                    <p className="text-[10px] text-text-muted mt-0.5">Email alert when website crawling finishes.</p>
                  </div>
                </label>

                <label className="flex items-start space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyTraining}
                    onChange={(e) => setNotifyTraining(e.target.checked)}
                    className="mt-0.5"
                  />
                  <div>
                    <p className="font-semibold text-text-main">Training completion</p>
                    <p className="text-[10px] text-text-muted mt-0.5">Push notification for training logs end state.</p>
                  </div>
                </label>

                <label className="flex items-start space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyAnalytics}
                    onChange={(e) => setNotifyAnalytics(e.target.checked)}
                    className="mt-0.5"
                  />
                  <div>
                    <p className="font-semibold text-text-main">Weekly Analytics reports</p>
                    <p className="text-[10px] text-text-muted mt-0.5">Download weekly agent resolution report PDF.</p>
                  </div>
                </label>
              </div>
              <div className="pt-2">
                <Button size="sm" className="w-full" onClick={() => toast.success('Notification channels saved.')}>
                  Save Notifications Preferences
                </Button>
              </div>
            </Card>
          </div>
        )}

        {/* User Management Tab */}
        {activeTab === 'users' && user?.role === 'admin' && (
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-border-light">
              <div>
                <h4 className="font-semibold text-xs text-text-main">Team & Members List</h4>
                <p className="text-[10px] text-text-muted mt-0.5">Manage permissions, invite operators, and edit roles.</p>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-1.5">
              <div className="relative flex items-center bg-bg-base border border-border-light px-3 py-1.5 rounded-sm focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all max-w-xs w-full">
                <Search className="w-4 h-4 text-text-muted mr-2" />
                <input
                  type="text"
                  placeholder="Search team members..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="bg-transparent border-none text-xs text-text-main placeholder-text-muted focus:outline-none w-full"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-bg-surface border border-border-light rounded-sm text-xs text-text-muted focus:outline-none"
                >
                  <option value="All">All Roles</option>
                  <option value="owner">Owner</option>
                  <option value="admin">Admin</option>
                  <option value="agent">Agent</option>
                </select>

                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-bg-surface border border-border-light rounded-sm text-xs text-text-muted focus:outline-none"
                >
                  <option value="All">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto border border-border-light rounded-sm">
              <table className="w-full text-left border-collapse">
                <thead className="bg-bg-base/60 text-[10px] font-semibold uppercase tracking-wider text-text-muted border-b border-border-light">
                  <tr>
                    <th className="px-6 py-4">User</th>
                    <th className="px-6 py-4">Role</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-light text-xs text-text-muted">
                  {isLoadingUsers ? (
                    <tr>
                      <td colSpan={4} className="text-center py-8">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto text-text-muted" />
                      </td>
                    </tr>
                  ) : usersList.length > 0 ? (
                    usersList.map((usr) => (
                      <tr key={usr.id} className="hover:bg-bg-base/30 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-linear-to-br from-blue-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                              {usr.name.split(' ').map((n: any) => n[0]).join('').toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-text-main">{usr.name}</p>
                              <p className="text-[10px] text-text-muted">{usr.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge variant={usr.role === 'admin' ? 'primary' : 'neutral'}>
                            {usr.role.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge variant={usr.status === 'active' ? 'success' : usr.status === 'pending' ? 'neutral' : 'danger'}>
                            {usr.status.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap space-x-2">
                          <button
                            onClick={() => {
                              setSelectedUserForEdit(usr);
                              setEditUserRole(usr.role);
                              setEditUserStatus(usr.status);
                              setIsEditUserOpen(true);
                            }}
                            className="p-1 hover:bg-bg-base rounded-xs text-text-muted hover:text-primary transition-colors cursor-pointer"
                            title="Edit Permissions"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={async () => {
                              if (usr.id === user?.id) {
                                toast.error('You cannot delete your own account!');
                                return;
                              }
                              if (confirm(`Are you sure you want to remove ${usr.name} from the workspace?`)) {
                                await UserService.deleteUser(usr.id);
                                fetchUsersList();
                                toast.success('Workspace user purged.');
                              }
                            }}
                            className="p-1 hover:bg-red-500/10 rounded-xs text-text-muted hover:text-red-500 transition-colors cursor-pointer"
                            title="Delete user"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="text-center py-8">
                        No team members matching filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <Modal isOpen={isEditUserOpen} onClose={() => setIsEditUserOpen(false)} title="Update Member Role & Status">
              <div className="space-y-4">
                {selectedUserForEdit && (
                  <>
                    <p className="text-xs text-text-muted">
                      Configure parameters for <span className="font-semibold text-text-main">{selectedUserForEdit.name}</span> ({selectedUserForEdit.email})
                    </p>
                    
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-text-muted uppercase">Workspace Role</label>
                      <select
                        value={editUserRole}
                        onChange={(e: any) => setEditUserRole(e.target.value as UserRole)}
                        className="w-full px-3 py-2 bg-bg-base border border-border-light rounded-sm text-xs text-text-main focus:outline-none"
                      >
                        <option value="owner">Owner (Full control)</option>
                        <option value="admin">Admin (All rights)</option>
                        <option value="agent">Agent (Chat and FAQs only)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-text-muted uppercase">Account Status</label>
                      <div className="flex space-x-4 text-xs font-semibold">
                        <label className="flex items-center space-x-1.5 cursor-pointer">
                          <input
                            type="radio"
                            name="usrStatus"
                            checked={editUserStatus === 'active'}
                            onChange={() => setEditUserStatus('active')}
                          />
                          <span>Active</span>
                        </label>
                        <label className="flex items-center space-x-1.5 cursor-pointer">
                          <input
                            type="radio"
                            name="usrStatus"
                            checked={editUserStatus === 'inactive'}
                            onChange={() => setEditUserStatus('inactive')}
                          />
                          <span>Inactive</span>
                        </label>
                        <label className="flex items-center space-x-1.5 cursor-pointer">
                          <input
                            type="radio"
                            name="usrStatus"
                            checked={editUserStatus === 'pending'}
                            onChange={() => setEditUserStatus('pending')}
                          />
                          <span>Pending</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex justify-end space-x-2 pt-2">
                      <Button variant="outline" size="sm" onClick={() => setIsEditUserOpen(false)}>Cancel</Button>
                      <Button size="sm" onClick={async () => {
                        try {
                          await UserService.updateUser(selectedUserForEdit.id, { role: editUserRole, status: editUserStatus });
                          setIsEditUserOpen(false);
                          fetchUsersList();
                          toast.success('Workspace member permissions saved.');
                        } catch (err) {
                          toast.error('Failed to save settings.');
                        }
                      }}>Save Parameters</Button>
                    </div>
                  </>
                )}
              </div>
            </Modal>
          </Card>
        )}

        {/* Billing Tab */}
        {activeTab === 'billing' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2 space-y-4">
                <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light">Billing Subscriptions</h4>
                {isLoadingBilling || !billingDetails ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="w-6 h-6 animate-spin text-text-muted" />
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-border-light bg-bg-base/40 rounded-sm">
                      <div>
                        <p className="text-[10px] text-text-muted font-semibold uppercase">Active Plan</p>
                        <h5 className="font-bold text-lg text-primary mt-1">{billingDetails.planName.toUpperCase()} PLAN</h5>
                        <p className="text-xs text-text-muted mt-0.5">
                          Renewal fee: ${billingDetails.price}/{billingDetails.billingPeriod} • Renews on {billingDetails.nextBillingDate}
                        </p>
                      </div>
                      <div className="flex space-x-2 shrink-0">
                        {billingDetails.planName !== 'Enterprise' && (
                          <Button 
                            size="sm" 
                            onClick={async () => {
                              const updated = await BillingService.updatePlan('Enterprise', 'monthly');
                              setBillingDetails(updated);
                              toast.success('Upgraded to Enterprise workspace plan!');
                            }}
                          >
                            Upgrade Plan
                          </Button>
                        )}
                        {billingDetails.planName !== 'Free' && (
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={async () => {
                              if (confirm('Cancel subscription? Your workspace will downgrade to the Free tier.')) {
                                const updated = await BillingService.cancelSubscription();
                                setBillingDetails(updated);
                                toast.success('Subscription cancelled. Downgraded to Free tier.');
                              }
                            }}
                          >
                            Cancel Subscription
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h5 className="font-semibold text-xs text-text-main">Workspace Limits Usage</h5>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1.5 p-3.5 border border-border-light bg-bg-surface rounded-sm">
                          <p className="text-[10px] font-semibold text-text-muted uppercase">Active Agents</p>
                          <p className="text-sm font-bold text-text-main">
                            {billingDetails.usage.agents.current} / {billingDetails.usage.agents.limit === 9999 ? 'Unlimited' : billingDetails.usage.agents.limit}
                          </p>
                          <div className="w-full h-1.5 bg-bg-base border border-border-light rounded-full overflow-hidden mt-2">
                            <div 
                              className="h-full bg-blue-500 rounded-full" 
                              style={{ width: `${Math.min(100, (billingDetails.usage.agents.current / (billingDetails.usage.agents.limit || 1)) * 100)}%` }} 
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5 p-3.5 border border-border-light bg-bg-surface rounded-sm">
                          <p className="text-[10px] font-semibold text-text-muted uppercase">Scraped URLs</p>
                          <p className="text-sm font-bold text-text-main">
                            {billingDetails.usage.crawls.current} / {billingDetails.usage.crawls.limit === 99999 ? 'Unlimited' : billingDetails.usage.crawls.limit}
                          </p>
                          <div className="w-full h-1.5 bg-bg-base border border-border-light rounded-full overflow-hidden mt-2">
                            <div 
                              className="h-full bg-purple-500 rounded-full" 
                              style={{ width: `${Math.min(100, (billingDetails.usage.crawls.current / (billingDetails.usage.crawls.limit || 1)) * 100)}%` }} 
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5 p-3.5 border border-border-light bg-bg-surface rounded-sm">
                          <p className="text-[10px] font-semibold text-text-muted uppercase">Processed Queries</p>
                          <p className="text-sm font-bold text-text-main">
                            {billingDetails.usage.queries.current} / {billingDetails.usage.queries.limit === 999999 ? 'Unlimited' : billingDetails.usage.queries.limit}
                          </p>
                          <div className="w-full h-1.5 bg-bg-base border border-border-light rounded-full overflow-hidden mt-2">
                            <div 
                              className="h-full bg-emerald-500 rounded-full" 
                              style={{ width: `${Math.min(100, (billingDetails.usage.queries.current / (billingDetails.usage.queries.limit || 1)) * 100)}%` }} 
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>

              <Card className="space-y-3 h-fit">
                <h5 className="font-semibold text-xs text-text-main flex items-center space-x-2">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <span>Payment Methods</span>
                </h5>
                <div className="p-3 border border-border-light bg-bg-base/40 rounded-sm flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-text-main">•••• •••• •••• 4242</p>
                    <p className="text-[10px] text-text-muted mt-0.5">Visa • Exp: 12/28</p>
                  </div>
                  <Badge variant="neutral">Default</Badge>
                </div>
                <p className="text-[10px] text-text-muted pt-1">
                  To update payment options or view enterprise tier SLAs, please contact support.
                </p>
              </Card>
            </div>

            <Card className="space-y-4">
              <h4 className="font-semibold text-xs text-text-main pb-2 border-b border-border-light">Billing History & Invoices</h4>
              <div className="overflow-x-auto border border-border-light rounded-sm">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-bg-base/60 text-[10px] font-semibold uppercase tracking-wider text-text-muted border-b border-border-light">
                    <tr>
                      <th className="px-6 py-4">Invoice ID</th>
                      <th className="px-6 py-4">Billing Date</th>
                      <th className="px-6 py-4">Total Amount</th>
                      <th className="px-6 py-4">Payment Status</th>
                      <th className="px-6 py-4 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-light text-xs text-text-muted">
                    {isLoadingBilling || !billingDetails ? (
                      <tr>
                        <td colSpan={5} className="text-center py-6">
                          <Loader2 className="w-5 h-5 animate-spin mx-auto text-text-muted" />
                        </td>
                      </tr>
                    ) : billingDetails.invoices && billingDetails.invoices.length > 0 ? (
                      billingDetails.invoices.map((inv: any) => (
                        <tr key={inv.id} className="hover:bg-bg-base/30 transition-colors">
                          <td className="px-6 py-4 font-semibold text-text-main">
                            {inv.id}
                          </td>
                          <td className="px-6 py-4">
                            {inv.date}
                          </td>
                          <td className="px-6 py-4">
                            ${inv.amount.toFixed(2)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <Badge variant="success">
                              {inv.status.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button 
                              onClick={() => toast.success(`Receipt ${inv.id} dispatched to system downloads.`)}
                              className="text-xs text-primary hover:underline flex items-center space-x-1 ml-auto cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="text-center py-6">
                          No billing invoices found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* Branding Tab */}
        {activeTab === 'branding' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card>
                <form onSubmit={handleSaveBranding} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Agent Name</label>
                    <Input
                      type="text"
                      value={agentNameInput}
                      onChange={(e) => setAgentNameInput(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Welcome Message</label>
                    <Input
                      type="text"
                      value={welcomeTextInput}
                      onChange={(e) => setWelcomeTextInput(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Brand Theme Hex Color</label>
                    <div className="flex space-x-3 items-center">
                      <input
                        type="color"
                        value={brandColorInput}
                        onChange={(e) => setBrandColorInput(e.target.value)}
                        className="w-10 h-9 rounded-sm border border-border-light cursor-pointer p-0.5 bg-bg-surface"
                      />
                      <Input
                        type="text"
                        value={brandColorInput}
                        onChange={(e) => setBrandColorInput(e.target.value)}
                        className="font-mono max-w-28 uppercase"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-3">
                    <Button type="submit">Save Branding Parameters</Button>
                  </div>
                </form>
              </Card>
            </div>

            <div>
              <Card className="flex flex-col space-y-4 items-center justify-center p-6 h-full text-center">
                <Smartphone className="w-8 h-8 text-text-muted" />
                <h4 className="font-semibold text-xs text-text-main">Chat Widget Preview</h4>
                <p className="text-[10px] text-text-muted max-w-xs">
                  How your floating virtual assistant displays on mobile views:
                </p>

                <div className="w-56 border border-border-light rounded-sm overflow-hidden bg-bg-surface shadow-md text-left">
                  <div className="p-3 text-white flex items-center justify-between shadow-sm" style={{ backgroundColor: brandColorInput }}>
                    <div className="flex items-center space-x-2">
                      <span className="w-2 h-2 bg-emerald-400 rounded-full" />
                      <span className="text-[10px] font-bold truncate max-w-32">{agentNameInput}</span>
                    </div>
                  </div>
                  <div className="p-3 bg-bg-base/30 text-[9px] text-text-muted min-h-16 flex items-start">
                    <p className="bg-bg-surface border border-border-light p-2 rounded-sm rounded-bl-none leading-normal">
                      {welcomeTextInput}
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* API Credentials Tab */}
        {activeTab === 'api' && (
          <div className="space-y-6">
            <Card>
              <form onSubmit={handleGenerateKey} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-semibold text-text-muted uppercase">Generate API Key Description</label>
                  <div className="flex gap-3">
                    <Input
                      type="text"
                      placeholder="e.g. Chatbot Client Frontend integration"
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                    />
                    <Button type="submit" className="space-x-1.5 shrink-0">
                      <Plus className="w-4 h-4" />
                      <span>Create Key</span>
                    </Button>
                  </div>
                </div>
              </form>
            </Card>

            <Card className="overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-bg-base/60 text-[10px] font-semibold uppercase tracking-wider text-text-muted border-b border-border-light">
                    <tr>
                      <th className="px-6 py-4">Label</th>
                      <th className="px-6 py-4">Token Secret</th>
                      <th className="px-6 py-4">Created Date</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-light text-xs text-text-muted">
                    {apiKeys.map((k) => (
                      <tr key={k.id} className="hover:bg-bg-base/30 transition-colors">
                        <td className="px-6 py-4.5 font-semibold text-text-main">
                          {k.name}
                        </td>
                        <td className="px-6 py-4.5 font-mono text-[10px]">
                          <div className="flex items-center space-x-2">
                            <span>
                              {revealedKeys.includes(k.id) ? k.key : '••••••••••••••••••••••••••••••••'}
                            </span>
                            <button
                              onClick={() => handleToggleReveal(k.id)}
                              className="p-1 text-text-muted hover:text-text-main cursor-pointer animate-none"
                            >
                              {revealedKeys.includes(k.id) ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={() => handleCopyKey(k.key)}
                              className="p-1 text-text-muted hover:text-text-main cursor-pointer"
                              title="Copy"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-6 py-4.5 whitespace-nowrap text-[10px]">
                          {k.createdAt}
                        </td>
                        <td className="px-6 py-4.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => handleRevokeKey(k.id)}
                            className="p-1.5 hover:bg-red-500/10 rounded-xs text-text-muted hover:text-red-500 transition-colors cursor-pointer"
                            title="Revoke Key"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* Widget Embed Tab */}
        {activeTab === 'embed' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card className="space-y-4">
                <h4 className="font-semibold text-xs text-text-main">Widget Script Generator</h4>
                <p className="text-[10px] text-text-muted leading-relaxed">
                  Embed our responsive chatbot in your HTML footer. Changes in this script configure online state overlays, positions, and triggers instantly.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Widget Alignment</label>
                    <div className="flex space-x-4 text-xs font-semibold">
                      <label className="flex items-center space-x-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="pos"
                          checked={widgetPosition === 'right'}
                          onChange={() => setWidgetPosition('right')}
                        />
                        <span>Bottom-Right</span>
                      </label>
                      <label className="flex items-center space-x-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="pos"
                          checked={widgetPosition === 'left'}
                          onChange={() => setWidgetPosition('left')}
                        />
                        <span>Bottom-Left</span>
                      </label>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-text-muted uppercase">Online Status Dot</label>
                    <div className="flex space-x-4 text-xs font-semibold">
                      <label className="flex items-center space-x-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showIndicator}
                          onChange={(e) => setShowIndicator(e.target.checked)}
                        />
                        <span>Enable Indicator</span>
                      </label>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="bg-slate-950 border-slate-900 text-slate-300 space-y-3.5 p-5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <div className="flex items-center space-x-2">
                    <Code className="w-4 h-4 text-primary" />
                    <span className="font-mono text-[10px] font-semibold text-slate-400">footer_scripts.html</span>
                  </div>
                  <button
                    onClick={handleCopyEmbed}
                    className="flex items-center space-x-1 font-mono text-[10px] text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedEmbed ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy snippet</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-xs font-mono overflow-x-auto text-slate-200 p-2 bg-slate-900/60 border border-slate-900 rounded-sm leading-relaxed">
                  <code>{embedScript}</code>
                </pre>
              </Card>
            </div>

            <div className="space-y-6">
              <Card className="space-y-3">
                <h5 className="font-semibold text-xs text-text-main flex items-center space-x-2">
                  <Globe className="w-4 h-4 text-primary" />
                  <span>Deployment Help</span>
                </h5>
                <p className="text-[10px] text-text-muted leading-relaxed">
                  Paste the generated script block directly above the closing tag of your app's base page templates (e.g. `body` element).
                </p>
                <div className="border-t border-border-light pt-3 text-[9px] text-text-muted space-y-1.5">
                  <p>✔ SOC2 Compliant traffic redirection</p>
                  <p>✔ Active SSL endpoint checks</p>
                  <p>✔ Async script load to prevent main thread blocking</p>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
