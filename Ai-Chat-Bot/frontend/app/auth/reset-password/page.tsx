'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Bot, KeyRound, Lock, ArrowLeft } from 'lucide-react';
import { Button, Input } from '../../../components/ui/core';
import { toast } from 'sonner';

import { AuthService } from '../../../services/auth.service';

const schema = z.object({
  code: z.string().min(4, 'Enter the 6-digit OTP code').max(8, 'Invalid code length'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(6, 'Confirm password is required'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ['confirmPassword'],
});

type FormValues = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormValues) => {
    setLoading(true);
    try {
      await AuthService.resetPassword(data.password);
      toast.success('Password reconfigured! Please sign in with your new password.');
      router.push('/auth/login');
    } catch (err: any) {
      toast.error(err.message || 'Session expired or invalid OTP token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-bg-base overflow-hidden">
      {/* Left Column Brand */}
      <div className="hidden lg:flex flex-col justify-between bg-linear-to-br from-slate-900 via-slate-950 to-slate-900 p-12 text-white relative">
        <div className="absolute inset-0 bg-primary/10 blur-[100px] rounded-full" />
        <Link href="/" className="flex items-center space-x-2.5 z-10">
          <div className="w-9 h-9 rounded-sm bg-linear-to-tr from-primary to-secondary flex items-center justify-center">
            <Bot className="w-5.5 h-5.5 text-white" />
          </div>
          <span className="font-bold text-white tracking-wide text-sm">Enterprise AI</span>
        </Link>
        <div className="max-w-md my-auto space-y-4 z-10">
          <h2 className="text-3xl font-bold leading-tight">Secure password re-routing.</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Ensure your passwords are alphanumeric, contain special characters, and are unique to avoid unauthorized database crawls.
          </p>
        </div>
        <div className="z-10 text-[10px] text-slate-500">
          © 2026 Enterprise AI Inc. Powered by usmanrauf490@gmail.com
        </div>
      </div>

      {/* Right Column Form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm space-y-6">
          <Link href="/auth/login" className="inline-flex items-center space-x-2 text-xs font-semibold text-text-muted hover:text-text-main transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span>Cancel and Sign In</span>
          </Link>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-text-main">Reset Password</h1>
            <p className="text-xs text-text-muted">Enter verification token and define your credentials.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* OTP Code */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-text-muted uppercase">Verification OTP</label>
              <div className="relative flex items-center">
                <Lock className="absolute left-3 w-4 h-4 text-text-muted" />
                <Input
                  type="text"
                  placeholder="EA-90412"
                  className="pl-9"
                  error={errors.code?.message}
                  {...register('code')}
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-text-muted uppercase">New Password</label>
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

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Re-encrypting...' : 'Update Password'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
