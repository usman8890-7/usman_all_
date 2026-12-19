'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Bot, User, Mail, Building, KeyRound, Check } from 'lucide-react';
import { Button, Input } from '../../../components/ui/core';
import { toast } from 'sonner';

import { useAuth } from '../../../providers/AuthProvider';

const registerSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().min(1, 'Email is required').email('Invalid email address'),
  companyName: z.string().min(1, 'Company Name is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(6, 'Confirm password is required'),
  agree: z.boolean().refine((val) => val === true, {
    message: 'You must agree to the Terms of Service',
  }),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { register: authRegister } = useAuth();
  const [loading, setLoading] = React.useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      agree: true
    }
  });

  const onSubmit = async (data: RegisterFormValues) => {
    setLoading(true);
    try {
      await authRegister(data.name, data.email, data.companyName, data.password);
      toast.success('Registration successful! Welcome to your dashboard.');
    } catch (err: any) {
      toast.error(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-bg-base overflow-hidden">
      {/* Left Column - Brand Info */}
      <div className="hidden lg:flex flex-col justify-between bg-linear-to-br from-slate-900 via-slate-950 to-slate-900 p-12 text-white relative">
        <div className="absolute inset-0 bg-primary/10 blur-[100px] rounded-full" />
        
        {/* Top Logo */}
        <Link href="/" className="flex items-center space-x-2.5 z-10">
          <div className="w-9 h-9 rounded-sm bg-linear-to-tr from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/20">
            <Bot className="w-5.5 h-5.5 text-white" />
          </div>
          <span className="font-bold text-white tracking-wide text-sm">Enterprise AI</span>
        </Link>

        {/* Feature list */}
        <div className="max-w-md my-auto space-y-6 z-10">
          <h2 className="text-3xl font-bold leading-tight">
            Create Your Custom AI Infrastructure.
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Get started today by configuring your first LLM parameter set. Feed data sources from crawlers, parse tables, and train active chatbots.
          </p>

          <div className="space-y-3.5 pt-4">
            <div className="flex items-center space-x-3 text-xs">
              <span className="p-1 bg-primary/20 text-primary rounded-full shrink-0"><Check className="w-3.5 h-3.5" /></span>
              <span className="text-slate-300">Free 14-day Pro trial (no credit card needed)</span>
            </div>
            <div className="flex items-center space-x-3 text-xs">
              <span className="p-1 bg-primary/20 text-primary rounded-full shrink-0"><Check className="w-3.5 h-3.5" /></span>
              <span className="text-slate-300">Sync Slack, Intercom, or Zendesk widgets</span>
            </div>
            <div className="flex items-center space-x-3 text-xs">
              <span className="p-1 bg-primary/20 text-primary rounded-full shrink-0"><Check className="w-3.5 h-3.5" /></span>
              <span className="text-slate-300">Unlimited API developer sandbox accounts</span>
            </div>
          </div>
        </div>

        <div className="z-10 text-[10px] text-slate-500">
          © 2026 Enterprise AI Inc. Powered by usmanrauf490@gmail.com
        </div>
      </div>

      {/* Right Column - Form */}
      <div className="flex items-center justify-center p-6 sm:p-12 overflow-y-auto">
        <div className="w-full max-w-sm space-y-5">
          <div className="text-center lg:text-left space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-text-main">
              Create Account
            </h1>
            <p className="text-xs text-text-muted">
              Scaffold your support base. Setup within minutes.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
            {/* Full Name */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-text-muted uppercase">Full Name</label>
              <div className="relative flex items-center">
                <User className="absolute left-3 w-4 h-4 text-text-muted" />
                <Input
                  type="text"
                  placeholder="Usman Rauf"
                  className="pl-9"
                  error={errors.name?.message}
                  {...register('name')}
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-text-muted uppercase">Work Email</label>
              <div className="relative flex items-center">
                <Mail className="absolute left-3 w-4 h-4 text-text-muted" />
                <Input
                  type="email"
                  placeholder="usman@company.com"
                  className="pl-9"
                  error={errors.email?.message}
                  {...register('email')}
                />
              </div>
            </div>

            {/* Company Name */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-text-muted uppercase">Company Name</label>
              <div className="relative flex items-center">
                <Building className="absolute left-3 w-4 h-4 text-text-muted" />
                <Input
                  type="text"
                  placeholder="Enterprise AI Corp"
                  className="pl-9"
                  error={errors.companyName?.message}
                  {...register('companyName')}
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-text-muted uppercase">Password</label>
              <div className="relative flex items-center">
                <KeyRound className="absolute left-3 w-4 h-4 text-text-muted" />
                <Input
                  type="password"
                  placeholder="••••••••"
                  className="pl-9"
                  error={errors.password?.message}
                  {...register('password')}
                />
              </div>
            </div>

            {/* Confirm Password */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-text-muted uppercase">Confirm Password</label>
              <div className="relative flex items-center">
                <KeyRound className="absolute left-3 w-4 h-4 text-text-muted" />
                <Input
                  type="password"
                  placeholder="••••••••"
                  className="pl-9"
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword')}
                />
              </div>
            </div>

            {/* Agree Checkbox */}
            <div className="space-y-1.5">
              <div className="flex items-start space-x-2">
                <input
                  type="checkbox"
                  id="agree"
                  className="w-3.5 h-3.5 text-primary border-border-light rounded-xs bg-bg-base mt-0.5"
                  {...register('agree')}
                />
                <label htmlFor="agree" className="text-xs text-text-muted select-none cursor-pointer leading-normal">
                  I agree to the{' '}
                  <a href="#" className="text-primary hover:underline">
                    Terms of Service
                  </a>{' '}
                  and{' '}
                  <a href="#" className="text-primary hover:underline">
                    Privacy Policy
                  </a>
                </label>
              </div>
              {errors.agree && <p className="text-[10px] text-red-500">{errors.agree.message}</p>}
            </div>

            {/* Submit */}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Creating environment...' : 'Register Workspace'}
            </Button>
          </form>

          {/* Social Divider */}
          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-border-light"></div>
            <span className="flex-shrink mx-3 text-[9px] text-text-muted uppercase font-semibold">Or register with</span>
            <div className="flex-grow border-t border-border-light"></div>
          </div>

          {/* Social Row */}
          <div className="grid grid-cols-2 gap-3.5">
            <button
              onClick={() => {
                toast.info('Google signup simulation.');
                router.push('/dashboard');
              }}
              className="flex items-center justify-center space-x-2 border border-border-light bg-bg-surface hover:bg-bg-base px-3 py-2 text-xs font-semibold rounded-sm text-text-main transition-colors cursor-pointer"
            >
              <span>Google</span>
            </button>
            <button
              onClick={() => {
                toast.info('GitHub signup simulation.');
                router.push('/dashboard');
              }}
              className="flex items-center justify-center space-x-2 border border-border-light bg-bg-surface hover:bg-bg-base px-3 py-2 text-xs font-semibold rounded-sm text-text-main transition-colors cursor-pointer"
            >
              <span>GitHub</span>
            </button>
          </div>

          <p className="text-center text-xs text-text-muted">
            Already have a login?{' '}
            <Link href="/auth/login" className="font-semibold text-primary hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
