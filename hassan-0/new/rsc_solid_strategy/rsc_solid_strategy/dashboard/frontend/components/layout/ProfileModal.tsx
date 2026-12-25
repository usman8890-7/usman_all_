'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { X, Upload, Shield, Eye, EyeOff, Save, Key, Sliders, Palette, RefreshCw, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme, THEMES } from '@/context/ThemeContext';
import { settingsApi } from '@/lib/api';
import { triggerToast } from '@/context/ToastContext';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const VIEWPORT_SIZE = 150; // Reference container size in px

export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => {
    setHasMounted(true);
  }, []);

  const { user, refreshUser, accessToken, logout } = useAuth();
  const { themeId, setTheme } = useTheme();

  const handleModalLogout = async () => {
    try {
      if (logout) await logout();
    } catch (e) {
      console.error(e);
    }
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = '/signin';
  };

  // Only hasnai3001@gmail.com or role FOUNDER can change logo & branding
  const isBrandingLocked = !user || (user.role !== 'FOUNDER' && user.email !== 'hasnai3001@gmail.com');

  // Tabs: 'account' | 'avatar' | 'branding'
  const [activeTab, setActiveTab] = useState<'account' | 'avatar' | 'branding'>('account');

  // Tab 1: Account & Security
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Tab 2: Avatar & Filters
  const [avatarData, setAvatarData] = useState<string | null>(null);
  const [uploadedImageSrc, setUploadedImageSrc] = useState<string | null>(null);
  const [avatarX, setAvatarX] = useState(0);
  const [avatarY, setAvatarY] = useState(0);
  const [avatarZoom, setAvatarZoom] = useState(1.0);
  const [avatarRotate, setAvatarRotate] = useState(0);
  const [avatarBrightness, setAvatarBrightness] = useState(1.0);
  const [avatarContrast, setAvatarContrast] = useState(1.0);
  const [avatarGrayscale, setAvatarGrayscale] = useState(0.0);
  const [avatarRadius, setAvatarRadius] = useState(50.0);
  const [avatarSize, setAvatarSize] = useState(32.0);
  const [profileNameScale, setProfileNameScale] = useState(100.0);
  const [compressionQuality, setCompressionQuality] = useState(95);

  // Compression details
  const [origSize, setOrigSize] = useState<string | null>(null);
  const [compSize, setCompSize] = useState<string | null>(null);

  // Tab 3: Appearance & Branding
  const [logoData, setLogoData] = useState<string | null>(null);
  const [logoSize, setLogoSize] = useState(100);
  const [logoRadius, setLogoRadius] = useState(6);
  const [logoPlacement, setLogoPlacement] = useState<'top' | 'inline'>('top');
  const [logoPos, setLogoPos] = useState<'left' | 'center' | 'right'>('left');
  const [brandScale, setBrandScale] = useState(100);
  const [brandAlign, setBrandAlign] = useState<'left' | 'center' | 'right'>('left');
  const [brandName, setBrandName] = useState('SOLID STRATEGY');
  const [brandSubtitle, setBrandSubtitle] = useState('THE MARKET HOOD');
  const [brandFont, setBrandFont] = useState("'Inter', sans-serif");
  const [brandWeight, setBrandWeight] = useState('800');
  const [brandColor, setBrandColor] = useState('default');
  const [subtitleScale, setSubtitleScale] = useState(100);
  const [subtitleColor, setSubtitleColor] = useState('default');

  // Drag states for avatar repositioning
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const dragOffsetStart = useRef({ x: 0, y: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const prevUserEmailRef = useRef<string | null>(null);
  const lastFailedCodeRef = useRef('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // New States for Password change & security flows
  const [isPasswordChangeExpanded, setIsPasswordChangeExpanded] = useState(false);
  const [passwordMode, setPasswordMode] = useState<'change' | 'forgot'>('change');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [isOtpVerified, setIsOtpVerified] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  // Cooldown timer effect
  useEffect(() => {
    if (otpCooldown > 0) {
      const timer = setTimeout(() => setOtpCooldown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [otpCooldown]);

  const handleSendOtp = async () => {
    if (!user || !user.email) return;
    setOtpLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
      const response = await fetch(`${API_BASE}/api/v1/auth/forgot-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: user.email }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({ detail: 'Failed to send OTP.' }));
        throw new Error(err.detail || 'Failed to send verification code.');
      }
      setOtpSent(true);
      setOtpCooldown(60); // 60s cooldown
      setSuccessMsg('Verification OTP code sent to your registered email!');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send verification OTP.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async (codeToVerify?: string) => {
    const code = codeToVerify || otpCode;
    if (!user || !user.email || !code) return;
    setVerifyingOtp(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
      const response = await fetch(`${API_BASE}/api/v1/auth/verify-reset-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: user.email, otp: code.trim() }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({ detail: 'Failed to verify OTP.' }));
        throw new Error(err.detail || 'Invalid or expired OTP code.');
      }
      setIsOtpVerified(true);
      lastFailedCodeRef.current = '';
      setSuccessMsg('Email OTP code successfully verified!');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      lastFailedCodeRef.current = code;
      setErrorMsg(err.message || 'Failed to verify OTP.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Auto-verify OTP when 6 digits are typed, avoiding loops on failed codes
  useEffect(() => {
    if (otpCode.length === 6 && !isOtpVerified && !verifyingOtp && lastFailedCodeRef.current !== otpCode) {
      handleVerifyOtp(otpCode);
    }
  }, [otpCode, isOtpVerified, verifyingOtp]);

  // Reset fields on modal open / user change
  useEffect(() => {
    if (isOpen && user) {
      setUsername(user.username || '');
      setEmail(user.email || '');
      setIsEditingEmail(false);
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');

      // Only reset OTP states if the user email has changed
      if (prevUserEmailRef.current !== user.email) {
        setOtpCode('');
        setOtpSent(false);
        setOtpCooldown(0);
        setIsOtpVerified(false);
        setVerifyingOtp(false);
        setIsPasswordChangeExpanded(false);
        setPasswordMode('change');
        prevUserEmailRef.current = user.email;
      }

      setAvatarData(user.avatar || null);
      setUploadedImageSrc(user.avatar || null);
      setAvatarX(user.avatar_x !== undefined ? user.avatar_x : 0);
      setAvatarY(user.avatar_y !== undefined ? user.avatar_y : 0);
      setAvatarZoom(user.avatar_zoom !== undefined ? user.avatar_zoom : 1.0);
      setAvatarRotate(user.avatar_rotate !== undefined ? user.avatar_rotate : 0);
      setAvatarBrightness(user.avatar_brightness !== undefined ? user.avatar_brightness : 1.0);
      setAvatarContrast(user.avatar_contrast !== undefined ? user.avatar_contrast : 1.0);
      setAvatarGrayscale(user.avatar_grayscale !== undefined ? user.avatar_grayscale : 0.0);
      setAvatarRadius(user.avatar_radius !== undefined ? user.avatar_radius : 50.0);
      setAvatarSize(user.avatar_size !== undefined ? user.avatar_size : 32.0);
      setProfileNameScale(user.profile_name_scale !== undefined ? user.profile_name_scale : 100.0);
      setCompressionQuality(95);

      setOrigSize(null);
      setCompSize(null);
      setErrorMsg('');
      setSuccessMsg('');
      setActiveTab('account');

      // Load branding settings
      const loadBranding = async () => {
        try {
          const { data } = await settingsApi.getBranding();
          if (data && data.branding) {
            const b = data.branding;
            if (b.logoData !== undefined) setLogoData(b.logoData);
            if (b.logoSize !== undefined) setLogoSize(Number(b.logoSize));
            if (b.logoPos !== undefined) setLogoPos(b.logoPos);
            if (b.logoPlacement !== undefined) setLogoPlacement(b.logoPlacement);
            if (b.brandScale !== undefined) setBrandScale(Number(b.brandScale));
            if (b.brandAlign !== undefined) setBrandAlign(b.brandAlign);
            if (b.logoRadius !== undefined) setLogoRadius(Number(b.logoRadius));
            if (b.brandName !== undefined) setBrandName(b.brandName);
            if (b.brandSubtitle !== undefined) setBrandSubtitle(b.brandSubtitle);
            if (b.brandFont !== undefined) setBrandFont(b.brandFont);
            if (b.brandWeight !== undefined) setBrandWeight(b.brandWeight);
            if (b.brandColor !== undefined) setBrandColor(b.brandColor);
            if (b.subtitleScale !== undefined) setSubtitleScale(Number(b.subtitleScale));
            if (b.subtitleColor !== undefined) setSubtitleColor(b.subtitleColor);
          }
        } catch {
          // Fallback to localStorage
          try {
            const d = localStorage.getItem('ss_logo_data'); if (d) setLogoData(d);
            const s = localStorage.getItem('ss_logo_size'); if (s) setLogoSize(Number(s));
            const p = localStorage.getItem('ss_logo_pos'); if (p) setLogoPos(p as any);
            const pl = localStorage.getItem('ss_logo_placement'); if (pl) setLogoPlacement(pl as any);
            const bs = localStorage.getItem('ss_brand_scale'); if (bs) setBrandScale(Number(bs));
            const ba = localStorage.getItem('ss_brand_align'); if (ba) setBrandAlign(ba as any);
            const lr = localStorage.getItem('ss_logo_radius'); if (lr) setLogoRadius(Number(lr));
            const bn = localStorage.getItem('ss_brand_name'); if (bn) setBrandName(bn);
            const bsub = localStorage.getItem('ss_brand_subtitle'); if (bsub) setBrandSubtitle(bsub);
            const bf = localStorage.getItem('ss_brand_font'); if (bf) setBrandFont(bf);
            const bw = localStorage.getItem('ss_brand_weight'); if (bw) setBrandWeight(bw);
            const bc = localStorage.getItem('ss_brand_color'); if (bc) setBrandColor(bc);
            const ss = localStorage.getItem('ss_subtitle_scale'); if (ss) setSubtitleScale(Number(ss));
            const sc = localStorage.getItem('ss_subtitle_color'); if (sc) setSubtitleColor(sc);
          } catch { }
        }
      };
      loadBranding();
    }
  }, [isOpen, user]);

  // Dispatch live changes to the sidebar profile card
  useEffect(() => {
    if (isOpen && user) {
      window.dispatchEvent(new CustomEvent('profile-settings-preview', {
        detail: {
          ...user,
          avatar: avatarData,
          avatar_x: avatarX,
          avatar_y: avatarY,
          avatar_zoom: avatarZoom,
          avatar_rotate: avatarRotate,
          avatar_brightness: avatarBrightness,
          avatar_contrast: avatarContrast,
          avatar_grayscale: avatarGrayscale,
          avatar_radius: avatarRadius,
          avatar_size: avatarSize,
          profile_name_scale: profileNameScale,
          username: username,
        }
      }));
    }
  }, [
    isOpen,
    user,
    avatarData,
    avatarX,
    avatarY,
    avatarZoom,
    avatarRotate,
    avatarBrightness,
    avatarContrast,
    avatarGrayscale,
    avatarRadius,
    avatarSize,
    profileNameScale,
    username
  ]);

  // Cleanup preview on close or unmount
  useEffect(() => {
    if (!isOpen) {
      window.dispatchEvent(new CustomEvent('profile-settings-preview', { detail: null }));
    }
    return () => {
      window.dispatchEvent(new CustomEvent('profile-settings-preview', { detail: null }));
    };
  }, [isOpen]);

  // Dispatch live changes to the sidebar branding settings
  useEffect(() => {
    if (isOpen && activeTab === 'branding') {
      window.dispatchEvent(new CustomEvent('branding-settings-preview', {
        detail: {
          logoData,
          logoSize,
          logoPos,
          logoPlacement,
          brandScale,
          brandAlign,
          logoRadius,
          brandName,
          brandSubtitle,
          brandFont,
          brandWeight,
          brandColor,
          subtitleScale,
          subtitleColor,
        }
      }));
    }
  }, [
    isOpen,
    activeTab,
    logoData,
    logoSize,
    logoPos,
    logoPlacement,
    brandScale,
    brandAlign,
    logoRadius,
    brandName,
    brandSubtitle,
    brandFont,
    brandWeight,
    brandColor,
    subtitleScale,
    subtitleColor,
  ]);

  // Revert preview on close
  useEffect(() => {
    if (!isOpen) {
      window.dispatchEvent(new CustomEvent('branding-settings-changed'));
    }
  }, [isOpen]);


  // Compress & scale function preserving aspect ratio
  const processAndCompressImage = useCallback((imgSrc: string, quality: number) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Scale preserving original aspect ratio (max dimension 1200px)
      const maxDim = 1200;
      let targetWidth = img.width;
      let targetHeight = img.height;
      if (img.width > maxDim || img.height > maxDim) {
        if (img.width > img.height) {
          targetWidth = maxDim;
          targetHeight = Math.round(maxDim * (img.height / img.width));
        } else {
          targetHeight = maxDim;
          targetWidth = Math.round(maxDim * (img.width / img.height));
        }
      }

      canvas.width = targetWidth;
      canvas.height = targetHeight;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, targetWidth, targetHeight);

      // Use original image mime type if it was PNG, else JPEG
      const format = imgSrc.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';

      // Compress (quality is only supported for image/jpeg and image/webp)
      const compressedBase64 = canvas.toDataURL(format, format === 'image/jpeg' ? quality / 100 : undefined);
      setAvatarData(compressedBase64);

      // Size calculation
      const approxSize = Math.round((compressedBase64.length * 0.75) / 1024);
      setCompSize(approxSize + ' KB');
    };
    img.src = imgSrc;
  }, []);

  // When quality changes, re-compress if there's a source image
  useEffect(() => {
    if (uploadedImageSrc && uploadedImageSrc.startsWith('data:image')) {
      processAndCompressImage(uploadedImageSrc, compressionQuality);
    }
  }, [compressionQuality, uploadedImageSrc, processAndCompressImage]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        triggerToast("Image size exceeds 2MB limit! Please upload a smaller image.", 'warning');
        return;
      }
      const fileType = file.type.toLowerCase();
      const fileName = file.name.toLowerCase();
      const validTypes = ['image/jpeg', 'image/png', 'image/jpg'];
      const hasValidExt = fileName.endsWith('.jpg') || fileName.endsWith('.jpeg') || fileName.endsWith('.png');
      if (!validTypes.includes(fileType) && !hasValidExt) {
        triggerToast('Only JPEG and PNG images are allowed!', 'warning');
        return;
      }
      setOrigSize((file.size / 1024).toFixed(1) + ' KB');
      const reader = new FileReader();
      reader.onload = (event) => {
        const src = event.target?.result as string;
        setUploadedImageSrc(src);
        processAndCompressImage(src, compressionQuality);
        // Reset offsets on upload
        setAvatarX(0);
        setAvatarY(0);
        setAvatarZoom(1.0);
        setAvatarRotate(0);
        setAvatarBrightness(1.0);
        setAvatarContrast(1.0);
        setAvatarGrayscale(0.0);
        setAvatarRadius(50.0);
        setAvatarSize(32.0);
        setProfileNameScale(100.0);
      };
      reader.readAsDataURL(file);
    }
  };

  // Logo upload — only JPEG and PNG allowed
  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        triggerToast("Image size exceeds 2MB limit! Please upload a smaller image.", 'warning');
        return;
      }
      const fileType = file.type.toLowerCase();
      const fileName = file.name.toLowerCase();
      const validTypes = ['image/jpeg', 'image/png', 'image/jpg'];
      const hasValidExt = fileName.endsWith('.jpg') || fileName.endsWith('.jpeg') || fileName.endsWith('.png');
      if (!validTypes.includes(fileType) && !hasValidExt) {
        triggerToast('Only JPEG and PNG images are allowed!', 'warning');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setLogoData(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Drag Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!avatarData) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };
    dragOffsetStart.current = { x: avatarX, y: avatarY };
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setAvatarX(dragOffsetStart.current.x + dx);
    setAvatarY(dragOffsetStart.current.y + dy);
  }, [isDragging, avatarX, avatarY]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!avatarData || e.touches.length === 0) return;
    setIsDragging(true);
    dragStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    dragOffsetStart.current = { x: avatarX, y: avatarY };
  };

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isDragging || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - dragStart.current.x;
    const dy = e.touches[0].clientY - dragStart.current.y;
    setAvatarX(dragOffsetStart.current.x + dx);
    setAvatarY(dragOffsetStart.current.y + dy);
  }, [isDragging, avatarX, avatarY]);

  // Global mouse up/move listeners for smooth viewport adjustments
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove]);

  // Reset Adjustments
  const handleResetAdjustments = () => {
    setAvatarX(0);
    setAvatarY(0);
    setAvatarZoom(1.0);
    setAvatarRotate(0);
    setAvatarBrightness(1.0);
    setAvatarContrast(1.0);
    setAvatarGrayscale(0.0);
    setAvatarRadius(50.0);
    setAvatarSize(32.0);
    setProfileNameScale(100.0);
  };

  // Submit everything
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !accessToken) return;

    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    // Check password requirements if expanded
    if (isPasswordChangeExpanded) {
      if (!isOtpVerified) {
        setErrorMsg('Please verify the Email OTP code first.');
        setIsSaving(false);
        return;
      }
      if (!password) {
        setErrorMsg('New password is required.');
        setIsSaving(false);
        return;
      }
      if (password.length < 8) {
        setErrorMsg('Password must be at least 8 characters.');
        setIsSaving(false);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('New password and confirm password do not match.');
        setIsSaving(false);
        return;
      }
      if (!otpCode) {
        setErrorMsg('Verification OTP code is required.');
        setIsSaving(false);
        return;
      }
    }

    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

      // If password change is requested in "forgot" mode, reset password first
      if (isPasswordChangeExpanded && passwordMode === 'forgot') {
        const resetRes = await fetch(`${API_BASE}/api/v1/auth/reset-password`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: user.email,
            otp: otpCode.trim(),
            new_password: password.trim(),
          }),
        });
        if (!resetRes.ok) {
          const errData = await resetRes.json().catch(() => ({ detail: 'Failed to reset password using OTP.' }));
          throw new Error(errData.detail || 'Invalid or expired OTP code.');
        }
      }

      // Prepare profile payload
      const profilePayload: Record<string, any> = {
        username: username.trim(),
        email: email.trim(),
        avatar: avatarData,
        avatar_x: avatarX,
        avatar_y: avatarY,
        avatar_zoom: avatarZoom,
        avatar_rotate: avatarRotate,
        avatar_brightness: avatarBrightness,
        avatar_contrast: avatarContrast,
        avatar_grayscale: avatarGrayscale,
        avatar_radius: avatarRadius,
        avatar_size: avatarSize,
        profile_name_scale: profileNameScale,
      };

      // If password change in "change" mode, add password params
      if (isPasswordChangeExpanded && passwordMode === 'change') {
        if (!currentPassword) {
          setErrorMsg('Current password is required.');
          setIsSaving(false);
          return;
        }
        profilePayload.password = password.trim();
        profilePayload.current_password = currentPassword.trim();
        profilePayload.otp = otpCode.trim();
      }

      // Save profile settings via backend API
      const response = await fetch(`${API_BASE}/api/v1/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(profilePayload),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: 'Failed to update profile settings.' }));
        throw new Error(errData.detail || 'Failed to update profile.');
      }

      // 2. Save Branding settings (Appearance)
      if (!isBrandingLocked) {
        try {
          await settingsApi.saveBranding({
            logoData,
            logoSize,
            logoPos,
            logoPlacement,
            brandScale,
            brandAlign,
            logoRadius,
            brandName,
            brandSubtitle,
            brandFont,
            brandWeight,
            brandColor,
            subtitleScale,
            subtitleColor,
          });

          // Save locally to localStorage
          localStorage.setItem('ss_logo_size', String(logoSize));
          localStorage.setItem('ss_logo_radius', String(logoRadius));
          localStorage.setItem('ss_brand_scale', String(brandScale));
          localStorage.setItem('ss_brand_align', brandAlign);
          localStorage.setItem('ss_logo_placement', logoPlacement);
          localStorage.setItem('ss_logo_pos', logoPos);
          localStorage.setItem('ss_brand_name', brandName);
          localStorage.setItem('ss_brand_subtitle', brandSubtitle);
          localStorage.setItem('ss_brand_font', brandFont);
          localStorage.setItem('ss_brand_weight', brandWeight);
          localStorage.setItem('ss_brand_color', brandColor);
          localStorage.setItem('ss_subtitle_scale', String(subtitleScale));
          localStorage.setItem('ss_subtitle_color', subtitleColor);
          if (logoData) {
            localStorage.setItem('ss_logo_data', logoData);
          } else {
            localStorage.removeItem('ss_logo_data');
          }

          // Dispatch custom event to notify the Sidebar immediately
          window.dispatchEvent(new CustomEvent('branding-settings-changed'));
        } catch (brandErr) {
          console.warn('Failed to save branding parameters:', brandErr);
        }
      }

      await refreshUser();
      setSuccessMsg('Settings saved successfully!');
      // Reset states upon successful update
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');
      setOtpCode('');
      setOtpSent(false);
      setOtpCooldown(0);
      setIsOtpVerified(false);
      setVerifyingOtp(false);
      setIsPasswordChangeExpanded(false);
      setIsEditingEmail(false);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while saving profile settings.');
    } finally {
      setIsSaving(false);
    }
  };

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!hasMounted || !isOpen || !user) return null;



  // Premium Custom UI Styles
  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 16px',
    borderRadius: 12,
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.04)',
    color: '#fff',
    fontSize: 13,
    outline: 'none',
    transition: 'border-color 0.2s, box-shadow 0.2s',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 10.5,
    fontWeight: 700,
    color: 'rgba(255,255,255,0.4)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  };

  const subLabelStyle: React.CSSProperties = {
    fontSize: 10.5,
    fontWeight: 700,
    color: 'rgba(255,255,255,0.5)',
    marginBottom: 6,
    display: 'block',
  };

  const sliderStyle: React.CSSProperties = {
    width: '100%',
    accentColor: 'var(--accent)',
    cursor: 'pointer',
    height: 5,
    borderRadius: 3,
  };

  const selectStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.04)',
    color: '#fff',
    fontSize: 12,
    outline: 'none',
    cursor: 'pointer',
  };

  const optionStyle: React.CSSProperties = {
    background: '#111a2e',
    color: '#fff',
  };

  const secondaryBtnStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '10px 16px',
    borderRadius: 10,
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)',
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.2s',
  };

  return ReactDOM.createPortal((
    <div className="profile-modal-overlay">
      <div style={{
        background: 'linear-gradient(160deg, #0f1829 0%, #0c1420 50%, #0a1018 100%)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 12,
        width: '100%',
        maxWidth: 680,
        boxShadow: '0 0 80px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.05), 0 0 60px var(--accent-glow)',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        height: 'auto',
        maxHeight: 'calc(100vh - 80px)',
        margin: 'auto',
        animation: 'modalSlideIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}>
        <style>{`
          @keyframes modalSlideIn {
            from { opacity: 0; transform: translateY(20px); }
            to   { opacity: 1; transform: translateY(0); }
          }
          .profile-modal-overlay {
            position: fixed;
            top: 0;
            left: 260px;
            right: 0;
            bottom: 0;
            background: rgba(4, 7, 14, 0.85);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999999;
            padding: 40px 16px;
            overflow-y: auto;
            transition: left 0.3s ease;
          }
          @media (max-width: 1023px) {
            .profile-modal-overlay {
              left: 0 !important;
            }
          }
        `}</style>

        {/* ── Header ── */}
        <div style={{
          padding: '14px 24px 10px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, transparent 100%)',
          position: 'relative',
          overflow: 'hidden',
        }}>
          {/* Decorative accent line */}
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, height: 2,
            background: 'linear-gradient(90deg, transparent 0%, var(--accent) 40%, var(--profit, #22c55e) 70%, transparent 100%)',
          }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {/* User avatar mini */}
            <div style={{
              width: 42, height: 42, borderRadius: 12,
              background: avatarData
                ? 'transparent'
                : 'linear-gradient(135deg, var(--accent) 0%, #6366f1 100%)',
              overflow: 'hidden',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '2px solid rgba(255,255,255,0.1)',
              boxShadow: '0 0 12px var(--accent-glow)',
              flexShrink: 0,
            }}>
              {avatarData
                ? <img src={avatarData} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                : <span style={{ fontSize: 16, fontWeight: 900, color: '#fff' }}>
                  {username?.substring(0, 2).toUpperCase() || 'HA'}
                </span>
              }
            </div>
            <div>
              <h2 style={{
                fontSize: 17,
                fontWeight: 800,
                margin: 0,
                color: '#fff',
                fontFamily: 'var(--font-display)',
                letterSpacing: '-0.01em',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}>
                <Shield size={16} color="var(--accent)" />
                Account Settings
              </h2>
              <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>
                {user?.email}
                {user?.role && ['FOUNDER', 'CO_FOUNDER', 'CEO', 'ADMIN', 'MANAGER'].includes(user.role) && (
                  <>
                    &nbsp;·&nbsp;
                    <span style={{ color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', fontSize: 9, letterSpacing: '0.08em' }}>
                      {user.role}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={handleModalLogout}
              title="Sign Out of your account"
              style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#f87171',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                transition: 'all 0.2s',
                fontFamily: 'inherit',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.25)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.5)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.12)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.3)'; }}
            >
              <LogOut size={13} />
              Sign Out
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                cursor: 'pointer',
                color: 'rgba(255,255,255,0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 8,
                borderRadius: 10,
                transition: 'all 0.2s',
                width: 36, height: 36,
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.15)'; e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.3)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.color = 'rgba(255,255,255,0.6)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ── Tab Navigation ── */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          background: 'rgba(255,255,255,0.02)',
          padding: '0 24px',
          gap: 2,
        }}>
          {[
            { id: 'account', label: 'Security & Account', icon: Key },
            { id: 'avatar', label: 'Avatar Adjuster', icon: Sliders },
            ...(user?.role === 'FOUNDER' || user?.email === 'hasnai3001@gmail.com' ? [{ id: 'branding', label: 'Logo & Branding', icon: Palette }] : [])
          ].map(t => {
            const ActiveIcon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                style={{
                  padding: '10px 16px',
                  background: active ? 'rgba(255,255,255,0.04)' : 'transparent',
                  border: 'none',
                  borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
                  color: active ? '#fff' : 'rgba(255,255,255,0.45)',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  fontFamily: 'var(--font-display)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  letterSpacing: '0.01em',
                  borderRadius: active ? '8px 8px 0 0' : 0,
                }}
                onMouseEnter={e => { if (!active) e.currentTarget.style.color = 'rgba(255,255,255,0.75)'; }}
                onMouseLeave={e => { if (!active) e.currentTarget.style.color = 'rgba(255,255,255,0.45)'; }}
              >
                <ActiveIcon size={14} color={active ? 'var(--accent)' : 'currentColor'} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Form Content */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minHeight: 0 }}>

          <div style={{ padding: '16px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>

            {/* ── TAB 1: SECURITY & ACCOUNT ── */}
            {activeTab === 'account' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} className="fade-in">
                {/* Registered Email (Editable if Change Email is clicked, hidden if OTP is sent) */}
                {!otpSent && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={labelStyle}>Registered Email Address</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{user.email}</span>
                      </div>
                      {!isEditingEmail && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingEmail(true);
                            setEmail(user.email);
                          }}
                          style={{
                            ...secondaryBtnStyle,
                            background: 'var(--accent-dim)',
                            border: '1px solid var(--border-accent)',
                            color: 'var(--accent)',
                          }}
                        >
                          Change Email
                        </button>
                      )}
                    </div>

                    {isEditingEmail && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, animation: 'slideDown 0.2s ease', marginTop: 4 }}>
                        <span style={labelStyle}>New Email Address</span>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input
                            type="text"
                            required
                            placeholder="Enter new email address"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            style={{
                              ...inputStyle,
                              flex: 1,
                              background: 'rgba(255,255,255,0.04)',
                              borderColor: 'var(--accent)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingEmail(false);
                              setEmail(user.email);
                            }}
                            style={{
                              ...secondaryBtnStyle,
                              borderColor: 'rgba(239,68,68,0.3)',
                              color: '#ef4444',
                              background: 'rgba(239,68,68,0.08)',
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Username */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={labelStyle}>Username</span>
                  <input
                    type="text"
                    required
                    placeholder="Enter username"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    style={inputStyle}
                    onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                    onBlur={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                  />
                </div>

                {/* Password & Security Card */}
                <div style={{
                  marginTop: 8,
                  padding: 20,
                  borderRadius: 16,
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.06)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Key size={14} color="var(--accent)" />
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#fff' }}>Password & Security</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPasswordChangeExpanded(!isPasswordChangeExpanded);
                        // Reset forms on toggle
                        setCurrentPassword('');
                        setPassword('');
                        setConfirmPassword('');
                        setOtpCode('');
                        setOtpSent(false);
                        setIsOtpVerified(false);
                      }}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 8,
                        background: isPasswordChangeExpanded ? 'rgba(239,68,68,0.15)' : 'var(--accent-dim)',
                        border: '1px solid ' + (isPasswordChangeExpanded ? 'rgba(239,68,68,0.3)' : 'var(--border-accent)'),
                        color: isPasswordChangeExpanded ? 'var(--loss)' : 'var(--accent)',
                        fontSize: 10.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      {isPasswordChangeExpanded ? 'Cancel' : 'Change Password'}
                    </button>
                  </div>

                  {isPasswordChangeExpanded && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 14 }} className="slide-in-left">
                      {!isOtpVerified ? (
                        <>
                          {/* Current Password (only in 'change' mode) */}
                          {passwordMode === 'change' ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={labelStyle}>Current Password</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPasswordMode('forgot');
                                    setOtpSent(false);
                                    setOtpCode('');
                                    setIsOtpVerified(false);
                                    setCurrentPassword('');
                                    setPassword('');
                                    setConfirmPassword('');
                                  }}
                                  style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 10, fontWeight: 700, cursor: 'pointer', padding: 0 }}
                                >
                                  Forgot Password?
                                </button>
                              </div>
                              <div style={{ position: 'relative' }}>
                                <input
                                  type={showCurrentPassword ? 'text' : 'password'}
                                  required
                                  placeholder="Enter current password"
                                  value={currentPassword}
                                  onChange={e => setCurrentPassword(e.target.value)}
                                  style={inputStyle}
                                  onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                                  onBlur={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                  style={{
                                    position: 'absolute',
                                    right: 12,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'transparent',
                                    border: 'none',
                                    color: 'rgba(255,255,255,0.4)',
                                    cursor: 'pointer',
                                    padding: 0,
                                    display: 'flex',
                                    alignItems: 'center',
                                  }}
                                >
                                  {showCurrentPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPasswordMode('change');
                                setOtpSent(false);
                                setOtpCode('');
                                setIsOtpVerified(false);
                                setCurrentPassword('');
                                setPassword('');
                                setConfirmPassword('');
                              }}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--accent)',
                                fontSize: 10.5,
                                fontWeight: 800,
                                cursor: 'pointer',
                                padding: 0,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                alignSelf: 'flex-start',
                              }}
                            >
                              ← Back to Change Password
                            </button>
                          )}

                          {/* OTP verification box */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <span style={labelStyle}>Email Verification OTP</span>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <input
                                type="text"
                                required
                                maxLength={6}
                                placeholder="6-digit OTP code"
                                value={otpCode}
                                onChange={e => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                                style={{
                                  ...inputStyle,
                                  flex: 1,
                                  textAlign: 'center',
                                  letterSpacing: '0.2em',
                                  fontWeight: 800,
                                  fontSize: 14,
                                }}
                                onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                                onBlur={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'}
                              />
                              <button
                                type="button"
                                onClick={handleSendOtp}
                                disabled={otpLoading || otpCooldown > 0}
                                style={{
                                  padding: '0 16px',
                                  borderRadius: 12,
                                  background: otpCooldown > 0 ? 'rgba(255,255,255,0.03)' : 'var(--accent)',
                                  border: otpCooldown > 0 ? '1px solid rgba(255,255,255,0.06)' : 'none',
                                  color: otpCooldown > 0 ? 'rgba(255,255,255,0.4)' : '#fff',
                                  fontSize: 11,
                                  fontWeight: 800,
                                  cursor: (otpLoading || otpCooldown > 0) ? 'not-allowed' : 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  minWidth: 110,
                                  transition: 'all 0.2s',
                                }}
                                onMouseEnter={e => { if (!otpLoading && otpCooldown === 0) e.currentTarget.style.opacity = '0.9'; }}
                                onMouseLeave={e => { if (!otpLoading && otpCooldown === 0) e.currentTarget.style.opacity = '1'; }}
                              >
                                {otpLoading ? (
                                  <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} />
                                ) : otpCooldown > 0 ? (
                                  `Resend (${otpCooldown}s)`
                                ) : otpSent ? (
                                  'Resend OTP'
                                ) : (
                                  'Send OTP'
                                )}
                              </button>
                            </div>

                            {verifyingOtp && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent)', fontSize: 11.5, fontWeight: 700, marginTop: 4 }}>
                                <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} />
                                Verifying OTP...
                              </div>
                            )}

                            {otpSent && (
                              <button
                                type="button"
                                onClick={() => handleVerifyOtp()}
                                disabled={verifyingOtp || otpCode.length !== 6}
                                style={{
                                  marginTop: 6,
                                  width: '100%',
                                  padding: '10px 16px',
                                  borderRadius: 10,
                                  background: otpCode.length === 6 ? 'linear-gradient(135deg, var(--accent) 0%, #6366f1 100%)' : 'rgba(255,255,255,0.03)',
                                  border: otpCode.length === 6 ? 'none' : '1px solid rgba(255,255,255,0.06)',
                                  color: otpCode.length === 6 ? '#fff' : 'rgba(255,255,255,0.3)',
                                  fontSize: 12,
                                  fontWeight: 800,
                                  cursor: (verifyingOtp || otpCode.length !== 6) ? 'not-allowed' : 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 6,
                                  transition: 'all 0.2s',
                                  boxShadow: otpCode.length === 6 ? '0 4px 12px var(--accent-glow)' : 'none',
                                }}
                              >
                                {verifyingOtp ? (
                                  <>
                                    <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} />
                                    Verifying OTP...
                                  </>
                                ) : (
                                  'Verify Code'
                                )}
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, animation: 'slideDown 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)' }} className="slide-down">
                          <style>{`
                            @keyframes slideDown {
                              from { opacity: 0; transform: translateY(-10px); }
                              to   { opacity: 1; transform: translateY(0); }
                            }
                          `}</style>

                          {/* Success verified banner */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            color: '#22c55e',
                            fontSize: 11.5,
                            fontWeight: 700,
                            background: 'rgba(34, 197, 94, 0.08)',
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: '1px solid rgba(34, 197, 94, 0.2)',
                          }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: 16,
                              height: 16,
                              borderRadius: '50%',
                              background: '#22c55e',
                              color: '#0f1829',
                              fontSize: 10,
                              fontWeight: 900,
                            }}>✓</span>
                            OTP Verified. Set your new password below.
                          </div>

                          {/* New Password */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <span style={labelStyle}>New Password</span>
                            <div style={{ position: 'relative' }}>
                              <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                placeholder="Enter at least 8 characters"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                style={{ ...inputStyle, paddingRight: 40 }}
                                onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                                onBlur={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'}
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                style={{
                                  position: 'absolute',
                                  right: 12,
                                  top: '50%',
                                  transform: 'translateY(-50%)',
                                  background: 'transparent',
                                  border: 'none',
                                  color: 'rgba(255,255,255,0.4)',
                                  cursor: 'pointer',
                                  padding: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                }}
                              >
                                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                            </div>
                          </div>

                          {/* Confirm New Password */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <span style={labelStyle}>Confirm New Password</span>
                            <input
                              type="password"
                              required
                              placeholder="Re-type new password"
                              value={confirmPassword}
                              onChange={e => setConfirmPassword(e.target.value)}
                              style={inputStyle}
                              onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                              onBlur={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── TAB 2: AVATAR ADJUSTER ── */}
            {activeTab === 'avatar' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} className="fade-in">

                <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>

                  {/* Outer drag container with crop preview */}
                  <div
                    onMouseDown={handleMouseDown}
                    onTouchStart={handleTouchStart}
                    style={{
                      width: 180,
                      height: 180,
                      borderRadius: 16,
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      background: '#04070e',
                      overflow: 'hidden',
                      position: 'relative',
                      cursor: avatarData ? 'move' : 'default',
                      userSelect: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
                      flexShrink: 0,
                    }}
                  >
                    {/* Inner Drag Viewport - always 150x150 for coordinate calculation */}
                    <div
                      ref={viewportRef}
                      style={{
                        width: VIEWPORT_SIZE,
                        height: VIEWPORT_SIZE,
                        position: 'relative',
                        overflow: 'visible',
                        pointerEvents: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {avatarData ? (
                        <img
                          src={avatarData}
                          alt="avatar-preview"
                          draggable={false}
                          style={{
                            position: 'absolute',
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                            transform: `translate(${avatarX}px, ${avatarY}px) scale(${avatarZoom}) rotate(${avatarRotate}deg)`,
                            filter: `brightness(${avatarBrightness}) contrast(${avatarContrast}) grayscale(${avatarGrayscale})`,
                            pointerEvents: 'none',
                            userSelect: 'none',
                          }}
                        />
                      ) : (
                        <span style={{ fontSize: 24, fontWeight: 900, color: 'var(--text-muted)' }}>
                          {username ? username.substring(0, 2).toUpperCase() : 'HA'}
                        </span>
                      )}
                    </div>

                    {/* Circular/Square Crop Ring overlay that dims everything outside the target avatar area */}
                    {avatarData && (
                      <div
                        style={{
                          position: 'absolute',
                          width: VIEWPORT_SIZE,
                          height: VIEWPORT_SIZE,
                          borderRadius: `${avatarRadius}%`,
                          border: '2px solid var(--accent)',
                          boxShadow: '0 0 0 9999px rgba(4, 7, 14, 0.75)',
                          pointerEvents: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    )}
                  </div>

                  {/* Upload Controls & Sizes */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 200 }}>
                    {/* Live Dynamic Size Preview */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 4 }}>
                      <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Live Sizing Preview
                      </span>
                      {avatarData ? (
                        <div style={{
                          width: avatarSize,
                          height: avatarSize,
                          borderRadius: `${avatarRadius}%`,
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-input)',
                          position: 'relative',
                          overflow: 'hidden',
                          boxShadow: '0 0 8px var(--accent-glow)',
                          alignSelf: 'flex-start',
                        }}>
                          <img
                            src={avatarData}
                            alt="mini-preview"
                            draggable={false}
                            style={{
                              position: 'absolute',
                              width: '100%',
                              height: '100%',
                              objectFit: 'contain',
                              transform: `translate(${avatarX * (avatarSize / 150)}px, ${avatarY * (avatarSize / 150)}px) scale(${avatarZoom}) rotate(${avatarRotate}deg)`,
                              filter: `brightness(${avatarBrightness}) contrast(${avatarContrast}) grayscale(${avatarGrayscale})`,
                              pointerEvents: 'none',
                              userSelect: 'none',
                            }}
                          />
                        </div>
                      ) : (
                        <div style={{
                          width: avatarSize,
                          height: avatarSize,
                          borderRadius: `${avatarRadius}%`,
                          border: '1px solid var(--border-color)',
                          background: 'linear-gradient(135deg, var(--accent) 0%, #3b82f6 50%, #8b5cf6 100%)',
                          color: '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          fontSize: Math.max(avatarSize * 0.35, 10),
                          boxShadow: '0 0 8px var(--accent-glow)',
                          alignSelf: 'flex-start',
                        }}>
                          {username ? username.substring(0, 2).toUpperCase() : 'HA'}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      style={secondaryBtnStyle}
                      onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                      onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                    >
                      <Upload size={14} color="var(--accent)" />
                      Upload Photo
                    </button>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept="image/png, image/jpeg, image/jpg"
                      style={{ display: 'none' }}
                    />

                    {avatarData && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarData(null);
                          setUploadedImageSrc(null);
                          handleResetAdjustments();
                          setOrigSize(null);
                          setCompSize(null);
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--loss)',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                          textAlign: 'left',
                          padding: '2px 6px',
                        }}
                      >
                        Remove Avatar Photo
                      </button>
                    )}

                    {origSize && compSize && (
                      <div style={{
                        fontSize: 10,
                        background: 'var(--accent-dim)',
                        border: '1px solid var(--border-accent)',
                        padding: '6px 10px',
                        borderRadius: 8,
                        color: 'var(--accent)',
                        fontWeight: 500,
                        lineHeight: 1.4,
                      }}>
                        ⚡ <strong>Optimized JPEG:</strong> {origSize} ➔ {compSize}
                      </div>
                    )}

                    {avatarData && (
                      <span style={{ fontSize: 9.5, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                        💡 Hold & drag inside circle to adjust positioning
                      </span>
                    )}
                  </div>
                </div>

                {avatarData && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--border-color)', paddingTop: 10 }}>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={labelStyle}>Image Position & Filter Sliders</span>
                      <button
                        type="button"
                        onClick={handleResetAdjustments}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--accent)',
                          fontSize: 10,
                          fontWeight: 700,
                          cursor: 'pointer',
                          padding: '2px 6px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <RefreshCw size={10} /> Reset Adjustments
                      </button>
                    </div>

                    {/* Zoom */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Zoom Scale</span>
                        <span>{(avatarZoom * 100).toFixed(0)}%</span>
                      </div>
                      <input
                        type="range"
                        min="1.0"
                        max="3.0"
                        step="0.05"
                        value={avatarZoom}
                        onChange={e => setAvatarZoom(parseFloat(e.target.value))}
                        style={sliderStyle}
                      />
                    </div>

                    {/* Container Size */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Avatar Container Size</span>
                        <span>{avatarSize}px</span>
                      </div>
                      <input
                        type="range"
                        min="24"
                        max="64"
                        step="2"
                        value={avatarSize}
                        onChange={e => setAvatarSize(parseInt(e.target.value))}
                        style={sliderStyle}
                      />
                    </div>

                    {/* Border Radius */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Avatar Container Border Radius</span>
                        <span>{avatarRadius}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="50"
                        step="5"
                        value={avatarRadius}
                        onChange={e => setAvatarRadius(parseInt(e.target.value))}
                        style={sliderStyle}
                      />
                    </div>

                    {/* Username Scale */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Username Scale</span>
                        <span>{profileNameScale}%</span>
                      </div>
                      <input
                        type="range"
                        min="70"
                        max="130"
                        step="5"
                        value={profileNameScale}
                        onChange={e => setProfileNameScale(parseInt(e.target.value))}
                        style={sliderStyle}
                      />
                    </div>

                  </div>
                )}
              </div>
            )}

            {/* ── TAB 3: LOGO & BRANDING (Owner Only) ── */}
            {activeTab === 'branding' && (user?.role === 'FOUNDER' || user?.email === 'hasnai3001@gmail.com') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-in">

                {/* 2-Column Responsive Layout */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, alignItems: 'start' }} className="branding-customizer-grid">
                  <style>{`
                    @media (max-width: 600px) {
                      .branding-customizer-grid {
                        grid-template-columns: 1fr !important;
                      }
                    }
                  `}</style>

                  {/* Left Column: Logo Customization */}
                  <div style={{
                    background: 'rgba(255,255,255,0.015)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: 16,
                    padding: '20px 24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}>
                    <h3 style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 4px 0' }}>
                      Logo Settings
                    </h3>

                    {/* Logo Upload & Preview Container */}
                    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                      <div style={{
                        width: 72,
                        height: 72,
                        borderRadius: logoRadius,
                        background: 'var(--bg-input, #0b0f19)',
                        border: '1px solid var(--border-color, rgba(255,255,255,0.1))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        flexShrink: 0,
                        boxShadow: logoData ? '0 0 12px var(--accent-glow)' : 'none',
                      }}>
                        {logoData ? (
                          <img src={logoData} alt="Logo Preview" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                        ) : (
                          <span style={{ fontSize: 24, fontWeight: 900, color: 'var(--text-muted)' }}>S</span>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          style={secondaryBtnStyle}
                          onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                          onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                        >
                          <Upload size={14} color="var(--accent)" />
                          Upload Logo
                        </button>
                        <input
                          type="file"
                          ref={logoInputRef}
                          onChange={handleLogoFileChange}
                          accept="image/png, image/jpeg, image/jpg"
                          style={{ display: 'none' }}
                        />
                        {logoData && (
                          <button
                            type="button"
                            onClick={() => setLogoData(null)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--loss)',
                              fontSize: 10,
                              fontWeight: 700,
                              cursor: 'pointer',
                              textAlign: 'left',
                              padding: '2px 4px',
                            }}
                          >
                            Remove Logo
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Logo Size */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Logo Size</span>
                        <span>{logoSize}%</span>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="200"
                        step="5"
                        value={logoSize}
                        onChange={e => setLogoSize(parseInt(e.target.value))}
                        style={sliderStyle}
                      />
                    </div>

                    {/* Corner Radius */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Corner Radius</span>
                        <span>{logoRadius}px</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="50"
                        step="2"
                        value={logoRadius}
                        onChange={e => setLogoRadius(parseInt(e.target.value))}
                        style={sliderStyle}
                      />
                    </div>

                    {/* Logo Placement & Position */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={subLabelStyle}>Placement</span>
                        <select
                          value={logoPlacement}
                          onChange={e => setLogoPlacement(e.target.value as 'top' | 'inline')}
                          style={selectStyle}
                        >
                          <option value="top" style={optionStyle}>Top</option>
                          <option value="inline" style={optionStyle}>Inline</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={subLabelStyle}>Position</span>
                        <select
                          value={logoPos}
                          onChange={e => setLogoPos(e.target.value as 'left' | 'center' | 'right')}
                          style={selectStyle}
                        >
                          <option value="left" style={optionStyle}>Left</option>
                          <option value="center" style={optionStyle}>Center</option>
                          <option value="right" style={optionStyle}>Right</option>
                        </select>
                      </div>
                    </div>

                  </div>

                  {/* Right Column: Branding Typography & Style */}
                  <div style={{
                    background: 'rgba(255,255,255,0.015)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: 16,
                    padding: '20px 24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}>
                    <h3 style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 4px 0' }}>
                      Typography & Style
                    </h3>

                    {/* Brand Name Input */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={subLabelStyle}>Brand Name</span>
                      <input
                        type="text"
                        value={brandName}
                        onChange={e => setBrandName(e.target.value)}
                        placeholder="SOLID STRATEGY"
                        style={inputStyle}
                        onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                        onBlur={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                      />
                    </div>

                    {/* Brand Subtitle Input */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={subLabelStyle}>Brand Subtitle</span>
                      <input
                        type="text"
                        value={brandSubtitle}
                        onChange={e => setBrandSubtitle(e.target.value)}
                        placeholder="THE MARKET HOOD"
                        style={inputStyle}
                        onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                        onBlur={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                      />
                    </div>

                    {/* Brand Name Scale Slider */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Brand Name Scale</span>
                        <span>{brandScale}%</span>
                      </div>
                      <input
                        type="range"
                        min="70"
                        max="130"
                        step="5"
                        value={brandScale}
                        onChange={e => setBrandScale(parseInt(e.target.value))}
                        style={sliderStyle}
                      />
                    </div>

                    {/* Subtitle Size Slider */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                        <span>Subtitle Size</span>
                        <span>{subtitleScale}%</span>
                      </div>
                      <input
                        type="range"
                        min="70"
                        max="130"
                        step="5"
                        value={subtitleScale}
                        onChange={e => setSubtitleScale(parseInt(e.target.value))}
                        style={sliderStyle}
                      />
                    </div>

                    {/* Font Family & Weight */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={subLabelStyle}>Font Family</span>
                        <select
                          value={brandFont}
                          onChange={e => setBrandFont(e.target.value)}
                          style={selectStyle}
                        >
                          <option value="'Inter', sans-serif" style={optionStyle}>Inter (Standard)</option>
                          <option value="'Outfit', sans-serif" style={optionStyle}>Outfit (Modern)</option>
                          <option value="'Roboto Mono', monospace" style={optionStyle}>Roboto Mono (Tech)</option>
                          <option value="'Georgia', serif" style={optionStyle}>Georgia (Classic)</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={subLabelStyle}>Font Weight</span>
                        <select
                          value={brandWeight}
                          onChange={e => setBrandWeight(e.target.value)}
                          style={selectStyle}
                        >
                          <option value="500" style={optionStyle}>Medium</option>
                          <option value="600" style={optionStyle}>Semibold</option>
                          <option value="700" style={optionStyle}>Bold</option>
                          <option value="800" style={optionStyle}>Extra Bold</option>
                          <option value="900" style={optionStyle}>Black</option>
                        </select>
                      </div>
                    </div>

                    {/* Colors */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={subLabelStyle}>Brand Color</span>
                        <select
                          value={brandColor}
                          onChange={e => setBrandColor(e.target.value)}
                          style={selectStyle}
                        >
                          <option value="default" style={optionStyle}>Default White</option>
                          <option value="gold" style={optionStyle}>Gold Gradient</option>
                          <option value="accent" style={optionStyle}>Accent Gradient</option>
                          <option value="neon" style={optionStyle}>Neon Gradient</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={subLabelStyle}>Subtitle Color</span>
                        <select
                          value={subtitleColor}
                          onChange={e => setSubtitleColor(e.target.value)}
                          style={selectStyle}
                        >
                          <option value="default" style={optionStyle}>Accent Theme</option>
                          <option value="white" style={optionStyle}>Bright White</option>
                          <option value="muted" style={optionStyle}>Muted Gray</option>
                        </select>
                      </div>
                    </div>

                    {/* Brand Align */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={subLabelStyle}>Brand Text Align</span>
                      <select
                        value={brandAlign}
                        onChange={e => setBrandAlign(e.target.value as 'left' | 'center' | 'right')}
                        style={selectStyle}
                      >
                        <option value="left" style={optionStyle}>Left</option>
                        <option value="center" style={optionStyle}>Center</option>
                        <option value="right" style={optionStyle}>Right</option>
                      </select>
                    </div>

                  </div>

                </div>

              </div>
            )}

          </div>

          {/* Feedback alerts */}
          {errorMsg && (
            <div style={{
              margin: '0 24px 12px',
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 8,
              padding: '10px 14px',
              fontSize: 11.5,
              color: 'var(--loss)',
              fontWeight: 600,
            }}>
              ⚠ {errorMsg}
            </div>
          )}

          {successMsg && (
            <div style={{
              margin: '0 24px 12px',
              background: 'rgba(34,197,94,0.1)',
              border: '1px solid rgba(34,197,94,0.3)',
              borderRadius: 8,
              padding: '10px 14px',
              fontSize: 11.5,
              color: 'var(--profit)',
              fontWeight: 600,
            }}>
              ✓ {successMsg}
            </div>
          )}

          {/* Footer Actions */}
          <div style={{
            padding: '12px 24px',
            borderTop: '1px solid rgba(255,255,255,0.07)',
            display: 'flex',
            gap: 12,
            justifyContent: 'flex-end',
            background: 'linear-gradient(0deg, rgba(0,0,0,0.2) 0%, transparent 100%)',
            alignItems: 'center',
          }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              style={{
                padding: '11px 24px',
                borderRadius: 12,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'rgba(255,255,255,0.55)',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                letterSpacing: '0.01em',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.3)'; e.currentTarget.style.color = '#ef4444'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = 'rgba(255,255,255,0.55)'; }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              style={{
                padding: '11px 28px',
                borderRadius: 12,
                background: 'linear-gradient(135deg, var(--accent) 0%, #6366f1 100%)',
                color: '#fff',
                fontSize: 12.5,
                fontWeight: 800,
                border: 'none',
                cursor: isSaving ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 6px 20px var(--accent-glow)',
                transition: 'all 0.2s',
                letterSpacing: '0.01em',
                opacity: isSaving ? 0.7 : 1,
              }}
              onMouseEnter={e => { if (!isSaving) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 10px 28px var(--accent-glow)'; } }}
              onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 6px 20px var(--accent-glow)'; }}
            >
              <Save size={14} />
              {isSaving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>

        </form>

      </div>
    </div>
  ), document.body);
}
