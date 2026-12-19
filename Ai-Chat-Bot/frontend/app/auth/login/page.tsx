'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Bot, KeyRound, Mail, Check } from 'lucide-react';
import { Button, Input } from '../../../components/ui/core';
import { toast } from 'sonner';

import { useAuth } from '../../../providers/AuthProvider';

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional()
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const [loading, setLoading] = React.useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      rememberMe: false
    }
  });

  const onSubmit = async (data: LoginFormValues) => {
    setLoading(true);
    try {
      await login(data.email, data.password, !!data.rememberMe);
      toast.success('Successfully signed in! Welcome back.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid email or password.';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-bg-base overflow-hidden">
      {/* Left Column (Brand Presentation Card) */}
      <div className="hidden lg:flex flex-col justify-between bg-linear-to-br from-slate-900 via-slate-950 to-slate-900 p-12 text-white relative">
        <div className="absolute inset-0 bg-primary/10 blur-[100px] rounded-full" />
        
        {/* Top Logo */}
        <Link href="/" className="flex items-center space-x-2.5 z-10">
          <div className="w-9 h-9 rounded-sm bg-linear-to-tr from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/20">
            <Bot className="w-5.5 h-5.5 text-white" />
          </div>
          <span className="font-bold text-white tracking-wide text-sm">Enterprise AI</span>
        </Link>

        {/* Feature list / Illustration */}
        <div className="max-w-md my-auto space-y-6 z-10">
          <h2 className="text-3xl font-bold leading-tight">
            Connect Knowledge. Deliver Precision Support.
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Join thousands of support teams indexing manuals, monitoring pipelines, and automating replies using secure RAG networks.
          </p>

          <div className="space-y-3.5 pt-4">
            <div className="flex items-center space-x-3 text-xs">
              <span className="p-1 bg-primary/20 text-primary rounded-full shrink-0"><Check className="w-3.5 h-3.5" /></span>
              <span className="text-slate-300">Unlimited site crawling indexers</span>
            </div>
            <div className="flex items-center space-x-3 text-xs">
              <span className="p-1 bg-primary/20 text-primary rounded-full shrink-0"><Check className="w-3.5 h-3.5" /></span>
              <span className="text-slate-300">GPU training queues & performance trackers</span>
            </div>
            <div className="flex items-center space-x-3 text-xs">
              <span className="p-1 bg-primary/20 text-primary rounded-full shrink-0"><Check className="w-3.5 h-3.5" /></span>
              <span className="text-slate-300">SOC2 Type II security protocols</span>
            </div>
          </div>
        </div>

        {/* Quote Footer */}
        <div className="z-10 text-[10px] text-slate-500">
          © 2026 Enterprise AI Inc. Powered by usmanrauf490@gmail.com
        </div>
      </div>

      {/* Right Column (Login Form) */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center lg:text-left space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-text-main">
              Sign In
            </h1>
            <p className="text-xs text-text-muted">
              Enter details below to access your cloud console.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Email */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-text-muted uppercase">Email Address</label>
              <div className="relative flex items-center">
                <Mail className="absolute left-3 w-4 h-4 text-text-muted" />
                <Input
                  type="email"
                  placeholder="name@company.com"
                  className="pl-9"
                  error={errors.email?.message}
                  {...register('email')}
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-[11px] font-semibold text-text-muted uppercase">Password</label>
                <Link href="/auth/forgot-password" className="text-[10px] font-semibold text-primary hover:underline">
                  Forgot Password?
                </Link>
              </div>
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

            {/* Remember Me */}
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="remember"
                className="w-3.5 h-3.5 text-primary border-border-light rounded-xs bg-bg-base"
                {...register('rememberMe')}
              />
              <label htmlFor="remember" className="text-xs text-text-muted select-none cursor-pointer">
                Remember this session for 30 days
              </label>
            </div>

            {/* Submit */}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Verifying parameters...' : 'Sign In to Console'}
            </Button>
          </form>

          {/* Social Logins Divider */}
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-border-light"></div>
            <span className="flex-shrink mx-3 text-[10px] text-text-muted uppercase font-semibold">Or connect with</span>
            <div className="flex-grow border-t border-border-light"></div>
          </div>

          {/* Social Buttons */}
          <div className="grid grid-cols-2 gap-3.5">
            <button 
              onClick={() => {
                toast.info('Google sign-in is not connected yet. Use email and password for now.');
              }}
              type="button"
              className="flex items-center justify-center space-x-2 border border-border-light bg-bg-surface hover:bg-bg-base px-3 py-2 text-xs font-semibold rounded-sm text-text-main transition-colors cursor-pointer"
            >
              <span>Google</span>
            </button>
            <button
              onClick={() => {
                toast.info('GitHub sign-in is not connected yet. Use email and password for now.');
              }}
              type="button"
              className="flex items-center justify-center space-x-2 border border-border-light bg-bg-surface hover:bg-bg-base px-3 py-2 text-xs font-semibold rounded-sm text-text-main transition-colors cursor-pointer"
            >
              <span>GitHub</span>
            </button>
          </div>

          {/* Bottom redirection */}
          <p className="text-center text-xs text-text-muted">
            New here?{' '}
            <Link href="/auth/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
