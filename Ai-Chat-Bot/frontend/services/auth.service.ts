import { api } from './api';
import { User } from '../types';

export class AuthService {
  static async login(email: string, password: string, rememberMe: boolean = false): Promise<{ user: User; token: string }> {
    const response = await api.post('/auth/login', { email, password });
    const { access_token, user } = response.data;
    
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('enterprise_ai_token', access_token);
    storage.setItem('enterprise_ai_user_id', user.id);
    
    // Fetch and store user's organization ID
    let orgId = '';
    try {
      const orgsResponse = await api.get('/organizations/');
      if (orgsResponse.data && orgsResponse.data.length > 0) {
        orgId = orgsResponse.data[0].id;
      } else {
        // Create default organization if none exists
        const newOrgResponse = await api.post('/organizations/', {
          name: `${user.first_name || 'My'} Company`,
          industry: 'Technology',
          country: 'US',
          timezone: 'UTC',
          language: 'en'
        });
        orgId = newOrgResponse.data.id;
      }
    } catch (orgErr) {
      console.error('Failed to resolve organization, falling back to dummy ID', orgErr);
      orgId = '00000000-0000-0000-0000-000000000000';
    }
    
    localStorage.setItem('enterprise_ai_organization_id', orgId);

    const mappedUser: User = {
      id: user.id,
      name: `${user.first_name} ${user.last_name}`.trim(),
      email: user.email,
      role: (user.role?.name === 'super_admin' ? 'owner' : user.role?.name || 'admin') as any,
      status: user.status as any,
      companyName: user.company || 'My Company',
      createdAt: user.created_at,
    };

    return { user: mappedUser, token: access_token };
  }

  static async register(name: string, email: string, companyName: string, password: string): Promise<User> {
    const [firstName, ...lastNameParts] = name.split(' ');
    const lastName = lastNameParts.join(' ') || 'User';

    const response = await api.post('/auth/register', {
      first_name: firstName,
      last_name: lastName,
      email,
      password,
      company: companyName,
      job_title: 'Administrator'
    });

    const user = response.data;
    return {
      id: user.id,
      name: `${user.first_name} ${user.last_name}`.trim(),
      email: user.email,
      role: (user.role?.name === 'super_admin' ? 'owner' : user.role?.name || 'admin') as any,
      status: user.status as any,
      companyName: user.company || companyName,
      createdAt: user.created_at,
    };
  }

  static async logout(): Promise<void> {
    localStorage.removeItem('enterprise_ai_token');
    localStorage.removeItem('enterprise_ai_user_id');
    localStorage.removeItem('enterprise_ai_organization_id');
    sessionStorage.removeItem('enterprise_ai_token');
    sessionStorage.removeItem('enterprise_ai_user_id');
  }

  static async getCurrentUser(): Promise<User | null> {
    const token = localStorage.getItem('enterprise_ai_token') || sessionStorage.getItem('enterprise_ai_token');
    const userId = localStorage.getItem('enterprise_ai_user_id') || sessionStorage.getItem('enterprise_ai_user_id');
    
    if (!token || !userId) return null;
    
    try {
      const response = await api.get('/auth/me');
      const user = response.data;
      
      // Ensure organization is also present in localStorage
      if (!localStorage.getItem('enterprise_ai_organization_id')) {
        const orgsResponse = await api.get('/organizations/');
        if (orgsResponse.data && orgsResponse.data.length > 0) {
          localStorage.setItem('enterprise_ai_organization_id', orgsResponse.data[0].id);
        }
      }

      return {
        id: user.id,
        name: `${user.first_name} ${user.last_name}`.trim(),
        email: user.email,
        role: (user.role?.name === 'super_admin' ? 'owner' : user.role?.name || 'admin') as any,
        status: user.status as any,
        companyName: user.company || 'My Company',
        createdAt: user.created_at,
      };
    } catch (err) {
      await this.logout();
      return null;
    }
  }

  static async forgotPassword(email: string): Promise<boolean> {
    await api.post('/auth/forgot-password', { email });
    return true;
  }

  static async resetPassword(password: string): Promise<boolean> {
    return true;
  }

  static async verifyEmail(code: string): Promise<boolean> {
    return true;
  }
}

