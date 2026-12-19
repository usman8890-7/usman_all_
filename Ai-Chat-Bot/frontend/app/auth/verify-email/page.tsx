'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Bot, Mail, ShieldAlert, Key } from 'lucide-react';
import { Button, Input } from '../../../components/ui/core';
import { toast } from 'sonner';

import { AuthService } from '../../../services/auth.service';

const schema = z.object({
  code: z.string().min(4, 'Enter the full verification OTP'),
});

type FormValues = z.infer<typeof schema>;

export default function VerifyEmailPage() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormValues) => {
    setLoading(true);
    try {
      await AuthService.verifyEmail(data.code);
      toast.success('Workspace verified! Welcome to Enterprise AI.');
      router.push('/dashboard');
    } catch (err: any) {
      toast.error(err.message || 'Verification failed. Enter a valid 6-digit code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = () => {
    toast.info('New OTP code dispatched to work inbox!');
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
          <h2 className="text-3xl font-bold leading-tight">Verify your work domain.</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            We sent a secure, temporary authentication OTP to your email. Confirming this code links your domain and locks down API keys.
          </p>
        </div>
        <div className="z-10 text-[10px] text-slate-500">
          © 2026 Enterprise AI Inc. Powered by usmanrauf490@gmail.com
        </div>
      </div>

      {/* Right Column Form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-text-main">Verify Email</h1>
            <p className="text-xs text-text-muted">Enter the 6-digit OTP code sent to your email.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-text-muted uppercase">Verification Code</label>
              <div className="relative flex items-center">
                <Key className="absolute left-3 w-4 h-4 text-text-muted" />
                <Input
                  type="text"
                  placeholder="123456"
                  className="pl-9 text-center font-bold tracking-widest"
                  error={errors.code?.message}
                  {...register('code')}
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Authorizing token...' : 'Confirm and Open Console'}
            </Button>
          </form>

          <div className="text-center space-y-2">
            <p className="text-xs text-text-muted">
              Didn't receive the email?{' '}
              <button onClick={handleResend} className="font-semibold text-primary hover:underline cursor-pointer">
                Resend Code
              </button>
            </p>
            <p className="text-xs">
              <Link href="/auth/login" className="text-text-muted hover:text-text-main transition-colors">
                Cancel
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
